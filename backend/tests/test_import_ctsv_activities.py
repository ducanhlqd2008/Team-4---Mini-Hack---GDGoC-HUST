import json

import pytest

import db
from import_ctsv_activities import process_response, write_snapshot


def test_process_response_normalizes_published_activity():
    result = process_response(
        {
            "RespCode": 0,
            "Activities": [
                {
                    "AId": 12,
                    "AName": "  Hoạt động  ",
                    "StartTime": "2026-12-25 07:00:00",
                    "FinishTime": "2026-12-25 15:00:00",
                    "APlace": "  C1  ",
                    "Deadline": "2026-12-25 15:00:00",
                    "ADesc": "<p> Hoạt động &amp; <b>mới</b> </p>",
                    "ACriteriaLst": '[{"CId":"115"}]',
                }
            ],
        }
    )

    assert result == [
        {
            "id": "12",
            "name": "Hoạt động",
            "start": "2026-12-25T07:00:00+07:00",
            "end": "2026-12-25T15:00:00+07:00",
            "location": "C1",
            "registerDeadline": "2026-12-25T15:00:00+07:00",
            "description": "Hoạt động & mới",
            "CriteriaLst": [{"CId": 115}],
        }
    ]
    assert db.resolve_criteria(result[0]["CriteriaLst"], "12", db.get_rubric(), {})[2] == []


def test_process_response_rejects_bad_envelopes_and_duplicate_ids():
    with pytest.raises(ValueError, match="RespCode"):
        process_response({"RespCode": 1, "Activities": []})
    with pytest.raises(ValueError, match="duplicate"):
        process_response({"RespCode": 0, "Activities": [{"AId": 1, "AName": "A"}, {"AId": 1, "AName": "B"}]})


def test_process_response_rejects_malformed_criteria():
    with pytest.raises(ValueError, match="ACriteriaLst JSON"):
        process_response({"RespCode": 0, "Activities": [{"AId": 1, "AName": "A", "ACriteriaLst": "not-json"}]})
    with pytest.raises(ValueError, match="invalid CId"):
        process_response({"RespCode": 0, "Activities": [{"AId": 1, "AName": "A", "ACriteriaLst": [{"CId": 1.5}]}]})


def test_write_snapshot_creates_json_file(tmp_path):
    activities = [{"id": "1", "name": "Hoạt động"}]
    output = tmp_path / "activities.json"

    write_snapshot(output, activities)

    assert json.loads(output.read_text(encoding="utf-8")) == activities
