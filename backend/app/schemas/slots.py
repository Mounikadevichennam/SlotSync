from pydantic import BaseModel

from app.models.student import AcademicYear


class SlotInfo(BaseModel):
    """Fixed daily entry slot details in Asia/Kolkata timezone."""

    academic_year: AcademicYear
    label: str
    start_time: str
    end_time: str
    display_window: str
    timezone: str


class SlotsStatusResponse(BaseModel):
    """Overview of fixed slots and current server time in IST."""

    timezone: str
    server_time_ist: str
    current_active_slot: SlotInfo | None
    slots: list[SlotInfo]
