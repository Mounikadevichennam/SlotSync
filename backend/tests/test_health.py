from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app


def test_health_check_without_db_or_secret(monkeypatch) -> None:
    """Health check must succeed even without DATABASE_URL or SECRET_KEY configured."""
    monkeypatch.setattr(settings, "DATABASE_URL", None)
    monkeypatch.setattr(settings, "SECRET_KEY", None)

    with TestClient(app) as test_client:
        response = test_client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "healthy", "project": "SlotSync"}


def test_all_expected_routers_are_registered() -> None:
    """Verify all SlotSync API routers are mounted on the FastAPI application."""
    paths = set(app.openapi()["paths"].keys())
    expected_paths = {
        "/health",
        "/api/v1/auth/register",
        "/api/v1/auth/student/login",
        "/api/v1/auth/login",
        "/api/v1/auth/me",
        "/api/v1/slots",
        "/api/v1/students/me",
        "/api/v1/students/me/photo",
        "/api/v1/students",
        "/api/v1/students/{student_id}",
        "/api/v1/students/{student_id}/status",
        "/api/v1/qr-passes/me",
        "/api/v1/qr-passes/me/image",
        "/api/v1/qr-passes/generate/{student_id}",
        "/api/v1/qr-passes/{student_id}",
        "/api/v1/qr-passes/{student_id}/image",
        "/api/v1/qr-passes/{pass_id}/revoke",
        "/api/v1/entries/scan",
        "/api/v1/entries/logs/me",
        "/api/v1/entries/logs",
        "/api/v1/admin/scanners",
        "/api/v1/admin/admins",
        "/api/v1/admin/students",
        "/api/v1/admin/users",
        "/api/v1/admin/users/{user_id}/status",
        "/api/v1/admin/stats",
        "/api/v1/admin/entries",
    }
    missing = expected_paths - paths
    assert not missing, f"Missing registered routes: {sorted(missing)}"


def test_security_headers_present_on_responses() -> None:
    """Verify baseline security headers are attached to API responses."""
    with TestClient(app) as test_client:
        response = test_client.get("/health")

    assert response.status_code == 200
    assert response.headers.get("x-content-type-options") == "nosniff"
    assert response.headers.get("x-frame-options") == "DENY"
    assert response.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert "camera=(self)" in (response.headers.get("permissions-policy") or "")
