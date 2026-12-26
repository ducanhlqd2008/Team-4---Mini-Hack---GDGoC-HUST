from datetime import datetime, timezone

import httpx

import effort
from models import Activity, Category, Criterion, Group, Rubric

NOW = datetime(2026, 12, 1, tzinfo=timezone.utc)
# One group, max 5: criterion C1 (3 points) and C2 (4 points).
RUBRIC = Rubric(semester="t", totalMax=100, categories=[Category(id="K", name="k", max=20, groups=[
    Group(id="G", name="g", max=5, criteria=[Criterion(id="C1", cId=1, name="c1", points=3), Criterion(id="C2", cId=2, name="c2", points=4)]),
])])


def act(aid, *criteria, deadline="2026-12-31T00:00:00+07:00"):
    return Activity(id=aid, name=aid, registerDeadline=deadline, criteriaIds=list(criteria), eligibility="mapping")


def test_no_api_key_means_not_rated(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    effort._estimate.cache_clear()
    assert effort.estimate(act("A", "C1")) is None


def test_invalid_output_means_not_rated(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "k")
    effort._estimate.cache_clear()
    bad = httpx.Response(200, json={"choices": [{"message": {"content": '{"effort": 9, "reason": "x"}'}}]},
                         request=httpx.Request("POST", "http://x"))
    monkeypatch.setattr(effort.httpx, "post", lambda *a, **k: bad)
    assert effort.estimate(act("A", "C1")) is None


def test_timeout_means_not_rated(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "k")
    effort._estimate.cache_clear()

    def boom(*a, **k):
        raise httpx.TimeoutException("slow")

    monkeypatch.setattr(effort.httpx, "post", boom)
    assert effort.estimate(act("B", "C1")) is None


def test_gain_counts_only_points_under_caps():
    acts = [act("have", "C1"), act("dup", "C1"), act("other", "C2"), act("closed", "C2", deadline="2026-01-01T00:00:00+07:00")]
    out = effort.suggest(["have"], acts, RUBRIC, estimate=lambda a: None, now=NOW)
    # C1 is already achieved ("dup" adds 0). C2 adds 4 but the group max is 5: +2. "closed" is past its deadline.
    assert [(s.activityId, s.gain) for s in out] == [("other", 2)]
    assert out[0].criterionId == "C2"  # where the optimizer would count it


def test_unrated_ranked_after_rated():
    acts = [act("a", "C2"), act("b", "C1")]
    out = effort.suggest([], acts, RUBRIC, estimate=lambda a: None if a.id == "a" else effort.Effort(effort=1, reason=""), now=NOW)
    assert [s.activityId for s in out] == ["b", "a"] and out[1].effort is None


def test_valid_gemini_output_is_parsed(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "k")
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    effort._estimate.cache_clear()
    seen = {}

    def fake_post(url, **kw):
        seen.update(url=url, model=kw["json"]["model"], auth=kw["headers"]["Authorization"])
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"effort": 2, "reason": "Ngắn"}'}}]},
                              request=httpx.Request("POST", url))

    monkeypatch.setattr(effort.httpx, "post", fake_post)
    assert effort.estimate(act("C", "C1")) == effort.Effort(effort=2, reason="Ngắn")
    assert seen == {"url": effort.GEMINI_URL, "model": effort.DEFAULT_MODEL, "auth": "Bearer k"}
