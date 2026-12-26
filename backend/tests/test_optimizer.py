import itertools
import random

from models import Activity, Criterion, Option, Section
from optimizer import optimize, score

SECTIONS = [Section(id="S1", name="s1", cap=20), Section(id="S2", name="s2", cap=15)]
CRITERIA = [
    Criterion(id="C1", sectionId="S1", name="c1", cap=10),
    Criterion(id="C2", sectionId="S1", name="c2", cap=15),
    Criterion(id="C3", sectionId="S2", name="c3", cap=15),
]


def act(aid, *opts):
    return Activity(id=aid, name=aid, options=[Option(criterionId=c, points=p) for c, p in opts])


def run(acts, sections=SECTIONS, criteria=CRITERIA):
    return optimize([a.id for a in acts], acts, criteria, sections)


def test_empty_input():
    r = optimize([], [], CRITERIA, SECTIONS)
    assert r.total == 0 and r.assignments == [] and r.unused == []


def test_no_activity_used_twice():
    acts = [act("A", ("C1", 5), ("C3", 5))]
    r = run(acts)
    assert r.total == 5 and len(r.assignments) == 1


def test_criterion_cap():
    r = run([act("A", ("C1", 12))])
    assert r.total == 10


def test_one_activity_per_criterion():
    # A and B both fit only C1: only one of them counts, the other is a duplicate.
    r = run([act("A", ("C1", 8)), act("B", ("C1", 8))])
    assert r.total == 8 and len(r.assignments) == 1
    assert len(r.unused) == 1


def test_activity_moves_to_free_criterion():
    # A fits C1 or C2, B fits only C1: B takes C1, A moves to C2, nothing is wasted.
    r = run([act("A", ("C1", 5), ("C2", 5)), act("B", ("C1", 5))])
    assert r.total == 10
    assert {(a.activityId, a.criterionId) for a in r.assignments} == {("A", "C2"), ("B", "C1")}


def test_criteria_in_one_section_add_up_to_section_cap():
    r = run([act("A", ("C1", 10)), act("B", ("C2", 8))])
    assert r.total == 18


def test_section_cap():
    r = run([act("A", ("C1", 10)), act("B", ("C2", 15))])
    assert r.total == 20
    assert next(s for s in r.sections if s.id == "S1").earned == 20


def test_total_cap_100():
    sections = [Section(id=f"S{i}", name="s", cap=50) for i in range(3)]
    criteria = [Criterion(id=f"C{i}", sectionId=f"S{i}", name="c", cap=50) for i in range(3)]
    acts = [act(f"A{i}", (f"C{i}", 50)) for i in range(3)]
    r = optimize([a.id for a in acts], acts, criteria, sections)
    assert r.total == 100 and len(r.assignments) == 2
    assert sum(a.points for a in r.assignments) == 100


def test_ties_use_fewer_activities_and_are_deterministic():
    acts = [act("A", ("C1", 5)), act("B", ("C1", 5)), act("C", ("C1", 10))]
    r = run(acts)
    assert r.total == 10 and [a.activityId for a in r.assignments] == ["C"]
    assert run(list(reversed(acts))) .assignments == r.assignments


def brute(acts):
    best = 0.0
    for combo in itertools.product(*[[None] + a.options for a in acts]):
        chosen = [(a.id, o.criterionId, o.points) for a, o in zip(acts, combo) if o]
        best = max(best, score(chosen, CRITERIA, SECTIONS)[0])
    return best


def test_matches_brute_force():
    rng = random.Random(42)
    for _ in range(60):
        acts = [
            act(f"A{i}", *[(rng.choice(["C1", "C2", "C3"]), rng.randint(1, 12)) for _ in range(rng.randint(0, 3))])
            for i in range(rng.randint(1, 6))
        ]
        r = run(acts)
        assert r.total == brute(acts), acts
        assert abs(sum(a.points for a in r.assignments) - r.total) < 1e-6


def test_evaluate_own_assignment_respects_caps():
    from models import Assignment
    from optimizer import evaluate

    # Two activities on the same criterion: only one counts.
    own = [Assignment(activityId="A", criterionId="C1", points=8), Assignment(activityId="B", criterionId="C1", points=8)]
    assert evaluate(own, CRITERIA, SECTIONS) == 8
    own = [Assignment(activityId="A", criterionId="C1", points=12)]
    assert evaluate(own, CRITERIA, SECTIONS) == 10
