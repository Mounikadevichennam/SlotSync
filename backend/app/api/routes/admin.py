from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.exceptions import ConflictError, NotFoundError
from app.database.session import get_db
from app.models.entry_log import ScanStatus
from app.models.student import AcademicYear
from app.models.user import User, UserRole
from app.schemas.admin import AdminStatsResponse
from app.schemas.auth import (
    AdminUserCreate,
    StudentRegister,
    StudentRegisterResponse,
    UserRead,
    UserStatusUpdate,
)
from app.schemas.entry_log import EntryLogRead
from app.schemas.qr_pass import QRPassRead
from app.schemas.student import StudentRead
from app.services import admin_service, auth_service, entry_service

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.post(
    "/scanners",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a scanner account (Admin)",
)
def create_scanner_account(
    payload: AdminUserCreate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> UserRead:
    """Create a new scanner user account (admin only)."""
    try:
        user = auth_service.create_staff_user(db, payload, role=UserRole.SCANNER)
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=exc.message) from exc

    return UserRead.model_validate(user)


@router.post(
    "/admins",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create an admin account (Admin)",
)
def create_admin_account(
    payload: AdminUserCreate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> UserRead:
    """Create a new admin user account (admin only)."""
    try:
        user = auth_service.create_staff_user(db, payload, role=UserRole.ADMIN)
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=exc.message) from exc

    return UserRead.model_validate(user)


@router.post(
    "/students",
    response_model=StudentRegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a student account, profile, and QR pass (Admin)",
)
def create_student_with_account(
    payload: StudentRegister,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> StudentRegisterResponse:
    """Create a student account, profile with assigned slot, and active QR pass in one step."""
    try:
        user, student, qr_pass = auth_service.register_student(db, payload)
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=exc.message) from exc

    token_response = auth_service.issue_token_for_user(user, student=student)
    return StudentRegisterResponse(
        access_token=token_response.access_token,
        token_type=token_response.token_type,
        user=UserRead.model_validate(user),
        student=StudentRead.model_validate(student),
        qr_pass=QRPassRead.model_validate(qr_pass),
    )


@router.get("/users", response_model=list[UserRead], summary="List user accounts (Admin)")
def list_users(
    role: UserRole | None = None,
    is_active: bool | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> list[UserRead]:
    """List user accounts with optional role and active-status filters."""
    users = auth_service.list_users(db, role=role, is_active=is_active, skip=skip, limit=limit)
    return [UserRead.model_validate(user) for user in users]


@router.patch(
    "/users/{user_id}/status",
    response_model=UserRead,
    summary="Activate or deactivate any user account (Admin)",
)
def update_user_status(
    user_id: int,
    payload: UserStatusUpdate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> UserRead:
    """Activate or deactivate a student, scanner, or admin account."""
    try:
        user = auth_service.set_user_active_status(db, user_id, payload.is_active)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message) from exc

    return UserRead.model_validate(user)


@router.get(
    "/stats",
    response_model=AdminStatsResponse,
    summary="Get dashboard statistics (Admin)",
)
def get_admin_stats(
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> AdminStatsResponse:
    """Return registered student counts, successful/rejected scan counts, and IST slot status."""
    return admin_service.get_dashboard_stats(db)


@router.get(
    "/entries",
    response_model=list[EntryLogRead],
    summary="View filtered entry history (Admin)",
)
def list_admin_entry_history(
    scan_status: ScanStatus | None = None,
    student_id: int | None = None,
    scanner_id: int | None = None,
    academic_year: AcademicYear | None = None,
    roll_number: str | None = None,
    date_from: date | None = Query(default=None, description="Start date in IST (YYYY-MM-DD)"),
    date_to: date | None = Query(default=None, description="End date in IST (YYYY-MM-DD)"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> list[EntryLogRead]:
    """View entry history with full filter support (admin only)."""
    logs = entry_service.list_entry_logs(
        db,
        scan_status=scan_status,
        student_id=student_id,
        scanner_id=scanner_id,
        academic_year=academic_year,
        roll_number=roll_number,
        date_from=date_from,
        date_to=date_to,
        skip=skip,
        limit=limit,
    )
    return [entry_service.serialize_entry_log(log) for log in logs]
