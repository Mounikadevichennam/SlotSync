from datetime import datetime
import re

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.models.student import AcademicYear
from app.models.user import UserRole
from app.schemas.qr_pass import QRPassRead
from app.schemas.student import StudentRead
from app.utils.validators import normalize_roll_number, validate_roll_number_for_academic_year

USERNAME_PATTERN = re.compile(r"^[a-z0-9._-]+$")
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


def _validate_password_bytes(value: str) -> str:
    if len(value.encode("utf-8")) > 72:
        raise ValueError("Password must not exceed 72 bytes.")
    return value


class StudentRegister(BaseModel):
    """Public registration schema (restricted to students only)."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(..., min_length=2, max_length=150)
    roll_number: str = Field(..., min_length=2, max_length=50)
    email: EmailStr
    academic_year: AcademicYear
    photo_url: str | None = Field(default=None, max_length=500)
    password: str = Field(..., min_length=8, max_length=72)

    @field_validator("full_name")
    @classmethod
    def clean_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters long.")
        return cleaned

    @field_validator("roll_number")
    @classmethod
    def normalize_roll_number(cls, value: str) -> str:
        cleaned = normalize_roll_number(value)
        if len(cleaned) < 2:
            raise ValueError("Roll number must be at least 2 characters long.")
        if not ROLL_NUMBER_PATTERN.match(cleaned):
            raise ValueError(
                "Roll number may only contain letters, numbers, dots, underscores, slashes, and hyphens."
            )
        return cleaned

    @model_validator(mode="after")
    def validate_roll_prefix(self) -> "StudentRegister":
        self.roll_number = validate_roll_number_for_academic_year(
            self.roll_number, self.academic_year
        )
        return self

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return value.strip().lower()

    @field_validator("photo_url")
    @classmethod
    def normalize_photo_url(cls, value: str | None) -> str | None:
        return _validate_photo_url(value)

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        return _validate_password_bytes(value)


class StudentLogin(BaseModel):
    """Student login schema using roll number and password."""

    roll_number: str = Field(..., min_length=1, max_length=50)
    password: str = Field(..., min_length=1, max_length=72)

    @field_validator("roll_number")
    @classmethod
    def normalize_roll_number(cls, value: str) -> str:
        return value.strip().upper()


class UserLogin(BaseModel):
    """Login schema for scanner/admin accounts (username + password)."""

    username: str = Field(..., min_length=1, max_length=100)
    password: str = Field(..., min_length=1, max_length=72)

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        return value.strip().lower()


class AdminUserCreate(BaseModel):
    """Schema used by admins to create scanner or admin accounts."""

    username: str = Field(..., min_length=3, max_length=100)
    password: str = Field(..., min_length=8, max_length=72)

    @field_validator("username")
    @classmethod
    def normalize_and_validate_username(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if len(cleaned) < 3:
            raise ValueError("Username must be at least 3 characters long.")
        if not USERNAME_PATTERN.match(cleaned):
            raise ValueError(
                "Username may only contain letters, numbers, dots, underscores, and hyphens."
            )
        return cleaned

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        return _validate_password_bytes(value)


class UserStatusUpdate(BaseModel):
    """Schema for activating or deactivating a user account."""

    is_active: bool


class UserRead(BaseModel):
    """Public user representation returned by API responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    role: UserRole
    is_active: bool
    created_at: datetime


class TokenResponse(BaseModel):
    """Response schema returned after successful authentication."""

    access_token: str
    token_type: str = "bearer"
    user: UserRead
    student: StudentRead | None = None


class StudentRegisterResponse(BaseModel):
    """Response returned after successful public student registration."""

    access_token: str
    token_type: str = "bearer"
    user: UserRead
    student: StudentRead
    qr_pass: QRPassRead


class TokenPayload(BaseModel):
    """Expected JWT payload claims."""

    sub: str | None = None
    role: str | None = None
    iat: int | None = None
    exp: int | None = None
