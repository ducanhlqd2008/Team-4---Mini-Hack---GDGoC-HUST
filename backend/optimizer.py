"""Pure ĐRL optimizer: no database, no AI."""
import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

from models import Activity, Assignment, Criterion, OptimizeResult, Section, SectionResult

TOTAL_CAP = 100.0
EPS = 1e-6


def score(choices: list[tuple[str, str, float]], criteria: list[Criterion], sections: list[Section]):
    """Capped totals for (activityId, criterionId, points) choices.

    A criterion holds at most one activity: when several choices share a criterion only the
    best one counts (the others are duplicates). Criteria in a section add up to the section cap.

    Returns (total, per-criterion capped points, per-section earned)."""
    crit = {c.id: c for c in criteria}
    raw: dict[str, float] = {}
    for _, cid, pts in choices:
        raw[cid] = max(raw.get(cid, 0), pts)
    capped = {cid: min(v, crit[cid].cap) for cid, v in raw.items()}
    earned = {s.id: 0.0 for s in sections}
    for cid, v in capped.items():
        earned[crit[cid].sectionId] += v
    earned = {s.id: min(earned[s.id], s.cap) for s in sections}
    return min(sum(earned.values()), TOTAL_CAP), capped, earned


def optimize(
    activity_ids: list[str], activities: list[Activity], criteria: list[Criterion], sections: list[Section]
) -> OptimizeResult:
    by_id = {a.id: a for a in activities}
    crit = {c.id: c for c in criteria}
    sec_idx = {s.id: i for i, s in enumerate(sections)}
    ids = sorted(set(activity_ids) & by_id.keys())  # sorted: same input set -> same model -> same output

    # Pairs (activity, option) with a known criterion.
    pairs = [(aid, o) for aid in ids for o in by_id[aid].options if o.criterionId in crit and o.points > 0]
    cids = sorted({o.criterionId for _, o in pairs})
    n_x, n_y = len(pairs), len(cids)
    n = n_x + n_y

    chosen: list[tuple[str, str, float]] = []
    if n_x:
        rows, lo, hi = [], [], []

        def row(coefs: dict[int, float], lower: float, upper: float):
            r = np.zeros(n)
            for i, v in coefs.items():
                r[i] = v
            rows.append(r), lo.append(lower), hi.append(upper)

        for aid in ids:  # each activity counts for at most one criterion
            row({i: 1 for i, (a, _) in enumerate(pairs) if a == aid}, 0, 1)
        for cid in cids:  # each criterion holds at most one activity
            row({i: 1 for i, (_, o) in enumerate(pairs) if o.criterionId == cid}, 0, 1)
        for j, cid in enumerate(cids):  # y_c <= points of the one activity chosen for c
            coefs = {i: -o.points for i, (_, o) in enumerate(pairs) if o.criterionId == cid}
            coefs[n_x + j] = 1
            row(coefs, -np.inf, 0)
        for s in sections:  # section cap
            row({n_x + j: 1 for j, cid in enumerate(cids) if crit[cid].sectionId == s.id}, 0, s.cap)
        row({n_x + j: 1 for j in range(n_y)}, 0, TOTAL_CAP)  # total cap

        integrality = np.r_[np.ones(n_x), np.zeros(n_y)]
        bounds = Bounds(np.zeros(n), np.r_[np.ones(n_x), [crit[c].cap for c in cids]])

        # Stage 1: best total.
        cons = [LinearConstraint(np.array(rows), lo, hi)]
        r1 = milp(np.r_[np.zeros(n_x), -np.ones(n_y)], constraints=cons, integrality=integrality, bounds=bounds)
        best = -r1.fun
        # Stage 2: fewest activities that still reach the best total.
        cons.append(LinearConstraint(np.r_[np.zeros(n_x), np.ones(n_y)], best - EPS, np.inf))
        r2 = milp(np.r_[np.ones(n_x), np.zeros(n_y)], constraints=cons, integrality=integrality, bounds=bounds)
        x = r2.x if r2.success else r1.x
        chosen = [(a, o.criterionId, o.points) for (a, o), v in zip(pairs, x[:n_x]) if v > 0.5]

    total, capped, earned = score(chosen, criteria, sections)

    # Give each chosen activity its criterion's counted points, trimmed by section and total caps,
    # so assignments sum to the total.
    left = dict(capped)
    sec_left = dict(earned)
    total_left = total
    assignments = []
    for aid, cid, pts in chosen:
        sid = crit[cid].sectionId
        p = min(pts, left[cid], sec_left[sid], total_left)
        left[cid] -= p
        sec_left[sid] -= p
        total_left -= p
        assignments.append(Assignment(activityId=aid, criterionId=cid, points=round(p, 6)))

    used = {a.activityId for a in assignments}
    return OptimizeResult(
        total=round(total, 6),
        assignments=assignments,
        sections=[SectionResult(id=s.id, name=s.name, earned=round(earned[s.id], 6), cap=s.cap) for s in sections],
        unused=[i for i in activity_ids if i not in used],
    )


def evaluate(assignments: list[Assignment], criteria: list[Criterion], sections: list[Section]) -> float:
    """Total of a student's own assignment under the same caps."""
    known = {c.id for c in criteria}
    return score([(a.activityId, a.criterionId, a.points) for a in assignments if a.criterionId in known], criteria, sections)[0]
