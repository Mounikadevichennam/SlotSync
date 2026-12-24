import pytest

from app.core.config import normalize_database_url


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        (
            "postgresql://user:pass@host:5432/slotsync",
            "postgresql+psycopg2://user:pass@host:5432/slotsync",
        ),
        (
            "postgres://user:pass@host:5432/slotsync",
            "postgresql+psycopg2://user:pass@host:5432/slotsync",
        ),
        (
            "postgresql+psycopg://user:pass@host:5432/slotsync",
            "postgresql+psycopg2://user:pass@host:5432/slotsync",
        ),
        (
            "postgresql+psycopg2://user:pass@host:5432/slotsync",
            "postgresql+psycopg2://user:pass@host:5432/slotsync",
        ),
        ("  postgresql://user:p%40ss@host/db  ", "postgresql+psycopg2://user:p%40ss@host/db"),
        ("sqlite:///./test.db", "sqlite:///./test.db"),
        ("", None),
        ("   ", None),
        (None, None),
    ],
)
def test_normalize_database_url(raw: str | None, expected: str | None) -> None:
    """PostgreSQL URLs must normalize to the installed psycopg2 driver."""
    assert normalize_database_url(raw) == expected
