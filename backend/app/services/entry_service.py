from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.entry_log import EntryLog, ScanStatus
from app.models.student import AcademicYear, Student
from app.models.user import User
from app.schemas.entry_log import EntryLogRead
from app.services import qr_pass_service
from app.utils.slots import (
    SLOT_TIMEZONE,
    get_ist_day_bounds_utc,
    get_slot_for_academic_year,
    is_within_slot,
    to_ist,
)


def serialize_entry_log(log: EntryLog) -> EntryLogRead:
    """Convert an EntryLog ORM row into an EntryLogRead schema with student summary fields."""
    student = log.student
    return EntryLogRead(
        id=log.id,
        student_id=log.student_id,
        student_name=student.full_name if student is not None else None,
        roll_number=student.roll_number if student is not None else None,
        academic_year=student.academic_year if student is not None else None,
        qr_token=log.qr_token,
        scan_status=log.scan_status,
        rejection_reason=log.rejection_reason,
        scanned_at=log.scanned_at,
        scanner_id=log.scanner_id,
    )


def has_successful_checkin_today(
    db: Session,
    student_id: int,
    now: datetime,
) -> bool:
    """Check whether the student already has a successful scan on the current IST date."""
    day_start_utc, day_end_utc = get_ist_day_bounds_utc(now)
    stmt = (
        select(EntryLog.id)
        .where(
            EntryLog.student_id == student_id,
            EntryLog.scan_status == ScanStatus.SUCCESS,
            EntryLog.scanned_at >= day_start_utc,
            EntryLog.scanned_at < day_end_utc,
        )
        .limit(1)
    )
    return db.execute(stmt).scalar_one_or_none() is not None


def process_scan(
    db: Session,
    qr_token: str,
    scanner: User,
    *,
    now: datetime | None = None,
) -> tuple[EntryLog, Student | None, str]:
    """Verify a QR pass against DB, slot time (Asia/Kolkata), and duplicate check-ins atomically.

    Concurrent scans for the same student are serialized on PostgreSQL via row-level locking
    (SELECT ... FOR UPDATE on the Student row) inside a single transaction.
    Always persists an EntryLog audit record for every attempt.

    The optional `now` argument is strictly for deterministic unit tests; API routes always use
    the backend server time.
    """
    server_now = now if now is not None else datetime.now(timezone.utc)
    cleaned_token = qr_token.strip()
    qr_pass = qr_pass_service.get_pass_by_token(db, cleaned_token)

    student: Student | None = None
    scan_status = ScanStatus.REJECTED
    rejection_reason: str | None = None

    if qr_pass is None:
        rejection_reason = "Invalid QR token."
    else:
        # Lock the Student row (no outer join) so concurrent scans for the same student
        # serialize cleanly on PostgreSQL and prevent duplicate successful check-ins.
        student_stmt = (
            select(Student)
            .where(Student.id == qr_pass.student_id)
            .with_for_update()
        )
        student = db.execute(student_stmt).scalar_one_or_none()
        linked_user = db.get(User, student.user_id) if student is not None else None

        if student is None:
            rejection_reason = "Associated student profile not found."
        elif not qr_pass.is_active:
            rejection_reason = "QR pass is inactive or revoked."
        elif linked_user is None or not linked_user.is_active:
            rejection_reason = "Student account is inactive."
        elif not is_within_slot(student.academic_year, server_now):
            slot = get_slot_for_academic_year(student.academic_year)
            ist_str = to_ist(server_now).strftime("%I:%M %p IST")
            rejection_reason = (
                f"Outside assigned entry slot ({slot.label}: {slot.display_window}). "
                f"Current server time: {ist_str}."
            )
        elif has_successful_checkin_today(db, student.id, server_now):
            rejection_reason = "Duplicate entry: student has already checked in today."
        else:
            scan_status = ScanStatus.SUCCESS
            rejection_reason = None

    log = EntryLog(
        student_id=student.id if student is not None else None,
        qr_token=cleaned_token,
        scan_status=scan_status,
        rejection_reason=rejection_reason,
        scanned_at=server_now,
        scanner_id=scanner.id,
    )
    db.add(log)
    try:
        db.commit()
    except IntegrityError:
        # Fallback if a concurrent transaction won the race on the PostgreSQL partial unique index.
        db.rollback()
        scan_status = ScanStatus.REJECTED
        rejection_reason = "Duplicate entry: student has already checked in today."
        log = EntryLog(
            student_id=student.id if student is not None else None,
            qr_token=cleaned_token,
            scan_status=scan_status,
            rejection_reason=rejection_reason,
            scanned_at=server_now,
            scanner_id=scanner.id,
        )
        db.add(log)
        db.commit()
        if student is not None:
            student = db.get(Student, student.id)

    db.refresh(log)

    if student is not None:
        db.refresh(student)
        # Ensure relationship is populated for response serialization.
        _ = student.user

    message = (
        f"Entry granted for {student.full_name} ({student.roll_number})."
        if scan_status == ScanStatus.SUCCESS and student is not None
        else (rejection_reason or "Entry rejected.")
    )
    return log, student, message


def list_entry_logs(
    db: Session,
    scan_status: ScanStatus | None = None,
    student_id: int | None = None,
    scanner_id: int | None = None,
    academic_year: AcademicYear | None = None,
    roll_number: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[EntryLog]:
    """List entry audit logs with optional filters (IST dates) and pagination, newest first."""
    stmt = select(EntryLog).options(joinedload(EntryLog.student))

    if academic_year is not None or roll_number is not None:
        stmt = stmt.join(EntryLog.student)
        if academic_year is not None:
            stmt = stmt.where(Student.academic_year == academic_year)
        if roll_number is not None:
            stmt = stmt.where(Student.roll_number == roll_number.strip().upper())

    if scan_status is not None:
        stmt = stmt.where(EntryLog.scan_status == scan_status)
    if student_id is not None:
        stmt = stmt.where(EntryLog.student_id == student_id)
    if scanner_id is not None:
        stmt = stmt.where(EntryLog.scanner_id == scanner_id)
    if date_from is not None:
        start_utc = datetime.combine(date_from, time.min, tzinfo=SLOT_TIMEZONE).astimezone(
            timezone.utc
        )
        stmt = stmt.where(EntryLog.scanned_at >= start_utc)
    if date_to is not None:
        end_utc = (
            datetime.combine(date_to, time.min, tzinfo=SLOT_TIMEZONE) + timedelta(days=1)
        ).astimezone(timezone.utc)
        stmt = stmt.where(EntryLog.scanned_at < end_utc)

    stmt = stmt.order_by(EntryLog.scanned_at.desc()).offset(skip).limit(limit)
    return list(db.execute(stmt).scalars().all())
