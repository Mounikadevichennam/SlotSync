from datetime import datetime, timezone

from fastapi.testclient import TestClient

from app.models.student import AcademicYear
from app.utils.slots import (
    get_current_active_slot,
    get_ist_day_bounds_utc,
    is_within_slot,
)


def _utc(hour: int, minute: int, second: int = 0) -> datetime:
    # IST = UTC + 05:30
    return datetime(2026, 12, 23, hour, minute, second, tzinfo=timezone.utc)


def test_slots_endpoint_returns_fixed_schedule(client: TestClient) -> None:
    res = client.get("/api/v1/slots")
    assert res.status_code == 200
    data = res.json()
    assert data["timezone"] == "Asia/Kolkata"
    assert len(data["slots"]) == 2
    by_year = {slot["academic_year"]: slot for slot in data["slots"]}
    assert by_year["first_year"]["start_time"] == "12:00"
    assert by_year["first_year"]["end_time"] == "12:45"
    assert by_year["second_year"]["start_time"] == "12:45"
    assert by_year["second_year"]["end_time"] == "13:30"


def test_first_year_slot_boundaries_ist() -> None:
    # 11:59:59 IST == 06:29:59 UTC (before slot)
    assert is_within_slot(AcademicYear.FIRST_YEAR, _utc(6, 29, 59)) is False
    # 12:00:00 IST == 06:30:00 UTC (inclusive start)
    assert is_within_slot(AcademicYear.FIRST_YEAR, _utc(6, 30, 0)) is True
    # 12:44:59 IST == 07:14:59 UTC (still inside)
    assert is_within_slot(AcademicYear.FIRST_YEAR, _utc(7, 14, 59)) is True
    # 12:45:00 IST == 07:15:00 UTC (exclusive end)
    assert is_within_slot(AcademicYear.FIRST_YEAR, _utc(7, 15, 0)) is False


def test_second_year_slot_boundaries_ist() -> None:
    # 12:44:59 IST == 07:14:59 UTC (before slot)
    assert is_within_slot(AcademicYear.SECOND_YEAR, _utc(7, 14, 59)) is False
    # 12:45:00 IST == 07:15:00 UTC (inclusive start)
    assert is_within_slot(AcademicYear.SECOND_YEAR, _utc(7, 15, 0)) is True
    # 13:29:59 IST == 07:59:59 UTC (still inside)
    assert is_within_slot(AcademicYear.SECOND_YEAR, _utc(7, 59, 59)) is True
    # 13:30:00 IST == 08:00:00 UTC (exclusive end)
    assert is_within_slot(AcademicYear.SECOND_YEAR, _utc(8, 0, 0)) is False


def test_current_active_slot_handoff_at_1245_ist() -> None:
    assert get_current_active_slot(_utc(6, 29, 59)) is None
    assert get_current_active_slot(_utc(6, 30, 0)).academic_year == AcademicYear.FIRST_YEAR  # type: ignore[union-attr]
    assert get_current_active_slot(_utc(7, 14, 59)).academic_year == AcademicYear.FIRST_YEAR  # type: ignore[union-attr]
    assert get_current_active_slot(_utc(7, 15, 0)).academic_year == AcademicYear.SECOND_YEAR  # type: ignore[union-attr]
    assert get_current_active_slot(_utc(8, 0, 0)) is None


def test_ist_day_bounds_utc_span_24_hours() -> None:
    start_utc, end_utc = get_ist_day_bounds_utc(_utc(7, 0, 0))
    # 2026-12-23 00:00 IST == 2026-12-22 18:30 UTC
    assert start_utc == datetime(2026, 12, 22, 18, 30, 0, tzinfo=timezone.utc)
    assert end_utc == datetime(2026, 12, 23, 18, 30, 0, tzinfo=timezone.utc)
