from app.api.routes.admin import router as admin_router
from app.api.routes.auth import router as auth_router
from app.api.routes.entries import router as entries_router
from app.api.routes.health import router as health_router
from app.api.routes.qr_passes import router as qr_passes_router
from app.api.routes.slots import router as slots_router
from app.api.routes.students import router as students_router

__all__ = [
    "admin_router",
    "auth_router",
    "entries_router",
    "health_router",
    "qr_passes_router",
    "slots_router",
    "students_router",
]
