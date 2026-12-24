from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import ScanStatus, UserRole
from app.services import entry_service
from tests.conftest import auth_headers, create_user

IST = ZoneInfo("Asia/Kolkata")


def _ist_as_utc(day: int, hour_ist: int, minute_ist: int) -> datetime:
    """Build a timezone-aware UTC datetime corresponding to the given IST wall clock time."""
    return datetime(2026, 12, day, hour_ist, minute_ist, tzinfo=IST).astimezone(timezone.utc)


def test_qr_validation_slot_enforcement_and_duplicate_prevention(
    client: TestClient, db_session: Session
) -> None:
    admin = create_user(db_session, username="admin_qr", role=UserRole.ADMIN)
    scanner = create_user(db_session, username="gate_scanner", role=UserRole.SCANNER)

    # Register a slot_1 student (12:00 PM – 12:30 PM).
    s1_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Meera Nair",
            "roll_number": "26S1001",
            "email": "meera@example.com",
            "time_slot": "slot_1",
            "password": "StrongPassword1",
        },
    ).json()
    s1_token = s1_reg["qr_pass"]["token"]

    # Register a slot_2 student (12:30 PM – 1:00 PM).
    s2_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Rohan Kulkarni",
            "roll_number": "25S2001",
            "email": "rohan@example.com",
            "time_slot": "slot_2",
            "password": "StrongPassword1",
        },
    ).json()
    s2_token = s2_reg["qr_pass"]["token"]

    # Register a slot_3 student (1:00 PM – 1:30 PM).
    s3_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Diya Sharma",
            "roll_number": "25S3001",
            "email": "diya@example.com",
            "time_slot": "slot_3",
            "password": "StrongPassword1",
        },
    ).json()
    s3_token = s3_reg["qr_pass"]["token"]

    # Student can download QR pass PNG image.
    img_res = client.get(
        "/api/v1/qr-passes/me/image",
        headers={"Authorization": f"Bearer {s1_reg['access_token']}"},
    )
    assert img_res.status_code == 200
    assert img_res.headers["content-type"] == "image/png"
    assert img_res.content.startswith(b"\x89PNG\r\n\x1a\n")

    # 1. Invalid token -> rejected, student_id is None.
    log, stu, _ = entry_service.process_scan(
        db_session, "non-existent-token", scanner, now=_ist_as_utc(23, 12, 10)
    )
    assert log.scan_status == ScanStatus.REJECTED
    assert log.student_id is None
    assert stu is None

    # 2. slot_1 student scans at 12:10 PM IST -> SUCCESS.
    log, stu, msg = entry_service.process_scan(
        db_session, s1_token, scanner, now=_ist_as_utc(23, 12, 10)
    )
    assert log.scan_status == ScanStatus.SUCCESS
    assert log.rejection_reason is None
    assert stu is not None and stu.roll_number == "26S1001"
    assert "Meera Nair" in msg

    # 3. Duplicate scan by same slot_1 student at 12:20 PM IST same day -> REJECTED.
    dup_log, _, _ = entry_service.process_scan(
        db_session, s1_token, scanner, now=_ist_as_utc(23, 12, 20)
    )
    assert dup_log.scan_status == ScanStatus.REJECTED
    assert "duplicate" in (dup_log.rejection_reason or "").lower()

    # 4. slot_2 student tries at 12:29 PM IST -> REJECTED ("Wrong time slot").
    early_log, _, _ = entry_service.process_scan(
        db_session, s2_token, scanner, now=_ist_as_utc(23, 12, 29)
    )
    assert early_log.scan_status == ScanStatus.REJECTED
    assert "wrong time slot" in (early_log.rejection_reason or "").lower()
    assert "12:30 PM – 1:00 PM" in (early_log.rejection_reason or "")

    # 5. At exactly 12:30 PM IST: slot_2 becomes eligible -> SUCCESS.
    s2_ok_log, s2_stu, _ = entry_service.process_scan(
        db_session, s2_token, scanner, now=_ist_as_utc(23, 12, 30)
    )
    assert s2_ok_log.scan_status == ScanStatus.SUCCESS
    assert s2_stu is not None and s2_stu.roll_number == "25S2001"

    # 6. At exactly 1:00 PM IST: slot_3 becomes eligible -> SUCCESS.
    s3_ok_log, s3_stu, _ = entry_service.process_scan(
        db_session, s3_token, scanner, now=_ist_as_utc(23, 13, 0)
    )
    assert s3_ok_log.scan_status == ScanStatus.SUCCESS
    assert s3_stu is not None and s3_stu.roll_number == "25S3001"

    # 7. Next day at 12:10 PM IST: slot_1 student is eligible again -> SUCCESS.
    next_day_log, _, _ = entry_service.process_scan(
        db_session, s1_token, scanner, now=_ist_as_utc(24, 12, 10)
    )
    assert next_day_log.scan_status == ScanStatus.SUCCESS

    # 8. Admin rotates pass -> old token rejected.
    new_pass = client.post(
        f"/api/v1/qr-passes/generate/{s1_reg['student']['id']}",
        headers=auth_headers(admin),
    ).json()
    assert new_pass["token"] != s1_token

    rotated_log, _, _ = entry_service.process_scan(
        db_session, s1_token, scanner, now=_ist_as_utc(25, 12, 10)
    )
    assert rotated_log.scan_status == ScanStatus.REJECTED
    assert "revoked" in (rotated_log.rejection_reason or "").lower()

    # 9. Filter scan history via API using time_slot.
    logs_res = client.get(
        "/api/v1/entries/logs",
        params={"scan_status": "success", "time_slot": "slot_1"},
        headers=auth_headers(scanner),
    )
    assert logs_res.status_code == 200
    assert len(logs_res.json()) == 2
    assert logs_res.json()[0]["roll_number"] == "26S1001"

    date_filtered = client.get(
        "/api/v1/entries/logs",
        params={"date_from": "2026-12-24", "date_to": "2026-12-24"},
        headers=auth_headers(admin),
    )
    assert date_filtered.status_code == 200
    assert len(date_filtered.json()) == 1


def test_scan_rejects_inactive_student_and_revoked_pass(
    client: TestClient, db_session: Session
) -> None:
    admin = create_user(db_session, username="admin_inact", role=UserRole.ADMIN)
    scanner = create_user(db_session, username="scanner_inact", role=UserRole.SCANNER)

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Inactive Student",
            "roll_number": "26INACT99",
            "email": "inactive@example.com",
            "time_slot": "slot_1",
            "password": "StrongPassword1",
        },
    ).json()
    student_id = reg["student"]["id"]
    pass_id = reg["qr_pass"]["id"]
    token = reg["qr_pass"]["token"]

    client.patch(
        f"/api/v1/students/{student_id}/status",
        headers=auth_headers(admin),
        json={"is_active": False},
    )
    inact_log, _, _ = entry_service.process_scan(
        db_session, token, scanner, now=_ist_as_utc(23, 12, 10)
    )
    assert inact_log.scan_status == ScanStatus.REJECTED
    assert "inactive" in (inact_log.rejection_reason or "").lower()

    client.patch(
        f"/api/v1/students/{student_id}/status",
        headers=auth_headers(admin),
        json={"is_active": True},
    )
    client.post(f"/api/v1/qr-passes/{pass_id}/revoke", headers=auth_headers(admin))
    rev_log, _, _ = entry_service.process_scan(
        db_session, token, scanner, now=_ist_as_utc(23, 12, 15)
    )
    assert rev_log.scan_status == ScanStatus.REJECTED
    assert "revoked" in (rev_log.rejection_reason or "").lower()


def test_http_scan_endpoint_logs_and_returns_student_details(
    client: TestClient, db_session: Session, monkeypatch
) -> None:
    scanner = create_user(db_session, username="http_scanner", role=UserRole.SCANNER)
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Priya Menon",
            "roll_number": "26HTTP555",
            "email": "priya@example.com",
            "time_slot": "slot_1",
            "password": "StrongPassword1",
        },
    ).json()
    token = reg["qr_pass"]["token"]

    # Freeze backend server time inside slot_1 (12:15 PM IST).
    fixed_now = _ist_as_utc(23, 12, 15)

    class _FrozenDateTime(datetime):
        @classmethod
        def now(cls, tz=None):
            return fixed_now if tz is None else fixed_now.astimezone(tz)

    monkeypatch.setattr(entry_service, "datetime", _FrozenDateTime)

    ok_res = client.post(
        "/api/v1/entries/scan",
        headers=auth_headers(scanner),
        json={"qr_token": token},
    )
    assert ok_res.status_code == 200
    body = ok_res.json()
    assert body["status"] == "success"
    assert body["student_name"] == "Priya Menon"
    assert body["roll_number"] == "26HTTP555"
    assert body["time_slot"] == "slot_1"
    assert body["log"]["scanner_id"] == scanner.id

    dup_res = client.post(
        "/api/v1/entries/scan",
        headers=auth_headers(scanner),
        json={"qr_token": token},
    )
    assert dup_res.status_code == 200
    assert dup_res.json()["status"] == "rejected"
    assert "duplicate" in dup_res.json()["log"]["rejection_reason"].lower()

    bad_res = client.post(
        "/api/v1/entries/scan",
        headers=auth_headers(scanner),
        json={"qr_token": "totally-invalid"},
    )
    assert bad_res.status_code == 200
    assert bad_res.json()["status"] == "rejected"
    assert bad_res.json()["log"]["student_id"] is None
