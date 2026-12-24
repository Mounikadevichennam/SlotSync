from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import UserRole
from tests.conftest import auth_headers, create_user


def test_student_self_update_allows_permitted_and_blocks_protected_fields(
    client: TestClient,
) -> None:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Ananya Rao",
            "roll_number": "CS26-101",
            "email": "ananya@example.com",
            "academic_year": "first_year",
            "password": "StrongPassword1",
        },
    ).json()
    headers = {"Authorization": f"Bearer {reg['access_token']}"}

    # Permitted fields update cleanly.
    ok_res = client.patch(
        "/api/v1/students/me",
        headers=headers,
        json={"full_name": "Ananya K. Rao", "photo_url": "https://example.com/new.png"},
    )
    assert ok_res.status_code == 200
    assert ok_res.json()["full_name"] == "Ananya K. Rao"
    assert ok_res.json()["photo_url"] == "https://example.com/new.png"

    # Protected fields are strictly forbidden.
    for forbidden in (
        {"roll_number": "CS26-999"},
        {"academic_year": "second_year"},
        {"assigned_slot": {"start_time": "12:45"}},
    ):
        assert client.patch("/api/v1/students/me", headers=headers, json=forbidden).status_code == 422


def test_admin_student_crud_syncs_roll_number_and_status(
    client: TestClient, db_session: Session
) -> None:
    admin = create_user(db_session, username="admin1", role=UserRole.ADMIN)
    student_user = create_user(db_session, username="cs26-001", role=UserRole.STUDENT)

    create_res = client.post(
        "/api/v1/students",
        headers=auth_headers(admin),
        json={
            "user_id": student_user.id,
            "full_name": "Vikram Mehta",
            "roll_number": "CS26-001",
            "email": "Vikram@Example.com",
            "academic_year": "first_year",
        },
    )
    assert create_res.status_code == 201
    student = create_res.json()
    assert student["assigned_slot"]["display_window"] == "12:00 PM - 12:45 PM IST"

    # Admin updates academic_year and roll_number -> slot auto-updates & login username syncs.
    patch_res = client.patch(
        f"/api/v1/students/{student['id']}",
        headers=auth_headers(admin),
        json={"academic_year": "second_year", "roll_number": "CS26-200"},
    )
    assert patch_res.status_code == 200
    updated = patch_res.json()
    assert updated["assigned_slot"]["display_window"] == "12:45 PM - 1:30 PM IST"

    login_res = client.post(
        "/api/v1/auth/student/login",
        json={"roll_number": "CS26-200", "password": "StrongPass123"},
    )
    assert login_res.status_code == 200

    # Admin deactivates student account and filters by is_active.
    deact_res = client.patch(
        f"/api/v1/students/{student['id']}/status",
        headers=auth_headers(admin),
        json={"is_active": False},
    )
    assert deact_res.status_code == 200
    assert deact_res.json()["is_active"] is False

    inactive_list = client.get(
        "/api/v1/students",
        params={"is_active": False},
        headers=auth_headers(admin),
    )
    assert inactive_list.status_code == 200
    assert len(inactive_list.json()) == 1

    # Admin deletes student.
    assert client.delete(f"/api/v1/students/{student['id']}", headers=auth_headers(admin)).status_code == 204
    assert client.get(f"/api/v1/students/{student['id']}", headers=auth_headers(admin)).status_code == 404


def test_create_student_rejects_non_student_user_role(
    client: TestClient, db_session: Session
) -> None:
    admin = create_user(db_session, username="admin2", role=UserRole.ADMIN)
    scanner = create_user(db_session, username="scanner2", role=UserRole.SCANNER)

    res = client.post(
        "/api/v1/students",
        headers=auth_headers(admin),
        json={
            "user_id": scanner.id,
            "full_name": "Not A Student",
            "roll_number": "XX-999",
            "email": "scanner@example.com",
            "academic_year": "first_year",
        },
    )
    assert res.status_code == 400


def test_photo_url_and_upload_magic_byte_validation(client: TestClient) -> None:
    bad_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "XSS Check",
            "roll_number": "SEC-001",
            "email": "sec1@example.com",
            "academic_year": "first_year",
            "photo_url": "javascript:alert(1)",
            "password": "StrongPassword1",
        },
    )
    assert bad_reg.status_code == 422

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Upload Check",
            "roll_number": "SEC-002",
            "email": "sec2@example.com",
            "academic_year": "first_year",
            "password": "StrongPassword1",
        },
    ).json()
    headers = {"Authorization": f"Bearer {reg['access_token']}"}

    # Spoofed MIME type (HTML content claiming to be image/png) must be rejected.
    spoofed = client.post(
        "/api/v1/students/me/photo",
        headers=headers,
        files={"photo": ("fake.png", b"<html><script>alert(1)</script></html>", "image/png")},
    )
    assert spoofed.status_code == 400
    assert "does not match" in spoofed.json()["detail"].lower()
