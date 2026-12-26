import os

os.environ["DEMO_MODE"] = "true"

from fastapi.testclient import TestClient  # noqa: E402

from main import app  # noqa: E402

client = TestClient(app)


def test_routes_in_demo_mode():
    assert client.get("/health").json() == {"ok": True, "source": "demo"}
    assert len(client.get("/activities").json()) > 0
    crit = client.get("/criteria").json()
    assert len(crit["sections"]) == 5 and len(crit["criteria"]) == 10
    res = client.post("/optimize", json={"activityIds": ["16125", "x"]}).json()
    assert res["total"] == 0 and "x" in res["unused"]


def test_api_prefix_from_firebase_hosting():
    assert client.get("/api/health").json() == {"ok": True, "source": "demo"}
    res = client.post("/api/optimize", json={"activityIds": ["x"]})
    assert res.status_code == 200 and res.json()["unused"] == ["x"]


def test_student_is_mock():
    s = client.get("/student").json()
    assert s["id"] == "demo" and s["ownTotal"] == 0
