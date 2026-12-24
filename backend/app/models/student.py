from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Enum as SAEnum, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, utc_now

if TYPE_CHECKING:
    from app.models.entry_log import EntryLog
    from app.models.qr_pass import QRPass
    from app.models.user import User


class AcademicYear(str, Enum):
    """Supported student academic years."""

    FIRST_YEAR = "first_year"
    SECOND_YEAR = "second_year"


class Student(Base):
    """Student profile linked one-to-one with a User account."""

    __tablename__ = "students"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    roll_number: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    academic_year: Mapped[AcademicYear] = mapped_column(
        SAEnum(
            AcademicYear,
            name="academic_year",
            values_callable=lambda obj: [e.value for e in obj],
        ),
        index=True,
        nullable=False,
    )
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        server_default=func.now(),
        nullable=False,
    )

    user: Mapped["User"] = relationship(back_populates="student")
    qr_passes: Mapped[list["QRPass"]] = relationship(
        back_populates="student",
        cascade="all, delete-orphan",
    )
    entry_logs: Mapped[list["EntryLog"]] = relationship(
        back_populates="student",
        passive_deletes=True,
    )

    @property
    def is_active(self) -> bool:
        """Reflect whether the student's linked User account is active."""
        return bool(self.user.is_active) if self.user is not None else False

    @property
    def assigned_slot(self) -> dict[str, str]:
        """Return the fixed entry slot automatically derived from academic_year."""
        from app.utils.slots import get_slot_for_academic_year

        slot = get_slot_for_academic_year(self.academic_year)
        return {
            "academic_year": slot.academic_year.value,
            "label": slot.label,
            "start_time": slot.start_time.strftime("%H:%M"),
            "end_time": slot.end_time.strftime("%H:%M"),
            "display_window": slot.display_window,
            "timezone": slot.timezone,
        }
