import itertools
import random
from datetime import datetime, timezone

import db
import planner
from models import Activity
from optimizer import optimize

RUBRIC = db.get_rubric("2026.1")
NOW = datetime(2026, 12, 26, tzinfo=timezone.utc)


def act(aid, *criteria, **kw):
    return Activity(id=aid, name=kw.pop("name", aid), criteriaIds=list(criteria), eligibility="mapping", **kw)


def checks(done, upcoming, acts):
    return {c.activityId: c for c in planner.analyze_upcoming(done, upcoming, acts, RUBRIC, now=NOW)}


def test_mode_and_hours_from_location():
    form = act("F", location="MSForm", start="2026-12-01T00:00:00", end="2026-12-25T00:00:00")
    hall = act("H", location="Hội trường C2", start="2026-12-27T08:00:00", end="2026-12-27T09:30:00")
    assert planner.detect_mode(form) == "online" and planner.estimate_hours(form, "online") == 0.5
    assert planner.detect_mode(hall) == "offline" and planner.estimate_hours(hall, "offline") == 1.5
    assert planner.detect_mode(act("S", location="Sân vận động")) == "offline"  # "san" as a word, not inside one


def test_duplicate_names_the_holder():
    acts = [act("A", "III.1.b"), act("B", "III.1.b")]
    b = checks(["A"], ["B"], acts)["B"]
    assert b.status == "duplicate" and b.gain == 0 and "III.1.b (đã có A)" in b.reason


def test_new_activity_moves_old_one():
    acts = [act("X", "III.1.b", "III.2.e"), act("Y", "III.1.b")]
    y = checks(["X"], ["Y"], acts)["Y"]
    assert y.gain == 3 and y.assignedCriterionId == "III.1.b"
    # X may already sit on III.2.e; if it was on III.1.b it must move there.
    assert all(m.activityId == "X" and m.toCriterionId == "III.2.e" for m in y.moves)


def test_expired_and_unknown():
    acts = [act("E", "III.1.b", registerDeadline="2026-12-01T00:00:00"), Activity(id="U", name="U")]
    c = checks([], ["E", "U"], acts)
    assert c["E"].status == "expired" and c["E"].priorityScore == 0
    assert c["U"].status == "unknown"
    p = planner.plan([], ["E", "U"], acts, RUBRIC, now=NOW)
    assert p.bestTotal == 0 and set(p.skippedUpcoming) == {"E", "U"}
    assert planner.plan([], ["E"], acts, RUBRIC, now=NOW, include_expired=True).bestTotal == 3


def test_equal_plans_prefer_higher_priority():
    acts = [act("OFF", "III.1.b", location="Hội trường C2"), act("ON", "III.1.b", location="Online MS Teams")]
    p = planner.plan([], ["OFF", "ON"], acts, RUBRIC, now=NOW)
    assert [x.activityId for x in p.recommendedUpcoming] == ["ON"] and p.skippedUpcoming == ["OFF"]


def test_rank_criteria_skips_achieved():
    acts = [act("A", "III.1.b")]
    ranked = planner.rank_criteria(["A"], acts, RUBRIC)
    assert "III.1.b" not in {r.criterionId for r in ranked}
    assert ranked[0].potentialGain == max(r.potentialGain for r in ranked)


def test_plan_matches_brute_force():
    rng = random.Random(7)
    ids = [c.id for _, _, c in RUBRIC.walk()][:12]  # a few groups, so caps and duplicates bite
    for _ in range(15):
        acts = [act(f"a{i}", *rng.sample(ids, rng.randint(1, 3))) for i in range(7)]
        done, up = [a.id for a in acts[:3]], [a.id for a in acts[3:]]
        k = rng.choice([None, 1, 2])
        p = planner.plan(done, up, acts, RUBRIC, max_new=k, now=NOW)
        best, fewest = -1.0, 0
        for n in range(len(up) + 1 if k is None else k + 1):
            for sub in itertools.combinations(up, n):
                t = optimize(done + list(sub), acts, RUBRIC).total
                if t > best + 1e-6:
                    best, fewest = t, n
        assert abs(p.bestTotal - best) < 1e-6
        assert len(p.recommendedUpcoming) == fewest
