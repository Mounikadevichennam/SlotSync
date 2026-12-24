from collections.abc import Generator

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.database.session import get_db
from app.main import app
from app.models import Base, User, UserRole


@event.listens_for(Engine, "connect")
def _set_sqlite_pragma(dbapi_connection: object, _connection_record: object) -> None:
    """Enable foreign key enforcement on SQLite test connections."""
    if hasattr(dbapi_connection, "execute"):
        try:
            dbapi_connection.execute("PRAGMA foreign_keys=ON")  # type: ignore[attr-defined]
        except Exception:
            pass


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    """Create a fresh in-memory SQLite database session for each test."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session: Session, monkeypatch: pytest.MonkeyPatch) -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient wired to the isolated test DB and a test SECRET_KEY."""
    monkeypatch.setattr(settings, "SECRET_KEY", "test-secret-key-for-pytest-only")

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()


def create_user(
    db: Session,
    *,
    username: str,
    password: str = "StrongPass123",
    role: UserRole = UserRole.STUDENT,
    is_active: bool = True,
) -> User:
    """Helper to insert a User directly into the test database."""
    user = User(
        username=username.strip().lower(),
        hashed_password=hash_password(password),
        role=role,
        is_active=is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def auth_headers(user: User) -> dict[str, str]:
    """Build Authorization Bearer headers for a test User."""
    token = create_access_token(
        subject=str(user.id),
        extra_claims={"role": user.role.value},
    )
    return {"Authorization": f"Bearer {token}"}
