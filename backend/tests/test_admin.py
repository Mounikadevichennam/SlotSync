from datetime import datetime, timezone

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import UserRole
from app.services import entry_service
from tests.conftest import auth_headers, create_user


def test_admin_creates_scanner_and_views_stats_and_history(
    client: TestClient, db_session: Session
) -> None:
    admin = create_user(db_session, username="root_admin", role=UserRole.ADMIN)

    scan_acc_res = client.post(
        "/api/v1/admin/scanners",
        headers=auth_headers(admin),
        json={"username": "gate_1", "password": "ScannerPassword1"},
    )
    assert scan_acc_res.status_code == 201
    assert scan_acc_res.json()["role"] == "scanner"

    login_res = client.post(
        "/api/v1/auth/login",
        json={"username": "gate_1", "password": "ScannerPassword1"},
    )
    assert login_res.status_code == 200
    assert login_res.json()["user"]["role"] == "scanner"

    stu_res = client.post(
        "/api/v1/admin/students",
        headers=auth_headers(admin),
        json={
            "full_name": "Kiran Patel",
            "roll_number": "26B21A4301",
            "email": "kiran@example.com",
            "time_slot": "slot_1",
            "password": "StrongPassword1",
        },
    )
    assert stu_res.status_code == 201
    qr_token = stu_res.json()["qr_pass"]["token"]

    scanner_obj = create_user(db_session, username="gate_2", role=UserRole.SCANNER)
    # One successful scan (12:15 PM IST) and one rejected invalid scan.
    entry_service.process_scan(
        db_session,
        qr_token,
        scanner_obj,
        now=datetime(2026, 12, 23, 6, 45, 0, tzinfo=timezone.utc),
    )
    entry_service.process_scan(
        db_session,
        "bad-token",
        scanner_obj,
        now=datetime(2026, 12, 23, 6, 50, 0, tzinfo=timezone.utc),
    )

    stats_res = client.get("/api/v1/admin/stats", headers=auth_headers(admin))
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["total_students"] == 1
    assert stats["active_students"] == 1
    assert stats["slot_1_students"] == 1
    assert stats["slot_2_students"] == 0
    assert stats["slot_3_students"] == 0
    assert stats["total_scanners"] == 2
    assert stats["total_scans"] == 2
    assert stats["successful_scans"] == 1
    assert stats["rejected_scans"] == 1
    assert stats["timezone"] == "Asia/Kolkata"

    hist_res = client.get(
        "/api/v1/admin/entries",
        params={"scan_status": "rejected"},
        headers=auth_headers(admin),
    )
    assert hist_res.status_code == 200
    assert len(hist_res.json()) == 1
    assert hist_res.json()[0]["qr_token"] == "bad-token"
