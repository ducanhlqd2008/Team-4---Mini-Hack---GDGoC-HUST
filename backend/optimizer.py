"""Pure ĐRL optimizer: no database, no AI.

Rules: an activity counts toward at most one of its eligible criteria; a criterion counts once,
for its full points, however many activities sit on it; in each exclusive set (alternative levels of
one task) only the best criterion counts; group = min(sum of achieved criteria, max);
category = min(sum of groups, max); total = min(sum of categories, totalMax).
"""
from collections.abc import Iterable, Mapping

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

from models import Activity, Assignment, CategoryResult, GroupResult, OptimizeResult, Pin, Rubric

EPS = 1e-6


def counted(achieved: Iterable[str], rubric: Rubric) -> set[str]:
    """Achieved criteria that count: in each exclusive set keep only the highest-point one (rubric order on ties)."""
    achieved = set(achieved)
    points = {c.id: c.points for _, _, c in rubric.walk()}
    order = {c.id: i for i, (_, _, c) in enumerate(rubric.walk())}
    for s in rubric.exclusive:
        hit = sorted(achieved & set(s), key=lambda cid: (-points[cid], order[cid]))
        achieved -= set(hit[1:])
    return achieved


def grade(total: float, rubric: Rubric) -> str | None:
    """Xếp loại for a total: the grade with the highest min not above it."""
    fits = [g for g in rubric.grades if total + EPS >= g.min]
    return max(fits, key=lambda g: g.min).name if fits else None


def score(achieved: Iterable[str], rubric: Rubric) -> tuple[float, dict[str, float], dict[str, float]]:
    """Total, per-group and per-category scores for a set of achieved criterion ids."""
    achieved = counted(achieved, rubric)
    groups: dict[str, float] = {}
    cats: dict[str, float] = {}
    for cat in rubric.categories:
        for g in cat.groups:
            groups[g.id] = min(sum(c.points for c in g.criteria if c.id in achieved), g.max)
        cats[cat.id] = min(sum(groups[g.id] for g in cat.groups), cat.max)
    return min(sum(cats.values()), rubric.totalMax), groups, cats


def optimize(
    activity_ids: list[str],
    activities: Iterable[Activity],
    rubric: Rubric,
    pinned: Iterable[Pin] = (),
    manual: Iterable[str] = (),
    cost: Mapping[str, float] | None = None,
    limit: tuple[Iterable[str], int] | None = None,
) -> OptimizeResult:
    """Exact best total (MILP). Pinned activities keep their criterion; manual criteria count as achieved.

    cost: stage-2 price per activity id (default 1 each), used to break ties between equal totals.
    limit: (ids, k) uses at most k of those activities.

    Raises ValueError for a pin or manual mark that names an unknown activity or criterion."""
    index = {c.id: (cat, g, c) for cat, g, c in rubric.walk()}
    by_id = {a.id: a for a in activities}
    pin: dict[str, str] = {}
    for p in pinned:
        if p.criterionId not in index:
            raise ValueError(f"unknown criterion {p.criterionId}")
        if p.activityId not in by_id:
            raise ValueError(f"unknown activity {p.activityId}")
        pin[p.activityId] = p.criterionId
    manual_set = set(manual)
    if bad := manual_set - index.keys():
        raise ValueError(f"unknown criteria {sorted(bad)}")
    manual_set = counted(manual_set, rubric)  # two levels of one task ticked by hand: keep the best

    # Sorted everywhere: the same input always builds the same model, so it gives the same output.
    ids = sorted((set(activity_ids) | pin.keys()) & by_id.keys())
    pairs = [
        (aid, cid)
        for aid in ids
        for cid in ([pin[aid]] if aid in pin else sorted(set(by_id[aid].criteriaIds) & index.keys()))
    ]
    cids = sorted({cid for _, cid in pairs} | manual_set)
    groups = [g for cat in rubric.categories for g in cat.groups]
    cats = rubric.categories
    n_x, n_z, n_g, n_k = len(pairs), len(cids), len(groups), len(cats)
    X, Z, G, K = 0, n_x, n_x + n_z, n_x + n_z + n_g  # variable offsets
    n = K + n_k

    in_set = {cid for s in rubric.exclusive for cid in s}
    chosen: list[tuple[str, str]] = []
    if n_x or n_z:
        rows, lo, hi = [], [], []

        def row(coefs: dict[int, float], lower: float, upper: float):
            r = np.zeros(n)
            for i, v in coefs.items():
                r[i] = v
            rows.append(r), lo.append(lower), hi.append(upper)

        for aid in ids:  # an activity counts toward at most one criterion
            row({X + i: 1 for i, (a, _) in enumerate(pairs) if a == aid}, 0, 1)
        if limit:
            some = set(limit[0])
            row({X + i: 1 for i, (a, _) in enumerate(pairs) if a in some}, 0, max(0, limit[1]))
        for j, cid in enumerate(cids):  # a criterion is achieved only if an activity sits on it (or by hand)
            if cid not in manual_set:
                coefs = {X + i: -1 for i, (_, c) in enumerate(pairs) if c == cid}
                coefs[Z + j] = 1
                row(coefs, -np.inf, 0)
        for s in rubric.exclusive:  # alternative levels of one task: at most one achieved
            members = [Z + j for j, cid in enumerate(cids) if cid in s]
            # A level ticked by hand guarantees the set, but a better level backed by an activity may replace it.
            least = 1 if manual_set & set(s) else 0
            if len(members) > 1 or least:
                row({i: 1 for i in members}, least, 1)
        for gi, g in enumerate(groups):  # group score <= sum of its achieved criteria
            coefs = {Z + j: -index[cid][2].points for j, cid in enumerate(cids) if index[cid][1].id == g.id}
            coefs[G + gi] = 1
            row(coefs, -np.inf, 0)
        for ki, cat in enumerate(cats):  # category score <= sum of its groups
            members = {g.id for g in cat.groups}
            coefs = {G + gi: -1 for gi, g in enumerate(groups) if g.id in members}
            coefs[K + ki] = 1
            row(coefs, -np.inf, 0)
        row({K + ki: 1 for ki in range(n_k)}, 0, rubric.totalMax)  # total cap

        lower = np.r_[
            [1.0 if aid in pin else 0.0 for aid, _ in pairs],
            [1.0 if cid in manual_set and cid not in in_set else 0.0 for cid in cids],
            np.zeros(n_g + n_k),
        ]
        upper = np.r_[np.ones(n_x + n_z), [g.max for g in groups], [c.max for c in cats]]
        integrality = np.r_[np.ones(n_x + n_z), np.zeros(n_g + n_k)]
        bounds = Bounds(lower, upper)
        cons = [LinearConstraint(np.array(rows), lo, hi)]
        total_row = np.r_[np.zeros(K), np.ones(n_k)]

        # Stage 1: best total. Stage 2: cheapest set of activities (default: fewest) that still reaches it.
        r1 = milp(-total_row, constraints=cons, integrality=integrality, bounds=bounds)
        if not r1.success:
            raise RuntimeError(f"optimizer failed: {r1.message}")
        cons.append(LinearConstraint(total_row, -r1.fun - EPS, np.inf))
        if cost:
            price = [cost.get(a, 1.0) for a, _ in pairs]
        else:
            # Fewest activities; among equal plans, each activity on its earliest listed criterion (iCTSV order),
            # so a tie does not send it to another group. All bonuses together stay under 0.1 < one activity.
            rank = [0 if a in pin else by_id[a].criteriaIds.index(c) for a, c in pairs]
            step = 0.1 / (n_x * (max(rank, default=0) + 1) + 1)
            price = [1 + r * step for r in rank]
        # Tie-break bonuses are tiny; the default 1e-4 gap would ignore them.
        opts = {"mip_rel_gap": 0}
        r2 = milp(np.r_[price, np.zeros(n - n_x)], constraints=cons, integrality=integrality, bounds=bounds, options=opts)
        x = (r2 if r2.success else r1).x
        chosen = [pair for pair, v in zip(pairs, x[:n_x]) if v > 0.5]

    achieved = counted({cid for _, cid in chosen} | manual_set, rubric)
    manual_set &= achieved  # a hand-ticked level replaced by a better one is not listed
    total, group_scores, cat_scores = score(achieved, rubric)

    # Spread the counted points over the entries (criterion once, trimmed by the caps) so they sum to the total.
    entries = [(None, cid) for cid in sorted(manual_set)] + chosen
    g_left, k_left, t_left = dict(group_scores), dict(cat_scores), total
    seen: set[str] = set()
    assignments = []
    order = {cid: i for i, cid in enumerate(index)}  # rubric order; manual entry before activities
    for aid, cid in sorted(entries, key=lambda e: (order[e[1]], e[0] is not None, e[0] or "")):
        cat, g, c = index[cid]
        p = 0.0 if cid in seen or cid not in achieved else min(c.points, g_left[g.id], k_left[cat.id], t_left)
        seen.add(cid)
        g_left[g.id] -= p
        k_left[cat.id] -= p
        t_left -= p
        assignments.append(Assignment(activityId=aid, criterionId=cid, points=round(p, 6)))

    used = {aid for aid, _ in chosen}
    return OptimizeResult(
        total=round(total, 6),
        grade=grade(total, rubric),
        assignments=assignments,
        categories=[
            CategoryResult(
                id=cat.id,
                name=cat.name,
                earned=round(cat_scores[cat.id], 6),
                max=cat.max,
                groups=[GroupResult(id=g.id, name=g.name, earned=round(group_scores[g.id], 6), max=g.max) for g in cat.groups],
            )
            for cat in rubric.categories
        ],
        unused=[i for i in activity_ids if i not in used],
    )


def evaluate(assignments: Iterable[Assignment], rubric: Rubric) -> float:
    """Total of a student's own assignment under the same rules."""
    known = {c.id for _, _, c in rubric.walk()}
    return score({a.criterionId for a in assignments if a.criterionId in known}, rubric)[0]
