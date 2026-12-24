from collections.abc import Generator

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import normalize_database_url, settings

_engine: Engine | None = None
_session_local: sessionmaker[Session] | None = None


def get_engine() -> Engine:
    """Create and cache the SQLAlchemy engine lazily when first needed."""
    global _engine
    if _engine is None:
        database_url = normalize_database_url(settings.DATABASE_URL)
        if not database_url:
            raise RuntimeError(
                "DATABASE_URL is not configured. Set it in your environment or backend/.env."
            )
        _engine = create_engine(
            database_url,
            pool_pre_ping=True,
        )
    return _engine


def get_session_local() -> sessionmaker[Session]:
    """Create and cache the SQLAlchemy session factory lazily."""
    global _session_local
    if _session_local is None:
        _session_local = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=get_engine(),
        )
    return _session_local


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a database session and closes it afterwards."""
    session_local = get_session_local()
    db = session_local()
    try:
        yield db
    finally:
        db.close()
