from datetime import datetime
from enum import Enum
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Enum as SAEnum, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, utc_now

if TYPE_CHECKING:
    from app.models.entry_log import EntryLog
    from app.models.student import Student


class UserRole(str, Enum):
    """Supported user roles in SlotSync."""

    STUDENT = "student"
    SCANNER = "scanner"
    ADMIN = "admin"


class User(Base):
    """User account model for students, scanners, and administrators."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        SAEnum(UserRole, name="user_role", values_callable=lambda obj: [e.value for e in obj]),
        index=True,
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        server_default="true",
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        server_default=func.now(),
        nullable=False,
    )

    # One-to-one optional profile (populated for student-role users).
    student: Mapped["Student | None"] = relationship(
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    # One-to-many audit trail of scans performed by this user (scanner/admin).
    scanned_logs: Mapped[list["EntryLog"]] = relationship(
        back_populates="scanner",
        foreign_keys="EntryLog.scanner_id",
    )
