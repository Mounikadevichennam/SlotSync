from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.entry_log import EntryLog, ScanStatus
from app.models.student import Student, TimeSlot
from app.models.user import User, UserRole
from app.schemas.admin import AdminStatsResponse
from app.schemas.slots import SlotInfo
from app.utils.slots import (
    SLOT_TIMEZONE_NAME,
    get_current_active_slot,
    get_ist_day_bounds_utc,
    to_ist,
)


def get_dashboard_stats(
    db: Session,
    *,
    now: datetime | None = None,
) -> AdminStatsResponse:
    """Aggregate student, scanner, and scan statistics for the admin dashboard."""
    ist_now = to_ist(now)
    day_start_utc, day_end_utc = get_ist_day_bounds_utc(now)

    total_students = db.execute(select(func.count(Student.id))).scalar_one()
    active_students = db.execute(
        select(func.count(Student.id)).join(Student.user).where(User.is_active.is_(True))
    ).scalar_one()
    slot_1_students = db.execute(
        select(func.count(Student.id)).where(Student.time_slot == TimeSlot.SLOT_1)
    ).scalar_one()
    slot_2_students = db.execute(
        select(func.count(Student.id)).where(Student.time_slot == TimeSlot.SLOT_2)
    ).scalar_one()
    slot_3_students = db.execute(
        select(func.count(Student.id)).where(Student.time_slot == TimeSlot.SLOT_3)
    ).scalar_one()
    total_scanners = db.execute(
        select(func.count(User.id)).where(User.role == UserRole.SCANNER)
    ).scalar_one()

    total_scans = db.execute(select(func.count(EntryLog.id))).scalar_one()
    successful_scans = db.execute(
        select(func.count(EntryLog.id)).where(EntryLog.scan_status == ScanStatus.SUCCESS)
    ).scalar_one()
    rejected_scans = db.execute(
        select(func.count(EntryLog.id)).where(EntryLog.scan_status == ScanStatus.REJECTED)
    ).scalar_one()

    today_successful_scans = db.execute(
        select(func.count(EntryLog.id)).where(
            EntryLog.scan_status == ScanStatus.SUCCESS,
            EntryLog.scanned_at >= day_start_utc,
            EntryLog.scanned_at < day_end_utc,
        )
    ).scalar_one()
    today_rejected_scans = db.execute(
        select(func.count(EntryLog.id)).where(
            EntryLog.scan_status == ScanStatus.REJECTED,
            EntryLog.scanned_at >= day_start_utc,
            EntryLog.scanned_at < day_end_utc,
        )
    ).scalar_one()

    active_slot_def = get_current_active_slot(now)
    current_active_slot = (
        SlotInfo(
            time_slot=active_slot_def.time_slot,
            label=active_slot_def.label,
            start_time=active_slot_def.start_time.strftime("%H:%M"),
            end_time=active_slot_def.end_time.strftime("%H:%M"),
            display_window=active_slot_def.display_window,
            timezone=active_slot_def.timezone,
        )
        if active_slot_def is not None
        else None
    )

    return AdminStatsResponse(
        total_students=total_students,
        active_students=active_students,
        slot_1_students=slot_1_students,
        slot_2_students=slot_2_students,
        slot_3_students=slot_3_students,
        total_scanners=total_scanners,
        total_scans=total_scans,
        successful_scans=successful_scans,
        rejected_scans=rejected_scans,
        today_successful_scans=today_successful_scans,
        today_rejected_scans=today_rejected_scans,
        timezone=SLOT_TIMEZONE_NAME,
        server_time_ist=ist_now.isoformat(),
        current_active_slot=current_active_slot,
    )
