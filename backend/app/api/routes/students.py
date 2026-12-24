from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.exceptions import ConflictError, NotFoundError, ValidationError
from app.database.session import get_db
from app.models.student import AcademicYear
from app.models.user import User, UserRole
from app.schemas.auth import UserStatusUpdate
from app.schemas.student import StudentCreate, StudentRead, StudentSelfUpdate, StudentUpdate
from app.services import student_service
from app.utils.files import save_student_photo

router = APIRouter(prefix="/students", tags=["Students"])


@router.get("/me", response_model=StudentRead, summary="Get own student profile")
def get_my_student_profile(
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_db),
) -> StudentRead:
    """Return the authenticated student's own profile and assigned entry slot."""
    student = student_service.get_student_by_user_id(db, current_user.id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found for this account.",
        )
    return StudentRead.model_validate(student)


@router.patch("/me", response_model=StudentRead, summary="Update permitted own profile fields")
def update_my_student_profile(
    payload: StudentSelfUpdate,
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_db),
) -> StudentRead:
    """Update only `full_name`, `email`, or `photo_url`.

    `roll_number`, `academic_year`, and `assigned_slot` cannot be modified by students.
    """
    try:
        student = student_service.update_student_self(db, current_user.id, payload)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=exc.message) from exc

    return StudentRead.model_validate(student)


@router.post("/me/photo", response_model=StudentRead, summary="Upload own profile photo")
def upload_my_photo(
    photo: UploadFile = File(...),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_db),
) -> StudentRead:
    """Upload a profile photo (JPEG, PNG, or WEBP; max 5 MB) for the authenticated student."""
    try:
        photo_url = save_student_photo(photo)
        student = student_service.update_student_photo(db, current_user.id, photo_url)
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=exc.message) from exc
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message) from exc

    return StudentRead.model_validate(student)


@router.post(
    "",
    response_model=StudentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create student profile for existing student user (Admin)",
)
def create_student(
    payload: StudentCreate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> StudentRead:
    """Create a student profile linked to an existing student User (admin only)."""
    try:
        student = student_service.create_student(db, payload)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message) from exc
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=exc.message) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=exc.message) from exc

    return StudentRead.model_validate(student)


@router.get("", response_model=list[StudentRead], summary="List and filter students (Admin)")
def list_students(
    academic_year: AcademicYear | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> list[StudentRead]:
    """List students with optional academic year, active status, search, and pagination."""
    students = student_service.list_students(
        db,
        academic_year=academic_year,
        is_active=is_active,
        search=search,
        skip=skip,
        limit=limit,
    )
    return [StudentRead.model_validate(student) for student in students]


@router.get("/{student_id}", response_model=StudentRead, summary="Get student by ID (Admin)")
def get_student(
    student_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> StudentRead:
    """Get a student profile by ID (admin only)."""
    student = student_service.get_student_by_id(db, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    return StudentRead.model_validate(student)


@router.patch("/{student_id}", response_model=StudentRead, summary="Update student profile (Admin)")
def update_student(
    student_id: int,
    payload: StudentUpdate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> StudentRead:
    """Update a student profile by ID. Syncs login username if roll number changes."""
    try:
        student = student_service.update_student(db, student_id, payload)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message) from exc
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=exc.message
        ) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=exc.message) from exc

    return StudentRead.model_validate(student)


@router.patch(
    "/{student_id}/status",
    response_model=StudentRead,
    summary="Activate or deactivate student account (Admin)",
)
def set_student_status(
    student_id: int,
    payload: UserStatusUpdate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> StudentRead:
    """Activate or deactivate a student's account (admin only)."""
    try:
        student = student_service.set_student_active_status(db, student_id, payload.is_active)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message) from exc

    return StudentRead.model_validate(student)


@router.delete(
    "/{student_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete student profile (Admin)",
)
def delete_student(
    student_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> None:
    """Delete a student profile by ID (admin only). Entry logs retain audit history."""
    try:
        student_service.delete_student(db, student_id)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message) from exc
