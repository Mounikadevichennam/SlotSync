from dataclasses import dataclass
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from app.core.config import settings
from app.models.student import AcademicYear

SLOT_TIMEZONE_NAME: str = settings.SLOT_TIMEZONE
SLOT_TIMEZONE: ZoneInfo = ZoneInfo(SLOT_TIMEZONE_NAME)


@dataclass(frozen=True)
class SlotDefinition:
    """Immutable definition for a fixed daily entry slot in Asia/Kolkata time."""

    academic_year: AcademicYear
    label: str
    start_time: time
    end_time: time
    display_window: str
    timezone: str = SLOT_TIMEZONE_NAME

    def contains(self, local_time: time) -> bool:
        """Return True when local_time is in [start_time, end_time)."""
        return self.start_time <= local_time < self.end_time


# Fixed slot configuration (start inclusive, end exclusive):
# - First Year:  12:00 PM <= t < 12:45 PM IST
# - Second Year: 12:45 PM <= t <  1:30 PM IST
SLOT_DEFINITIONS: dict[AcademicYear, SlotDefinition] = {
    AcademicYear.FIRST_YEAR: SlotDefinition(
        academic_year=AcademicYear.FIRST_YEAR,
        label="First Year Slot",
        start_time=time(12, 0),
        end_time=time(12, 45),
        display_window="12:00 PM - 12:45 PM IST",
    ),
    AcademicYear.SECOND_YEAR: SlotDefinition(
        academic_year=AcademicYear.SECOND_YEAR,
        label="Second Year Slot",
        start_time=time(12, 45),
        end_time=time(13, 30),
        display_window="12:45 PM - 1:30 PM IST",
    ),
}


def get_slot_for_academic_year(academic_year: AcademicYear) -> SlotDefinition:
    """Return the fixed entry slot definition for the given academic year."""
    return SLOT_DEFINITIONS[academic_year]


def to_ist(dt: datetime | None = None) -> datetime:
    """Convert a datetime (or current UTC server time) to Asia/Kolkata timezone."""
    if dt is None:
        return datetime.now(timezone.utc).astimezone(SLOT_TIMEZONE)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(SLOT_TIMEZONE)


def is_within_slot(academic_year: AcademicYear, now: datetime | None = None) -> bool:
    """Check whether server time (or provided timestamp) falls within the year's slot."""
    local_dt = to_ist(now)
    local_time = local_dt.timetz().replace(tzinfo=None)
    return get_slot_for_academic_year(academic_year).contains(local_time)


def get_current_active_slot(now: datetime | None = None) -> SlotDefinition | None:
    """Return whichever fixed slot is currently active in Asia/Kolkata time, or None."""
    local_dt = to_ist(now)
    local_time = local_dt.timetz().replace(tzinfo=None)
    for slot in SLOT_DEFINITIONS.values():
        if slot.contains(local_time):
            return slot
    return None


def get_ist_day_bounds_utc(now: datetime | None = None) -> tuple[datetime, datetime]:
    """Return [start_of_day, start_of_next_day) in UTC for the current IST calendar date."""
    local_dt = to_ist(now)
    start_ist = datetime.combine(local_dt.date(), time.min, tzinfo=SLOT_TIMEZONE)
    end_ist = start_ist + timedelta(days=1)
    return start_ist.astimezone(timezone.utc), end_ist.astimezone(timezone.utc)
