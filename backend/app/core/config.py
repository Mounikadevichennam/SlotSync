from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(url: str | None) -> str | None:
    """Normalize PostgreSQL connection URLs to use the installed psycopg2 driver.

    Converts:
      - postgres://...           -> postgresql+psycopg2://...
      - postgresql://...         -> postgresql+psycopg2://...
      - postgresql+psycopg://... -> postgresql+psycopg2://...
    Leaves postgresql+psycopg2:// and non-PostgreSQL URLs (e.g., sqlite://) unchanged.
    """
    if url is None:
        return None
    cleaned = url.strip()
    if not cleaned:
        return None

    for prefix in ("postgres://", "postgresql://", "postgresql+psycopg://"):
        if cleaned.startswith(prefix):
            return "postgresql+psycopg2://" + cleaned[len(prefix):]

    return cleaned


class Settings(BaseSettings):
    """Application settings loaded from environment variables or a .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    APP_NAME: str = "SlotSync"
    APP_ENV: str = "development"
    DEBUG: bool = False
    LOG_LEVEL: str = "INFO"
    API_V1_PREFIX: str = "/api/v1"

    # Required when connecting to PostgreSQL; left optional so the app can start without a DB.
    DATABASE_URL: str | None = None

    # Security settings (no hardcoded secrets; configure via environment).
    SECRET_KEY: str | None = None
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # Timezone used consistently for fixed slot validation.
    SLOT_TIMEZONE: str = "Asia/Kolkata"

    # Directory for uploaded student profile photos.
    UPLOAD_DIR: str = "uploads"

    # Comma-separated list of allowed origins for CORS.
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173"

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _normalize_db_url(cls, value: str | None) -> str | None:
        return normalize_database_url(value)

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()


settings = get_settings()
