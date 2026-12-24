from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.entry_log import ScanStatus
from app.models.student import AcademicYear
from app.schemas.slots import SlotInfo
from app.schemas.student import StudentRead


class EntryScanRequest(BaseModel):
    """Request payload submitted when scanning a QR pass token."""

    qr_token: str = Field(..., min_length=1, max_length=128)

    @field_validator("qr_token")
    @classmethod
    def strip_token(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("QR token cannot be empty.")
        return cleaned


class EntryLogRead(BaseModel):
    """Audit log representation of a QR scan attempt."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    student_id: int | None
    student_name: str | None = None
    roll_number: str | None = None
    academic_year: AcademicYear | None = None
    qr_token: str
    scan_status: ScanStatus
    rejection_reason: str | None
    scanned_at: datetime
    scanner_id: int


class EntryScanResponse(BaseModel):
    """Result returned to the scanner after verifying a QR pass."""

    status: ScanStatus
    message: str
    student_name: str | None = None
    roll_number: str | None = None
    academic_year: AcademicYear | None = None
    assigned_slot: SlotInfo | None = None
    log: EntryLogRead
    student: StudentRead | None = None
