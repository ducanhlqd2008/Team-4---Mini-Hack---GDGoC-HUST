import os

os.environ["DEMO_MODE"] = "true"

from fastapi.testclient import TestClient  # noqa: E402

from main import app  # noqa: E402

client = TestClient(app)


def test_routes_in_demo_mode():
    assert client.get("/health").json() == {"ok": True, "source": "demo"}
    assert len(client.get("/activities").json()) > 0
    crit = client.get("/criteria").json()
    assert crit["semester"] == "2026.1" and len(crit["categories"]) == 5
    res = client.post("/optimize", json={"activityIds": ["16078", "x"]}).json()
    assert res["total"] == 3 and "x" in res["unused"]
    assert [c["id"] for c in res["categories"]] == ["I", "II", "III", "IV", "V"]


def test_optimize_with_pin_and_manual():
    res = client.post("/optimize", json={
        "activityIds": ["16078"],
        "pinned": [{"activityId": "16078", "criterionId": "III.2.e"}],
        "manualCriteria": ["V.3.g"],
    }).json()
    assert res["total"] == 9
    assert {(a["activityId"], a["criterionId"]) for a in res["assignments"]} == {("16078", "III.2.e"), (None, "V.3.g")}
    bad = client.post("/optimize", json={"activityIds": [], "manualCriteria": ["nope"]})
    assert bad.status_code == 400


def test_api_prefix_from_firebase_hosting():
    assert client.get("/api/health").json() == {"ok": True, "source": "demo"}
    res = client.post("/api/optimize", json={"activityIds": ["x"]})
    assert res.status_code == 200 and res.json()["unused"] == ["x"]


def test_student_is_mock():
    s = client.get("/student").json()
    assert s["id"] == "demo" and s["ownTotal"] == 0
