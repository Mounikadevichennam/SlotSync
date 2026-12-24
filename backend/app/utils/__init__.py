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
from app.utils.validators import (
    ROLL_NUMBER_PREFIX_BY_YEAR,
    normalize_roll_number,
    validate_roll_number_for_academic_year,
)

__all__ = [
    "ROLL_NUMBER_PREFIX_BY_YEAR",
    "SLOT_DEFINITIONS",
    "SLOT_TIMEZONE",
    "SLOT_TIMEZONE_NAME",
    "SlotDefinition",
    "generate_qr_png",
    "get_current_active_slot",
    "get_ist_day_bounds_utc",
    "get_slot_for_academic_year",
    "is_within_slot",
    "normalize_roll_number",
    "save_student_photo",
    "to_ist",
    "validate_roll_number_for_academic_year",
]
