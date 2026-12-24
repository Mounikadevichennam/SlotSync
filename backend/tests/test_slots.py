from datetime import datetime, timezone

from fastapi.testclient import TestClient

from app.models.student import TimeSlot
from app.utils.slots import (
    get_current_active_slot,
    get_ist_day_bounds_utc,
    is_within_slot,
)


def _utc(hour: int, minute: int, second: int = 0) -> datetime:
    # IST = UTC + 05:30
    return datetime(2026, 12, 23, hour, minute, second, tzinfo=timezone.utc)


def test_slots_endpoint_returns_three_fixed_slots(client: TestClient) -> None:
    res = client.get("/api/v1/slots")
    assert res.status_code == 200
    data = res.json()
    assert data["timezone"] == "Asia/Kolkata"
    assert len(data["slots"]) == 3
    by_slot = {slot["time_slot"]: slot for slot in data["slots"]}
    assert by_slot["slot_1"]["start_time"] == "12:00"
    assert by_slot["slot_1"]["end_time"] == "12:30"
    assert by_slot["slot_2"]["start_time"] == "12:30"
    assert by_slot["slot_2"]["end_time"] == "13:00"
    assert by_slot["slot_3"]["start_time"] == "13:00"
    assert by_slot["slot_3"]["end_time"] == "13:30"


def test_slot_1_boundaries_ist() -> None:
    # 11:59:59 IST == 06:29:59 UTC (before)
    assert is_within_slot(TimeSlot.SLOT_1, _utc(6, 29, 59)) is False
    # 12:00:00 IST == 06:30:00 UTC (inclusive start)
    assert is_within_slot(TimeSlot.SLOT_1, _utc(6, 30, 0)) is True
    # 12:29:59 IST == 06:59:59 UTC (inside)
    assert is_within_slot(TimeSlot.SLOT_1, _utc(6, 59, 59)) is True
    # 12:30:00 IST == 07:00:00 UTC (exclusive end)
    assert is_within_slot(TimeSlot.SLOT_1, _utc(7, 0, 0)) is False


def test_slot_2_boundaries_ist() -> None:
    # 12:29:59 IST == 06:59:59 UTC (before)
    assert is_within_slot(TimeSlot.SLOT_2, _utc(6, 59, 59)) is False
    # 12:30:00 IST == 07:00:00 UTC (inclusive start)
    assert is_within_slot(TimeSlot.SLOT_2, _utc(7, 0, 0)) is True
    # 12:59:59 IST == 07:29:59 UTC (inside)
    assert is_within_slot(TimeSlot.SLOT_2, _utc(7, 29, 59)) is True
    # 13:00:00 IST == 07:30:00 UTC (exclusive end)
    assert is_within_slot(TimeSlot.SLOT_2, _utc(7, 30, 0)) is False


def test_slot_3_boundaries_ist() -> None:
    # 12:59:59 IST == 07:29:59 UTC (before)
    assert is_within_slot(TimeSlot.SLOT_3, _utc(7, 29, 59)) is False
    # 13:00:00 IST == 07:30:00 UTC (inclusive start)
    assert is_within_slot(TimeSlot.SLOT_3, _utc(7, 30, 0)) is True
    # 13:29:59 IST == 07:59:59 UTC (inside)
    assert is_within_slot(TimeSlot.SLOT_3, _utc(7, 59, 59)) is True
    # 13:30:00 IST == 08:00:00 UTC (exclusive end)
    assert is_within_slot(TimeSlot.SLOT_3, _utc(8, 0, 0)) is False


def test_current_active_slot_handoffs_ist() -> None:
    assert get_current_active_slot(_utc(6, 29, 59)) is None
    assert get_current_active_slot(_utc(6, 30, 0)).time_slot == TimeSlot.SLOT_1  # type: ignore[union-attr]
    assert get_current_active_slot(_utc(6, 59, 59)).time_slot == TimeSlot.SLOT_1  # type: ignore[union-attr]
    assert get_current_active_slot(_utc(7, 0, 0)).time_slot == TimeSlot.SLOT_2  # type: ignore[union-attr]
    assert get_current_active_slot(_utc(7, 29, 59)).time_slot == TimeSlot.SLOT_2  # type: ignore[union-attr]
    assert get_current_active_slot(_utc(7, 30, 0)).time_slot == TimeSlot.SLOT_3  # type: ignore[union-attr]
    assert get_current_active_slot(_utc(7, 59, 59)).time_slot == TimeSlot.SLOT_3  # type: ignore[union-attr]
    assert get_current_active_slot(_utc(8, 0, 0)) is None


def test_ist_day_bounds_utc_span_24_hours() -> None:
    start_utc, end_utc = get_ist_day_bounds_utc(_utc(7, 0, 0))
    # 2026-12-23 00:00 IST == 2026-12-22 18:30 UTC
    assert start_utc == datetime(2026, 12, 22, 18, 30, 0, tzinfo=timezone.utc)
    assert end_utc == datetime(2026, 12, 23, 18, 30, 0, tzinfo=timezone.utc)
