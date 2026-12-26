import logging
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes import (
    admin_router,
    auth_router,
    entries_router,
    health_router,
    qr_passes_router,
    slots_router,
    students_router,
)
from app.core.config import settings

FRONTEND_DIST_DIR = Path(__file__).resolve().parents[2] / "frontend" / "dist"
RESERVED_PREFIXES = ("api/", "uploads/", "docs", "redoc", "openapi.json")

logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("slotsync")

OPENAPI_TAGS = [
    {"name": "Health", "description": "Service health check (no database required)."},
    {
        "name": "Authentication",
        "description": "Student-only public registration, student roll-number login, and staff login.",
    },
    {
        "name": "Slots",
        "description": "Fixed daily entry slots in Asia/Kolkata timezone.",
    },
    {
        "name": "Students",
        "description": "Student profile management, self-service updates, and photo uploads.",
    },
    {
        "name": "QR Passes",
        "description": "QR pass issuance, rotation, revocation, and PNG rendering.",
    },
    {
        "name": "Entry Logs",
        "description": "Atomic QR scan verification with slot enforcement and audit logging.",
    },
    {
        "name": "Admin",
        "description": "Admin-only account provisioning, dashboard stats, and entry history.",
    },
]


def create_app() -> FastAPI:
    """Create and configure the SlotSync FastAPI application."""
    application = FastAPI(
        title=settings.APP_NAME,
        description=(
            "Backend API for **SlotSync** — student QR pass issuance and time-slot entry "
            "verification using 3 fixed `Asia/Kolkata` slots "
            "(12:00 PM–12:30 PM, 12:30 PM–1:00 PM, 1:00 PM–1:30 PM)."
        ),
        version="1.0.0",
        debug=settings.DEBUG,
        openapi_tags=OPENAPI_TAGS,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @application.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy", "camera=(self), microphone=(), geolocation=()"
        )
        response.headers.setdefault("X-XSS-Protection", "0")
        if settings.APP_ENV.lower() == "production":
            response.headers.setdefault(
                "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
            )
        return response

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content={"detail": "An internal server error occurred. Please try again later."},
        )

    application.mount(
        "/uploads",
        StaticFiles(directory=settings.UPLOAD_DIR, check_dir=False),
        name="uploads",
    )

    # API routes are registered before the SPA fallback so they always take priority.
    application.include_router(health_router)
    application.include_router(auth_router, prefix=settings.API_V1_PREFIX)
    application.include_router(slots_router, prefix=settings.API_V1_PREFIX)
    application.include_router(students_router, prefix=settings.API_V1_PREFIX)
    application.include_router(qr_passes_router, prefix=settings.API_V1_PREFIX)
    application.include_router(entries_router, prefix=settings.API_V1_PREFIX)
    application.include_router(admin_router, prefix=settings.API_V1_PREFIX)

    # Serve the built React SPA from frontend/dist when present (single-origin mode).
    if FRONTEND_DIST_DIR.is_dir():
        dist_root = FRONTEND_DIST_DIR.resolve()
        assets_dir = dist_root / "assets"
        if assets_dir.is_dir():
            application.mount(
                "/assets",
                StaticFiles(directory=str(assets_dir), check_dir=False),
                name="frontend_assets",
            )

        index_file = dist_root / "index.html"

        @application.get("/{full_path:path}", include_in_schema=False)
        async def serve_spa(full_path: str):
            # Never swallow unknown API, upload, or OpenAPI documentation paths.
            if full_path == "api" or full_path.startswith(RESERVED_PREFIXES):
                return JSONResponse({"detail": "Not Found"}, status_code=404)

            if full_path:
                candidate = (dist_root / full_path).resolve()
                if candidate.is_file() and dist_root in candidate.parents:
                    return FileResponse(candidate)

            if index_file.is_file():
                return FileResponse(index_file)
            return JSONResponse({"detail": "Frontend build not found."}, status_code=404)

    return application


app = create_app()
