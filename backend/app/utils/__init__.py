from app.utils.files import save_student_photo
from app.utils.qr import generate_qr_png
from app.utils.slots import (
    SLOT_DEFINITIONS,
    SLOT_TIMEZONE,
    SLOT_TIMEZONE_NAME,
    SlotDefinition,
    get_current_active_slot,
    get_ist_day_bounds_utc,
    get_slot_for_academic_year,
    is_within_slot,
    to_ist,
)

__all__ = [
    "SLOT_DEFINITIONS",
    "SLOT_TIMEZONE",
    "SLOT_TIMEZONE_NAME",
    "SlotDefinition",
    "generate_qr_png",
    "get_current_active_slot",
    "get_ist_day_bounds_utc",
    "get_slot_for_academic_year",
    "is_within_slot",
    "save_student_photo",
    "to_ist",
]
