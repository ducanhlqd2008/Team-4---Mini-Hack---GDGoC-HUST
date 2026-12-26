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
    assert s["id"] == "demo"
    # The mock student's own placement puts two activities on I.1.b; the optimizer does better.
    best = client.post("/optimize", json={"activityIds": s["completedActivityIds"]}).json()["total"]
    assert 0 < s["ownTotal"] < best


def test_demo_catalog_fits_one_page():
    acts = client.get("/activities").json()
    assert len(acts) == 10 and all(a["criteriaIds"] for a in acts)
    assert set(client.get("/student").json()["completedActivityIds"]) <= {a["id"] for a in acts}
    assert len(client.get("/criteria").json()["manual"]) == 14
    # Short demo names, no two alike
    names = [a["name"] for a in acts]
    assert "Tham gia SHCD" in names and len(set(names)) == len(names)


def test_plan_endpoint():
    body = client.post("/plan", json={"completedActivityIds": ["16078"], "upcomingActivityIds": ["15958", "x"]}).json()
    assert body["currentTotal"] == 3 and body["bestTotal"] == body["currentTotal"] + body["totalGain"]
    assert {c["activityId"] for c in body["upcomingChecks"]} == {"15958"}
    assert client.post("/plan", json={"completedActivityIds": [], "manualCriteria": ["nope"]}).status_code == 400


def test_rate_limit_per_visitor(monkeypatch):
    import main
    monkeypatch.setitem(main.RATE_LIMITS, "/optimize", 2)
    main._hits.clear()
    a = {"cf-connecting-ip": "203.0.113.1"}
    codes = [client.post("/optimize", json={"activityIds": []}, headers=a).status_code for _ in range(3)]
    assert codes == [200, 200, 429]
    # Another visitor, and the /api prefix from Hosting, are counted on their own and on the stripped path.
    assert client.post("/optimize", json={"activityIds": []}, headers={"cf-connecting-ip": "203.0.113.2"}).status_code == 200
    assert client.post("/api/optimize", json={"activityIds": []}, headers=a).status_code == 429
    main._hits.clear()


def test_oversized_request_rejected():
    assert client.post("/optimize", json={"activityIds": ["x"] * 1001}).status_code == 422
    assert client.post("/plan", json={"completedActivityIds": [], "manualCriteria": ["x"] * 101}).status_code == 422
