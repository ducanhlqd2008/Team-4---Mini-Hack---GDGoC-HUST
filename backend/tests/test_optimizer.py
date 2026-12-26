import itertools
import random

import pytest

import db
from models import Activity, Category, Criterion, Group, Pin, Rubric
from optimizer import evaluate, optimize, score

RUBRIC = db.get_rubric("2026.1")
ALL = [c.id for _, _, c in RUBRIC.walk()]


def act(aid, *criteria):
    return Activity(id=aid, name=aid, criteriaIds=list(criteria), eligibility="mapping")


def run(acts, rubric=RUBRIC, **kw):
    return optimize([a.id for a in acts], acts, rubric, **kw)


def placed(r):
    return {(a.activityId, a.criterionId) for a in r.assignments if a.points > 0}


def test_all_criteria_achieved_is_100():
    assert score(ALL, RUBRIC)[0] == 100
    assert optimize([], [], RUBRIC, manual=ALL).total == 100


def test_no_criteria_achieved_is_0():
    assert score([], RUBRIC)[0] == 0
    r = optimize([], [], RUBRIC)
    assert r.total == 0 and r.assignments == [] and r.unused == []


def test_all_of_category_I_is_capped_at_25():
    cat_i = [c.id for cat, _, c in RUBRIC.walk() if cat.id == "I"]
    total, groups, cats = score(cat_i, RUBRIC)
    assert (groups["I.1"], groups["I.2"], cats["I"], total) == (15, 15, 25, 25)


def test_activity_moves_to_free_criterion():
    r = run([act("X", "III.1.b", "III.2.e"), act("Y", "III.1.b")])
    assert r.total == 6
    assert placed(r) == {("X", "III.2.e"), ("Y", "III.1.b")}


def test_criterion_counts_once():
    r = run([act("A", "III.1.b"), act("B", "III.1.b")])
    assert r.total == 3 and len(r.assignments) == 1 and len(r.unused) == 1


def test_pins_are_respected():
    # Pinning X to III.1.b leaves Y with nothing new: 3 instead of 6.
    r = run([act("X", "III.1.b", "III.2.e"), act("Y", "III.1.b")], pinned=[Pin(activityId="X", criterionId="III.1.b")])
    assert r.total == 3 and ("X", "III.1.b") in placed(r)


def test_unknown_activity_counts_only_when_pinned():
    u = Activity(id="U", name="U", eligibility="unknown")
    assert run([u]).total == 0
    assert run([u], pinned=[Pin(activityId="U", criterionId="V.3.a")]).total == 15


def test_manual_criteria_count_without_activity():
    r = optimize([], [], RUBRIC, manual=["V.3.g", "II.3.c"])
    assert r.total == 12
    assert {(a.activityId, a.criterionId) for a in r.assignments} == {(None, "V.3.g"), (None, "II.3.c")}


def test_unknown_pin_or_manual_raises():
    with pytest.raises(ValueError):
        run([act("A", "I.1.a")], pinned=[Pin(activityId="A", criterionId="Z.9")])
    with pytest.raises(ValueError):
        optimize([], [], RUBRIC, manual=["Z.9"])


def test_ties_use_fewer_activities_and_are_deterministic():
    acts = [act("A", "I.1.a"), act("B", "I.1.a", "I.1.b"), act("C", "I.1.b")]
    r = run(acts)
    assert r.total == 12 and len(r.assignments) == 2
    assert run(list(reversed(acts))).assignments == r.assignments


def test_tie_goes_to_first_listed_criterion():
    # I.1.a and I.2.b are both 6 points: alone, the activity stays on its first listed criterion.
    assert placed(run([act("a", "I.1.a", "I.2.b")])) == {("a", "I.1.a")}
    assert placed(run([act("a", "I.2.b", "I.1.a")])) == {("a", "I.2.b")}
    # It moves only when the first one is taken.
    assert placed(run([act("a", "I.1.a", "I.2.b"), act("b", "I.1.a")])) == {("a", "I.2.b"), ("b", "I.1.a")}


def test_assignment_points_sum_to_total():
    acts = [act(f"A{i}", c) for i, c in enumerate(["I.1.a", "I.1.b", "I.1.c", "I.2.a", "I.2.b"])]  # 6+6+4 -> 15, 12
    r = run(acts)
    assert r.total == 25 and abs(sum(a.points for a in r.assignments) - 25) < 1e-6


def test_evaluate_own_assignment():
    from models import Assignment

    own = [Assignment(activityId="A", criterionId="III.1.b", points=3), Assignment(activityId="B", criterionId="III.1.b", points=3)]
    assert evaluate(own, RUBRIC) == 3


SMALL = Rubric(
    semester="t",
    totalMax=10,
    categories=[
        Category(id="K1", name="k1", max=8, groups=[
            Group(id="G1", name="g1", max=5, criteria=[Criterion(id="a", cId=1, name="a", points=3), Criterion(id="b", cId=2, name="b", points=4)]),
            Group(id="G2", name="g2", max=6, criteria=[Criterion(id="c", cId=3, name="c", points=6)]),
        ]),
        Category(id="K2", name="k2", max=6, groups=[
            Group(id="G3", name="g3", max=6, criteria=[Criterion(id="d", cId=4, name="d", points=2), Criterion(id="e", cId=5, name="e", points=5)]),
        ]),
    ],
)


SMALL_X = SMALL.model_copy(update={"exclusive": [["a", "b"], ["d", "e"]]})


def test_exclusive_levels_count_once():
    # Previous term "xuất sắc" (6) and "giỏi" (4) are alternative levels: only the best counts.
    r = optimize([], [], RUBRIC, manual=["V.3.g", "V.3.h"])
    assert r.total == 6
    assert {(a.criterionId, a.points) for a in r.assignments} == {("V.3.g", 6)}


def test_exclusive_levels_with_activities():
    # Two activities at two levels of one support task: only the better level counts.
    r = run([act("A", "V.2.b"), act("B", "V.2.c")])
    assert r.total == 4 and placed(r) == {("A", "V.2.b")}


def test_exclusive_set_does_not_block_other_criteria():
    r = run([act("A", "V.2.a"), act("B", "V.2.b")])
    assert r.total == 10


def test_exclusive_unknown_criterion_rejected():
    with pytest.raises(ValueError):
        SMALL.model_validate({**SMALL.model_dump(), "exclusive": [["a", "zzz"]]})


def brute(acts, rubric, manual=()):
    best = 0.0
    for combo in itertools.product(*[[None] + a.criteriaIds for a in acts]):
        best = max(best, score({c for c in combo if c} | set(manual), rubric)[0])
    return best


@pytest.mark.parametrize("rubric", [SMALL, SMALL_X, RUBRIC], ids=["small", "small-exclusive", "2026.1"])
def test_matches_brute_force(rubric):
    rng = random.Random(42)
    pool = [c.id for _, _, c in rubric.walk()]
    if rubric is RUBRIC:
        pool = [c for c in pool if c.startswith(("III", "V"))]  # dense overlaps so caps bind
    for _ in range(60):
        acts = [act(f"A{i}", *rng.sample(pool, rng.randint(0, 3))) for i in range(rng.randint(1, 6))]
        manual = rng.sample(pool, rng.randint(0, 2))
        r = run(acts, rubric, manual=manual)
        assert r.total == brute(acts, rubric, manual), (acts, manual)
        assert abs(sum(a.points for a in r.assignments) - r.total) < 1e-6


@pytest.mark.parametrize("total,name", [(100, "Xuất sắc"), (90, "Xuất sắc"), (89.5, "Tốt"), (73, "Khá"), (65, "Khá"), (50, "Trung bình"), (35, "Yếu"), (0, "Kém")])
def test_grade_thresholds(total, name):
    from optimizer import grade

    assert grade(total, RUBRIC) == name


def test_result_has_grade():
    assert optimize([], [], RUBRIC).grade == "Kém"
    assert optimize([], [], SMALL).grade is None  # rubric without grades
