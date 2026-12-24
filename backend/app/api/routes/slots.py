from fastapi import APIRouter

from app.schemas.slots import SlotInfo, SlotsStatusResponse
from app.utils.slots import (
    SLOT_DEFINITIONS,
    SLOT_TIMEZONE_NAME,
    get_current_active_slot,
    to_ist,
)

router = APIRouter(prefix="/slots", tags=["Slots"])


def _to_slot_info(slot_def) -> SlotInfo:
    return SlotInfo(
        academic_year=slot_def.academic_year,
        label=slot_def.label,
        start_time=slot_def.start_time.strftime("%H:%M"),
        end_time=slot_def.end_time.strftime("%H:%M"),
        display_window=slot_def.display_window,
        timezone=slot_def.timezone,
    )


@router.get(
    "",
    response_model=SlotsStatusResponse,
    summary="Get fixed entry slot schedule and current IST server time",
)
def get_slots_status() -> SlotsStatusResponse:
    """Return the fixed daily entry slots in Asia/Kolkata timezone and active slot status."""
    active = get_current_active_slot()
    return SlotsStatusResponse(
        timezone=SLOT_TIMEZONE_NAME,
        server_time_ist=to_ist().isoformat(),
        current_active_slot=_to_slot_info(active) if active is not None else None,
        slots=[_to_slot_info(slot) for slot in SLOT_DEFINITIONS.values()],
    )
