from datetime import datetime
import re

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.student import TimeSlot
from app.schemas.slots import SlotInfo
from app.utils.validators import normalize_roll_number

ROLL_NUMBER_PATTERN = re.compile(r"^[A-Za-z0-9._/-]+$")


def _validate_photo_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    lower = cleaned.lower()
    if not (lower.startswith("https://") or lower.startswith("http://") or cleaned.startswith("/uploads/")):
        raise ValueError("Photo URL must start with https://, http://, or /uploads/.")
    return cleaned


class StudentCreate(BaseModel):
    """Admin schema for creating a student profile linked to an existing student User."""

    user_id: int = Field(..., gt=0)
    full_name: str = Field(..., min_length=2, max_length=150)
    roll_number: str = Field(..., min_length=2, max_length=50)
    email: EmailStr | None = None
    time_slot: TimeSlot
    photo_url: str | None = Field(default=None, max_length=500)

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters long.")
        return cleaned

    @field_validator("roll_number")
    @classmethod
    def clean_roll_number(cls, value: str) -> str:
        cleaned = normalize_roll_number(value)
        if len(cleaned) < 2 or not ROLL_NUMBER_PATTERN.match(cleaned):
            raise ValueError("Invalid roll number format.")
        return cleaned

    @field_validator("email", mode="before")
    @classmethod
    def blank_email_to_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr | None) -> str | None:
        return value.strip().lower() if value is not None else None

    @field_validator("photo_url")
    @classmethod
    def normalize_photo_url(cls, value: str | None) -> str | None:
        return _validate_photo_url(value)


class StudentSelfUpdate(BaseModel):
    """Permitted profile fields a student may update.

    roll_number, time_slot, and assigned_slot are forbidden to prevent tampering.
    """

    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    email: EmailStr | None = None
    photo_url: str | None = Field(default=None, max_length=500)

    @field_validator("full_name")
    @classmethod
    def strip_optional_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters long.")
        return cleaned

    @field_validator("email", mode="before")
    @classmethod
    def blank_optional_email_to_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("email")
    @classmethod
    def normalize_optional_email(cls, value: EmailStr | None) -> str | None:
        if value is None:
            return None
        return value.strip().lower()

    @field_validator("photo_url")
    @classmethod
    def normalize_optional_photo_url(cls, value: str | None) -> str | None:
        return _validate_photo_url(value)


class StudentUpdate(BaseModel):
    """Admin schema for partially updating any student profile field."""

    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    roll_number: str | None = Field(default=None, min_length=2, max_length=50)
    email: EmailStr | None = None
    time_slot: TimeSlot | None = None
    photo_url: str | None = Field(default=None, max_length=500)

    @field_validator("full_name")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters long.")
        return cleaned

    @field_validator("roll_number")
    @classmethod
    def clean_optional_roll_number(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = normalize_roll_number(value)
        if len(cleaned) < 2 or not ROLL_NUMBER_PATTERN.match(cleaned):
            raise ValueError("Invalid roll number format.")
        return cleaned

    @field_validator("email", mode="before")
    @classmethod
    def blank_optional_email_to_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("email")
    @classmethod
    def normalize_optional_email(cls, value: EmailStr | None) -> str | None:
        if value is None:
            return None
        return value.strip().lower()

    @field_validator("photo_url")
    @classmethod
    def normalize_optional_photo_url(cls, value: str | None) -> str | None:
        return _validate_photo_url(value)


class StudentRead(BaseModel):
    """Public student profile representation including selected entry slot."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    full_name: str
    roll_number: str
    email: EmailStr | None = None
    time_slot: TimeSlot
    assigned_slot: SlotInfo
    photo_url: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime
