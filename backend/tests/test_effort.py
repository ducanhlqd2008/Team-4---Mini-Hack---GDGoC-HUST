from datetime import datetime, timezone

import httpx

import effort
from models import Activity, Criterion, Option, Section

NOW = datetime(2026, 12, 1, tzinfo=timezone.utc)
SECTIONS = [Section(id="S1", name="s", cap=20)]
CRITERIA = [Criterion(id="C1", sectionId="S1", name="c", cap=10)]


def act(aid, pts, deadline="2026-12-31T00:00:00+07:00"):
    return Activity(id=aid, name=aid, registerDeadline=deadline, options=[Option(criterionId="C1", points=pts)])


def test_no_api_key_means_not_rated(monkeypatch):
    monkeypatch.delenv("QWEN_API_KEY", raising=False)
    effort._estimate.cache_clear()
    assert effort.estimate(act("A", 1)) is None


def test_invalid_output_means_not_rated(monkeypatch):
    monkeypatch.setenv("QWEN_API_KEY", "k")
    effort._estimate.cache_clear()
    bad = httpx.Response(200, json={"choices": [{"message": {"content": '{"effort": 9, "reason": "x"}'}}]},
                         request=httpx.Request("POST", "http://x"))
    monkeypatch.setattr(effort.httpx, "post", lambda *a, **k: bad)
    assert effort.estimate(act("A", 1)) is None


def test_timeout_means_not_rated(monkeypatch):
    monkeypatch.setenv("QWEN_API_KEY", "k")
    effort._estimate.cache_clear()

    def boom(*a, **k):
        raise httpx.TimeoutException("slow")

    monkeypatch.setattr(effort.httpx, "post", boom)
    assert effort.estimate(act("B", 1)) is None


def test_rank_counts_only_points_under_caps():
    acts = [act("have", 8), act("big", 10), act("small", 2), act("closed", 10, "2026-01-01T00:00:00+07:00")]
    efforts = {"big": effort.Effort(effort=5, reason=""), "small": effort.Effort(effort=1, reason="")}
    out = effort.suggest(["have"], acts, CRITERIA, SECTIONS, estimate=lambda a: efforts.get(a.id), now=NOW)
    # Criterion cap 10, already 8: both add only 2 points; the lighter one wins.
    assert [(s.activityId, s.gain) for s in out] == [("small", 2), ("big", 2)]


def test_unrated_ranked_after_rated():
    acts = [act("a", 5), act("b", 3)]
    out = effort.suggest([], acts, CRITERIA, SECTIONS, estimate=lambda a: None if a.id == "a" else effort.Effort(effort=1, reason=""), now=NOW)
    assert [s.activityId for s in out] == ["b", "a"] and out[1].effort is None
