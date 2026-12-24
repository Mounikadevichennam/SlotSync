from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, NotFoundError, ValidationError
from app.models.student import AcademicYear, Student
from app.models.user import User, UserRole
from app.schemas.student import StudentCreate, StudentSelfUpdate, StudentUpdate
from app.utils.validators import validate_roll_number_for_academic_year


def get_student_by_id(db: Session, student_id: int) -> Student | None:
    """Fetch a student by primary key with linked User eagerly loaded."""
    stmt = select(Student).options(joinedload(Student.user)).where(Student.id == student_id)
    return db.execute(stmt).scalar_one_or_none()


def get_student_by_user_id(db: Session, user_id: int) -> Student | None:
    """Fetch a student profile by linked user ID with User eagerly loaded."""
    stmt = select(Student).options(joinedload(Student.user)).where(Student.user_id == user_id)
    return db.execute(stmt).scalar_one_or_none()


def list_students(
    db: Session,
    academic_year: AcademicYear | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[Student]:
    """List students with optional filters, text search, and pagination."""
    stmt = select(Student).join(Student.user).options(joinedload(Student.user))

    if academic_year is not None:
        stmt = stmt.where(Student.academic_year == academic_year)

    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))

    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Student.full_name.ilike(pattern),
                Student.roll_number.ilike(pattern),
                Student.email.ilike(pattern),
            )
        )

    stmt = stmt.order_by(Student.created_at.desc()).offset(skip).limit(limit)
    return list(db.execute(stmt).scalars().all())


def create_student(db: Session, payload: StudentCreate) -> Student:
    """Create a student profile linked to an existing student-role User (admin only)."""
    user = db.get(User, payload.user_id)
    if user is None:
        raise NotFoundError("Referenced user account does not exist.")
    if user.role != UserRole.STUDENT:
        raise ValidationError("Student profiles can only be linked to users with the 'student' role.")

    if get_student_by_user_id(db, payload.user_id) is not None:
        raise ConflictError("A student profile already exists for this user.")

    student = Student(
        user_id=payload.user_id,
        full_name=payload.full_name,
        roll_number=payload.roll_number,
        email=payload.email,
        academic_year=payload.academic_year,
        photo_url=payload.photo_url,
    )
    db.add(student)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            "A student with this roll number, email, or user ID already exists."
        ) from exc

    return get_student_by_id(db, student.id)  # type: ignore[return-value]


def update_student_self(db: Session, user_id: int, payload: StudentSelfUpdate) -> Student:
    """Update only student-permitted profile fields (full_name, email, photo_url)."""
    student = get_student_by_user_id(db, user_id)
    if student is None:
        raise NotFoundError("Student profile not found for this account.")

    update_data = payload.model_dump(exclude_unset=True)
    for field_name, value in update_data.items():
        setattr(student, field_name, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("A student with this email already exists.") from exc

    return get_student_by_id(db, student.id)  # type: ignore[return-value]


def update_student_photo(db: Session, user_id: int, photo_url: str) -> Student:
    """Persist an uploaded photo URL on the student's profile."""
    student = get_student_by_user_id(db, user_id)
    if student is None:
        raise NotFoundError("Student profile not found for this account.")

    student.photo_url = photo_url
    db.commit()
    return get_student_by_id(db, student.id)  # type: ignore[return-value]


def update_student(db: Session, student_id: int, payload: StudentUpdate) -> Student:
    """Admin update of any student profile field. Syncs User.username if roll_number changes."""
    student = get_student_by_id(db, student_id)
    if student is None:
        raise NotFoundError("Student not found.")

    update_data = payload.model_dump(exclude_unset=True)

    # Validate final combined roll_number + academic_year when either field is being updated.
    if "roll_number" in update_data or "academic_year" in update_data:
        final_roll = (
            update_data["roll_number"]
            if update_data.get("roll_number") is not None
            else student.roll_number
        )
        final_year = (
            update_data["academic_year"]
            if update_data.get("academic_year") is not None
            else student.academic_year
        )
        try:
            final_roll = validate_roll_number_for_academic_year(final_roll, final_year)
        except ValueError as exc:
            raise ValidationError(str(exc)) from exc

        if "roll_number" in update_data:
            update_data["roll_number"] = final_roll

    if "roll_number" in update_data and update_data["roll_number"] is not None:
        student.user.username = update_data["roll_number"].strip().lower()

    for field_name, value in update_data.items():
        setattr(student, field_name, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("A student with this roll number or email already exists.") from exc

    return get_student_by_id(db, student.id)  # type: ignore[return-value]


def set_student_active_status(db: Session, student_id: int, is_active: bool) -> Student:
    """Activate or deactivate a student's linked User account (admin only)."""
    student = get_student_by_id(db, student_id)
    if student is None:
        raise NotFoundError("Student not found.")

    student.user.is_active = is_active
    db.commit()
    return get_student_by_id(db, student.id)  # type: ignore[return-value]


def delete_student(db: Session, student_id: int) -> None:
    """Delete a student profile. Related QR passes cascade; entry logs retain audit history."""
    student = db.get(Student, student_id)
    if student is None:
        raise NotFoundError("Student not found.")

    db.delete(student)
    db.commit()
