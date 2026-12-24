from pydantic import BaseModel

from app.schemas.slots import SlotInfo


class AdminStatsResponse(BaseModel):
    """Summary metrics for the SlotSync admin dashboard."""

    total_students: int
    active_students: int
    slot_1_students: int
    slot_2_students: int
    slot_3_students: int
    total_scanners: int
    total_scans: int
    successful_scans: int
    rejected_scans: int
    today_successful_scans: int
    today_rejected_scans: int
    timezone: str
    server_time_ist: str
    current_active_slot: SlotInfo | None
