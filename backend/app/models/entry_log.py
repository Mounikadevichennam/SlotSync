from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Enum as SAEnum, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, utc_now

if TYPE_CHECKING:
    from app.models.student import Student
    from app.models.user import User


class ScanStatus(str, Enum):
    """Outcome of a QR pass entry scan."""

    SUCCESS = "success"
    REJECTED = "rejected"


class EntryLog(Base):
    """Audit record for every QR scan attempt at entry."""

    __tablename__ = "entry_logs"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    # Nullable so unrecognized/invalid QR scans are still recorded.
    student_id: Mapped[int | None] = mapped_column(
        ForeignKey("students.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    qr_token: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    scan_status: Mapped[ScanStatus] = mapped_column(
        SAEnum(ScanStatus, name="scan_status", values_callable=lambda obj: [e.value for e in obj]),
        index=True,
        nullable=False,
    )
    rejection_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    scanned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        server_default=func.now(),
        index=True,
        nullable=False,
    )
    scanner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )

    student: Mapped["Student | None"] = relationship(back_populates="entry_logs")
    scanner: Mapped["User"] = relationship(
        back_populates="scanned_logs",
        foreign_keys=[scanner_id],
    )
