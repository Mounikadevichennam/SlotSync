from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, NotFoundError, ValidationError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.qr_pass import QRPass, generate_qr_token
from app.models.student import Student
from app.models.user import User, UserRole
from app.schemas.auth import AdminUserCreate, StudentRegister, TokenResponse, UserRead
from app.schemas.student import StudentRead


def _normalize_username(username: str) -> str:
    return username.strip().lower()


def get_user_by_username(db: Session, username: str) -> User | None:
    """Fetch a user by normalized username."""
    stmt = select(User).where(User.username == _normalize_username(username))
    return db.execute(stmt).scalar_one_or_none()


def get_user_by_id(db: Session, user_id: int) -> User | None:
    """Fetch a user by primary key."""
    return db.get(User, user_id)


def list_users(
    db: Session,
    role: UserRole | None = None,
    is_active: bool | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[User]:
    """List user accounts with optional role and active-status filters."""
    stmt = select(User)
    if role is not None:
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))
    stmt = stmt.order_by(User.created_at.desc()).offset(skip).limit(limit)
    return list(db.execute(stmt).scalars().all())


def register_student(db: Session, payload: StudentRegister) -> tuple[User, Student, QRPass]:
    """Atomically register a student account, Student profile, and initial active QRPass.

    Public registration is strictly restricted to the STUDENT role.
    """
    normalized_username = _normalize_username(payload.roll_number)
    if get_user_by_username(db, normalized_username) is not None:
        raise ConflictError("This roll number is already registered.")

    existing_roll = db.execute(
        select(Student.id).where(Student.roll_number == payload.roll_number)
    ).scalar_one_or_none()
    if existing_roll is not None:
        raise ConflictError("This roll number is already registered.")

    if payload.email is not None:
        existing_email = db.execute(
            select(Student.id).where(Student.email == payload.email)
        ).scalar_one_or_none()
        if existing_email is not None:
            raise ConflictError("A student with this email already exists.")

    user = User(
        username=normalized_username,
        hashed_password=hash_password(payload.password),
        role=UserRole.STUDENT,
        is_active=True,
    )
    db.add(user)
    try:
        db.flush()
        student = Student(
            user_id=user.id,
            full_name=payload.full_name,
            roll_number=payload.roll_number,
            email=payload.email,
            time_slot=payload.time_slot,
            photo_url=payload.photo_url,
        )
        db.add(student)
        db.flush()

        qr_pass = QRPass(
            student_id=student.id,
            token=generate_qr_token(),
            is_active=True,
        )
        db.add(qr_pass)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        err_msg = str(exc.orig).lower() if exc.orig else str(exc).lower()
        if "email" in err_msg:
            raise ConflictError("A student with this email already exists.") from exc
        raise ConflictError("This roll number is already registered.") from exc

    db.refresh(user)
    db.refresh(student)
    db.refresh(qr_pass)
    return user, student, qr_pass


def create_staff_user(db: Session, payload: AdminUserCreate, *, role: UserRole) -> User:
    """Create a scanner or admin account (admin-only operation)."""
    if role not in (UserRole.SCANNER, UserRole.ADMIN):
        raise ValidationError("Staff accounts must have role 'scanner' or 'admin'.")

    normalized_username = _normalize_username(payload.username)
    if get_user_by_username(db, normalized_username) is not None:
        raise ConflictError("An account with this username already exists.")

    user = User(
        username=normalized_username,
        hashed_password=hash_password(payload.password),
        role=role,
        is_active=True,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("An account with this username already exists.") from exc

    db.refresh(user)
    return user


def set_user_active_status(db: Session, user_id: int, is_active: bool) -> User:
    """Activate or deactivate a user account."""
    user = db.get(User, user_id)
    if user is None:
        raise NotFoundError("User not found.")

    user.is_active = is_active
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, username: str, password: str) -> User | None:
    """Verify username and password credentials and return the User if valid."""
    user = get_user_by_username(db, username)
    if user is None:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user


def authenticate_student(db: Session, roll_number: str, password: str) -> tuple[User, Student] | None:
    """Verify student credentials using roll number and password."""
    normalized_roll = roll_number.strip().upper()
    stmt = (
        select(Student)
        .options(joinedload(Student.user))
        .where(Student.roll_number == normalized_roll)
    )
    student = db.execute(stmt).scalar_one_or_none()
    if student is None or student.user is None:
        return None
    if student.user.role != UserRole.STUDENT:
        return None
    if not verify_password(password, student.user.hashed_password):
        return None
    return student.user, student


def issue_token_for_user(user: User, student: Student | None = None) -> TokenResponse:
    """Create a JWT bearer token response for an authenticated user."""
    access_token = create_access_token(
        subject=str(user.id),
        extra_claims={"role": user.role.value},
    )
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserRead.model_validate(user),
        student=StudentRead.model_validate(student) if student is not None else None,
    )
