from datetime import datetime

from pydantic import BaseModel, ConfigDict


class QRPassRead(BaseModel):
    """Public representation of a student's QR pass metadata."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    student_id: int
    token: str
    is_active: bool
    created_at: datetime
