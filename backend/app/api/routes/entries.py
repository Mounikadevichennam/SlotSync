from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.database.session import get_db
from app.models.entry_log import ScanStatus
from app.models.student import AcademicYear
from app.models.user import User, UserRole
from app.schemas.entry_log import EntryLogRead, EntryScanRequest, EntryScanResponse
from app.schemas.slots import SlotInfo
from app.schemas.student import StudentRead
from app.services import entry_service, student_service

router = APIRouter(prefix="/entries", tags=["Entry Logs"])


@router.post(
    "/scan",
    response_model=EntryScanResponse,
    summary="Scan and validate a student QR pass",
)
def scan_qr_pass(
    payload: EntryScanRequest,
    current_user: User = Depends(require_roles(UserRole.SCANNER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> EntryScanResponse:
    """Verify a QR token against the database, fixed IST slot window, and duplicate check-ins.

    Uses backend server time (`Asia/Kolkata`) and atomic row-level locking on PostgreSQL.
    Every scan attempt is logged with timestamp, scanner ID, status, and rejection reason.
    """
    log, student, message = entry_service.process_scan(db, payload.qr_token, current_user)
    student_read = StudentRead.model_validate(student) if student is not None else None
    assigned_slot = SlotInfo(**student.assigned_slot) if student is not None else None

    return EntryScanResponse(
        status=log.scan_status,
        message=message,
        student_name=student.full_name if student is not None else None,
        roll_number=student.roll_number if student is not None else None,
        academic_year=student.academic_year if student is not None else None,
        assigned_slot=assigned_slot,
        log=entry_service.serialize_entry_log(log),
        student=student_read,
    )


@router.get(
    "/logs/me",
    response_model=list[EntryLogRead],
    summary="List authenticated student's own scan history",
)
def list_my_entry_logs(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_db),
) -> list[EntryLogRead]:
    """List entry logs belonging to the authenticated student."""
    student = student_service.get_student_by_user_id(db, current_user.id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found for this account.",
        )

    logs = entry_service.list_entry_logs(db, student_id=student.id, skip=skip, limit=limit)
    return [entry_service.serialize_entry_log(log) for log in logs]


@router.get(
    "/logs",
    response_model=list[EntryLogRead],
    summary="List and filter scan history (Scanner / Admin)",
)
def list_entry_logs(
    scan_status: ScanStatus | None = None,
    student_id: int | None = None,
    scanner_id: int | None = None,
    academic_year: AcademicYear | None = None,
    roll_number: str | None = None,
    date_from: date | None = Query(default=None, description="Start date in IST (YYYY-MM-DD)"),
    date_to: date | None = Query(default=None, description="End date in IST (YYYY-MM-DD)"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    _staff: User = Depends(require_roles(UserRole.SCANNER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> list[EntryLogRead]:
    """List entry audit logs with optional filters and pagination (scanner or admin)."""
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
