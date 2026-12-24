from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import UserRole
from tests.conftest import auth_headers, create_user


def _reg_payload(roll_number: str, academic_year: str, email: str) -> dict:
    return {
        "full_name": "Prefix Test Student",
        "roll_number": roll_number,
        "email": email,
        "academic_year": academic_year,
        "password": "StrongPassword1",
    }


def test_public_registration_accepts_valid_first_and_second_year_prefixes(
    client: TestClient,
) -> None:
    fy_res = client.post(
        "/api/v1/auth/register",
        json=_reg_payload("  26b21a45c1  ", "first_year", "fy26@example.com"),
    )
    assert fy_res.status_code == 201
    assert fy_res.json()["student"]["roll_number"] == "26B21A45C1"
    assert fy_res.json()["user"]["username"] == "26b21a45c1"

    sy_res = client.post(
        "/api/v1/auth/register",
        json=_reg_payload("  25b21a45c2  ", "second_year", "sy25@example.com"),
    )
    assert sy_res.status_code == 201
    assert sy_res.json()["student"]["roll_number"] == "25B21A45C2"
    assert sy_res.json()["user"]["username"] == "25b21a45c2"


def test_public_registration_rejects_mismatched_roll_number_prefixes(
    client: TestClient,
) -> None:
    # First Year with 25-prefixed roll number -> 422
    fy_bad = client.post(
        "/api/v1/auth/register",
        json=_reg_payload("25B21A45C2", "first_year", "bad_fy@example.com"),
    )
    assert fy_bad.status_code == 422
    assert "26" in fy_bad.text
    assert "First Year" in fy_bad.text

    # Second Year with 26-prefixed roll number -> 422
    sy_bad = client.post(
        "/api/v1/auth/register",
        json=_reg_payload("26B21A45C1", "second_year", "bad_sy@example.com"),
    )
    assert sy_bad.status_code == 422
    assert "25" in sy_bad.text
    assert "Second Year" in sy_bad.text


def test_admin_student_create_rejects_mismatched_prefixes(
    client: TestClient, db_session: Session
) -> None:
    admin = create_user(db_session, username="adm_prefix_c", role=UserRole.ADMIN)
    stu_user = create_user(db_session, username="25tmp01", role=UserRole.STUDENT)

    # POST /api/v1/students with mismatched prefix -> 422
    bad_create = client.post(
        "/api/v1/students",
        headers=auth_headers(admin),
        json={
            "user_id": stu_user.id,
            "full_name": "Bad Create",
            "roll_number": "25B21A4500",
            "email": "badcreate@example.com",
            "academic_year": "first_year",
        },
    )
    assert bad_create.status_code == 422
    assert "26" in bad_create.text

    # POST /api/v1/admin/students with mismatched prefix -> 422
    bad_admin_create = client.post(
        "/api/v1/admin/students",
        headers=auth_headers(admin),
        json=_reg_payload("26B21A4501", "second_year", "badadmincreate@example.com"),
    )
    assert bad_admin_create.status_code == 422
    assert "25" in bad_admin_create.text


def test_admin_student_update_validates_combined_roll_and_year(
    client: TestClient, db_session: Session
) -> None:
    admin = create_user(db_session, username="adm_prefix_u", role=UserRole.ADMIN)

    created = client.post(
        "/api/v1/admin/students",
        headers=auth_headers(admin),
        json=_reg_payload("26B21A4510", "first_year", "upd@example.com"),
    )
    assert created.status_code == 201
    student_id = created.json()["student"]["id"]

    # Update ONLY roll_number to 25... while academic_year stays first_year -> 422
    bad_roll_only = client.patch(
        f"/api/v1/students/{student_id}",
        headers=auth_headers(admin),
        json={"roll_number": "25B21A4510"},
    )
    assert bad_roll_only.status_code == 422
    assert "26" in bad_roll_only.text

    # Update ONLY academic_year to second_year while roll_number stays 26... -> 422
    bad_year_only = client.patch(
        f"/api/v1/students/{student_id}",
        headers=auth_headers(admin),
        json={"academic_year": "second_year"},
    )
    assert bad_year_only.status_code == 422
    assert "25" in bad_year_only.text

    # Update BOTH together to valid mismatched pair -> 422
    bad_both = client.patch(
        f"/api/v1/students/{student_id}",
        headers=auth_headers(admin),
        json={"roll_number": "26B21A4599", "academic_year": "second_year"},
    )
    assert bad_both.status_code == 422
    assert "25" in bad_both.text

    # Update ONLY full_name succeeds cleanly
    ok_name = client.patch(
        f"/api/v1/students/{student_id}",
        headers=auth_headers(admin),
        json={"full_name": "Updated Student Name"},
    )
    assert ok_name.status_code == 200
    assert ok_name.json()["full_name"] == "Updated Student Name"

    # Update BOTH together to a valid matching pair -> 200 & syncs login username
    ok_both = client.patch(
        f"/api/v1/students/{student_id}",
        headers=auth_headers(admin),
        json={"roll_number": "  25b21a4510  ", "academic_year": "second_year"},
    )
    assert ok_both.status_code == 200
    assert ok_both.json()["roll_number"] == "25B21A4510"
    assert ok_both.json()["academic_year"] == "second_year"
    assert (
        client.post(
            "/api/v1/auth/student/login",
            json={"roll_number": "25B21A4510", "password": "StrongPassword1"},
        ).status_code
        == 200
    )
