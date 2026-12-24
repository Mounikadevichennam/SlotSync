from fastapi import APIRouter

from app.core.config import settings

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check() -> dict[str, str]:
    """Simple health-check endpoint that does not require a database connection."""
    return {"status": "healthy", "project": settings.APP_NAME}
