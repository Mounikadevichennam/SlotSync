from app.schemas.admin import AdminStatsResponse
from app.schemas.auth import (
    AdminUserCreate,
    StudentLogin,
    StudentRegister,
    StudentRegisterResponse,
    TokenPayload,
    TokenResponse,
    UserLogin,
    UserRead,
    UserStatusUpdate,
)
from app.schemas.entry_log import EntryLogRead, EntryScanRequest, EntryScanResponse
from app.schemas.qr_pass import QRPassRead
from app.schemas.slots import SlotInfo, SlotsStatusResponse
from app.schemas.student import StudentCreate, StudentRead, StudentSelfUpdate, StudentUpdate

__all__ = [
    "AdminStatsResponse",
    "AdminUserCreate",
    "EntryLogRead",
    "EntryScanRequest",
    "EntryScanResponse",
    "QRPassRead",
    "SlotInfo",
    "SlotsStatusResponse",
    "StudentCreate",
    "StudentLogin",
    "StudentRead",
    "StudentRegister",
    "StudentRegisterResponse",
    "StudentSelfUpdate",
    "StudentUpdate",
    "TokenPayload",
    "TokenResponse",
    "UserLogin",
    "UserRead",
    "UserStatusUpdate",
]
