from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import UserRole
from tests.conftest import auth_headers, create_user


def _register_student_payload(
    *,
    full_name: str = "Alice Sharma",
    roll_number: str = "26CS001",
    email: str = "alice@example.com",
    time_slot: str = "slot_1",
    photo_url: str | None = "https://example.com/alice.png",
    password: str = "StrongPassword1",
) -> dict:
    return {
        "full_name": full_name,
        "roll_number": roll_number,
        "email": email,
        "time_slot": time_slot,
        "photo_url": photo_url,
        "password": password,
    }


def test_student_public_registration_creates_user_student_and_qr_pass(
    client: TestClient,
) -> None:
    res = client.post(
        "/api/v1/auth/register",
        json=_register_student_payload(
            roll_number="  26cs001  ",
            email="Alice@Example.com",
            time_slot="slot_1",
        ),
    )
    assert res.status_code == 201
    data = res.json()

    assert data["token_type"] == "bearer"
    assert data["access_token"]
    assert data["user"]["username"] == "26cs001"
    assert data["user"]["role"] == "student"
    assert "hashed_password" not in data["user"]

    assert data["student"]["roll_number"] == "26CS001"
    assert data["student"]["email"] == "alice@example.com"
    assert data["student"]["time_slot"] == "slot_1"
    assert data["student"]["assigned_slot"]["start_time"] == "12:00"
    assert data["student"]["assigned_slot"]["end_time"] == "12:30"

    assert data["qr_pass"]["student_id"] == data["student"]["id"]
    assert data["qr_pass"]["is_active"] is True
    assert data["qr_pass"]["token"]

    # Student login using roll number and password (case-insensitive).
    login_res = client.post(
        "/api/v1/auth/student/login",
        json={"roll_number": "26cs001", "password": "StrongPassword1"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    assert login_res.json()["student"]["roll_number"] == "26CS001"

    me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["role"] == "student"

    # Students must use /student/login, not the staff /login endpoint.
    staff_login_attempt = client.post(
        "/api/v1/auth/login",
        json={"username": "26cs001", "password": "StrongPassword1"},
    )
    assert staff_login_attempt.status_code == 403


def test_public_registration_forbids_role_field(client: TestClient) -> None:
    payload = _register_student_payload(roll_number="26BAD01", email="bad@example.com")
    payload["role"] = "admin"
    assert client.post("/api/v1/auth/register", json=payload).status_code == 422

    payload["role"] = "scanner"
    assert client.post("/api/v1/auth/register", json=payload).status_code == 422


def test_register_duplicate_roll_returns_exact_409_message(client: TestClient) -> None:
    assert (
        client.post(
            "/api/v1/auth/register",
            json=_register_student_payload(roll_number="25B21A45C2", email="dup1@example.com"),
        ).status_code
        == 201
    )
    # Duplicate roll number (case-insensitive + trimmed)
    dup_roll = client.post(
        "/api/v1/auth/register",
        json=_register_student_payload(roll_number="  25b21a45c2  ", email="dup2@example.com"),
    )
    assert dup_roll.status_code == 409
    assert dup_roll.json()["detail"] == "This roll number is already registered."

    # Duplicate email
    assert (
        client.post(
            "/api/v1/auth/register",
            json=_register_student_payload(roll_number="26DUP02", email="DUP1@example.com"),
        ).status_code
        == 409
    )


def test_student_login_invalid_credentials_and_inactive(
    client: TestClient, db_session: Session
) -> None:
    client.post(
        "/api/v1/auth/register",
        json=_register_student_payload(roll_number="26CS010", email="s10@example.com"),
    )

    assert (
        client.post(
            "/api/v1/auth/student/login",
            json={"roll_number": "26CS010", "password": "WrongPassword"},
        ).status_code
        == 401
    )

    admin = create_user(db_session, username="adm_auth", role=UserRole.ADMIN)
    student_id = client.get(
        "/api/v1/students",
        params={"search": "26CS010"},
        headers=auth_headers(admin),
    ).json()[0]["id"]
    client.patch(
        f"/api/v1/students/{student_id}/status",
        headers=auth_headers(admin),
        json={"is_active": False},
    )

    assert (
        client.post(
            "/api/v1/auth/student/login",
            json={"roll_number": "26CS010", "password": "StrongPassword1"},
        ).status_code
        == 403
    )


def test_rbac_blocks_students_from_admin_and_scanner_routes(
    client: TestClient, db_session: Session
) -> None:
    reg = client.post(
        "/api/v1/auth/register",
        json=_register_student_payload(roll_number="26CS020", email="s20@example.com"),
    ).json()
    student_headers = {"Authorization": f"Bearer {reg['access_token']}"}
    scanner = create_user(db_session, username="scan_rbac", role=UserRole.SCANNER)

    assert client.get("/api/v1/admin/stats", headers=student_headers).status_code == 403
    assert client.get("/api/v1/admin/users", headers=student_headers).status_code == 403
    assert (
        client.post(
            "/api/v1/admin/scanners",
            headers=student_headers,
            json={"username": "hack_scan", "password": "StrongPassword1"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/entries/scan",
            headers=student_headers,
            json={"qr_token": reg["qr_pass"]["token"]},
        ).status_code
        == 403
    )
    assert client.get("/api/v1/entries/logs", headers=student_headers).status_code == 403

    assert client.get("/api/v1/admin/stats", headers=auth_headers(scanner)).status_code == 403
    assert (
        client.post(
            "/api/v1/admin/scanners",
            headers=auth_headers(scanner),
            json={"username": "hack_scan2", "password": "StrongPassword1"},
        ).status_code
        == 403
    )


def test_me_requires_valid_bearer_token(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401
    assert (
        client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code
        == 401
    )


def test_student_registration_without_email_allows_multiple_students(
    client: TestClient,
) -> None:
    res1 = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "No Email One",
            "roll_number": "26NOEMAIL1",
            "time_slot": "slot_1",
            "password": "StrongPassword1",
        },
    )
    assert res1.status_code == 201
    assert res1.json()["student"]["email"] is None

    res2 = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "No Email Two",
            "roll_number": "26NOEMAIL2",
            "email": "   ",
            "time_slot": "slot_2",
            "password": "StrongPassword1",
        },
    )
    assert res2.status_code == 201
    assert res2.json()["student"]["email"] is None

    login_res = client.post(
        "/api/v1/auth/student/login",
        json={"roll_number": "26NOEMAIL1", "password": "StrongPassword1"},
    )
    assert login_res.status_code == 200
    assert login_res.json()["student"]["roll_number"] == "26NOEMAIL1"
    assert login_res.json()["student"]["email"] is None
