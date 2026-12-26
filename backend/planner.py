"""Planner for activities not done yet: duplicate check, priority ranking, best scenario.

Pure functions on top of optimizer.optimize: no database, no AI. Mode and duration are keyword
heuristics over the iCTSV location and name, not ĐRL rules.
"""
import re
import unicodedata
from datetime import datetime, timezone

import optimizer
from models import (
    Activity,
    ActivityMove,
    Pin,
    PriorityBreakdown,
    PriorityCriterion,
    PriorityWeights,
    Rubric,
    ScenarioPlan,
    UpcomingCheck,
)

EPS = optimizer.EPS

# Keywords seen in real iCTSV locations, without diacritics, matched as whole words.
ONLINE = ("online", "truc tuyen", "ms form", "msform", "ms teams", "msteams", "teams", "zoom", "google meet",
          "google form", "gg form", "app ictsv", "ictsv", "o365", "khong gian mang", "noi o", "facebook", "website")
OFFLINE = ("truc tiep", "offline", "hoi truong", "phong", "san", "sanh", "thu vien", "tqb", "quang truong",
           "cong a", "cong parabol", "dai co viet", "ha noi", "hoa lu", "c1", "c2", "c7", "c9", "d3", "d5", "d7",
           "d9", "b1", "toa", "nha", "trung tam", "cong ty")
ONLINE_NAME = ("truc tuyen", "online", "msform", "ms form", "khao sat", "khai bao", "portfolio")
QUICK = ("khao sat", "khai bao", "portfolio", "ms form", "msform", "truc tuyen", "online", "quy che", "phap luat")


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFD", text.replace("đ", "d").replace("Đ", "D"))
    return " ".join("".join(ch for ch in text if unicodedata.category(ch) != "Mn").lower().split())


def _has(text: str, words: tuple[str, ...]) -> bool:
    return any(re.search(rf"(?<!\w){re.escape(w)}(?!\w)", text) for w in words)


def _parse(s: str | None) -> datetime | None:
    try:
        dt = datetime.fromisoformat(s) if s else None
    except ValueError:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt and dt.tzinfo is None else dt


def detect_mode(a: Activity) -> str:
    loc, name = _norm(a.location or ""), _norm(a.name or "")
    on, off = _has(loc, ONLINE), _has(loc, OFFLINE)
    if on and off:
        return "hybrid"
    if on:
        return "online"
    if off:
        return "hybrid" if _has(name, ("truc tuyen", "online")) else "offline"
    return "online" if _has(name, ONLINE_NAME) else "offline"


def estimate_hours(a: Activity, mode: str) -> float:
    """Hours a student spends. A start-end span over 12 h is an open window (a form open for days), not the work."""
    name, loc = _norm(a.name or ""), _norm(a.location or "")
    start, end = _parse(a.start), _parse(a.end)
    if start and end and end > start:
        span = (end - start).total_seconds() / 3600
        if span <= 12:
            return round(max(0.25, span), 2)
        if mode == "online":
            return 0.5 if _has(loc, ("ms form", "msform")) or _has(name, ("khao sat", "khai bao")) else 1.0
        daily = (end.hour + end.minute / 60) - (start.hour + start.minute / 60)  # one session of a multi-day event
        return round(daily, 2) if 0.5 <= daily <= 10 else 4.0
    if mode == "online":
        return 0.5 if _has(name, QUICK) or _has(loc, QUICK) else 1.0
    return 1.5 if mode == "hybrid" else 2.0


def priority(a: Activity, gain: float, now: datetime, weights: PriorityWeights):
    """(mode, hours, hours to deadline, expired, score 0..100, breakdown)."""
    mode = detect_mode(a)
    hours = estimate_hours(a, mode)
    points_s = min(max(gain, 0) / 10, 1)
    deadline = _parse(a.registerDeadline) or _parse(a.end)
    left = round((deadline - now).total_seconds() / 3600, 2) if deadline else None
    expired = left is not None and left < 0
    deadline_s = 0.4 if left is None else 0.0 if expired else 1 / (1 + left / 24 / 3)  # 0 d: 1, 3 d: .5, 7 d: .3
    online_s = {"online": 1.0, "hybrid": 0.7, "offline": 0.2}[mode]
    duration_s = 1 / (1 + max(hours, 0.1) / 2)  # 0.5 h: .8, 2 h: .5, 8 h: .2
    w = weights
    total_w = max(w.points + w.deadline + w.online + w.duration, EPS)
    raw = (w.points * points_s + w.deadline * deadline_s + w.online * online_s + w.duration * duration_s) / total_w
    score = 0.0 if gain <= EPS or expired else round(raw * 100, 2)
    breakdown = PriorityBreakdown(pointsScore=round(points_s, 4), deadlineScore=round(deadline_s, 4),
                                  onlineScore=round(online_s, 4), durationScore=round(duration_s, 4))
    return mode, hours, left, expired, score, breakdown


def analyze_upcoming(
    completed: list[str],
    upcoming: list[str] | None,
    activities: list[Activity],
    rubric: Rubric,
    pinned: list[Pin] = (),
    manual: list[str] = (),
    now: datetime | None = None,
    weights: PriorityWeights | None = None,
) -> list[UpcomingCheck]:
    """Each candidate added alone to the completed set: gain, the criterion it takes, the moves it causes."""
    now, weights = now or datetime.now(timezone.utc), weights or PriorityWeights()
    pinned, manual = list(pinned), list(manual)
    by_id = {a.id: a for a in activities}
    index = {c.id: c for _, _, c in rubric.walk()}
    done = sorted(set(completed) & by_id.keys())
    if upcoming is None:
        cands = sorted(a.id for a in activities if a.id not in done and a.criteriaIds)
    else:
        cands = sorted(set(upcoming) & by_id.keys() - set(done))

    base = optimizer.optimize(done, activities, rubric, pinned, manual)
    base_map = {x.activityId: x.criterionId for x in base.assignments if x.activityId and x.points > 0}
    holder = {cid: aid for aid, cid in base_map.items()}

    checks = []
    for uid in cands:
        a = by_id[uid]
        eligible = [cid for cid in a.criteriaIds if cid in index]
        if not eligible:
            mode, hours, left, expired, _, brk = priority(a, 0, now, weights)
            checks.append(UpcomingCheck(
                activityId=uid, status="unknown", isDuplicate=True, isExpired=expired, gain=0, maxOptionPoints=0,
                mode=mode, durationHours=hours, hoursUntilDeadline=left, priorityBreakdown=brk,
                reason="Chưa có tiêu chí hợp lệ, cần tự chọn tiêu chí.",
            ))
            continue
        best_pts = max(index[cid].points for cid in eligible)
        after = optimizer.optimize(done + [uid], activities, rubric, pinned, manual)
        gain = round(after.total - base.total, 6)
        after_map = {x.activityId: x.criterionId for x in after.assignments if x.activityId and x.points > 0}
        mode, hours, left, expired, prio, brk = priority(a, gain, now, weights)
        adds = gain > EPS
        moves = [ActivityMove(activityId=aid, fromCriterionId=cid, toCriterionId=after_map.get(aid))
                 for aid, cid in sorted(base_map.items()) if after_map.get(aid) != cid] if adds else []
        where = after_map.get(uid) if adds else None
        if expired:
            status, reason = "expired", "Đã quá hạn đăng ký."
        elif not adds:
            taken = [f"{cid} (đã có {holder[cid]})" for cid in eligible if cid in holder]
            status = "duplicate"
            reason = (f"Trùng tiêu chí {', '.join(taken)}, không cộng thêm điểm." if taken
                      else "Nhóm hoặc mục của các tiêu chí này đã đầy, không cộng thêm điểm.")
        else:
            status = "partial" if gain + EPS < best_pts else "available"
            label = {"online": "Online", "hybrid": "Hybrid", "offline": "Offline"}[mode]
            reason = f"Cộng +{gain:g} điểm vào {where} ({label}, khoảng {hours:g} giờ)"
            if moves:
                reason += "; xếp lại: " + ", ".join(f"{m.activityId} {m.fromCriterionId} → {m.toCriterionId or 'không tính'}" for m in moves)
            reason += "."
        checks.append(UpcomingCheck(
            activityId=uid, status=status, isDuplicate=not adds, isExpired=expired, gain=max(gain, 0),
            maxOptionPoints=best_pts, assignedCriterionId=where, moves=moves, mode=mode, durationHours=hours,
            hoursUntilDeadline=left, priorityScore=prio, priorityBreakdown=brk, reason=reason,
        ))
    # Useful and open first, by priority, then gain.
    checks.sort(key=lambda c: (c.isDuplicate or c.isExpired, c.isExpired, -c.priorityScore, -c.gain, c.activityId))
    return checks


def rank_criteria(
    completed: list[str], activities: list[Activity], rubric: Rubric, pinned: list[Pin] = (), manual: list[str] = ()
) -> list[PriorityCriterion]:
    """Criteria not yet achieved, by the points each would add alone under every cap."""
    base = optimizer.optimize(completed, activities, rubric, list(pinned), list(manual))
    achieved = {x.criterionId for x in base.assignments if x.points > 0}
    group_left = {g.id: g.max - g.earned for cat in base.categories for g in cat.groups}
    out = []
    for cat, g, c in rubric.walk():
        if c.id in achieved:
            continue
        gain = round(optimizer.score(achieved | {c.id}, rubric)[0] - base.total, 6)
        if gain > EPS:
            out.append(PriorityCriterion(criterionId=c.id, groupId=g.id, categoryId=cat.id, name=c.name,
                                         points=c.points, potentialGain=gain, groupRemaining=round(group_left[g.id], 6)))
    out.sort(key=lambda p: (-p.potentialGain, -p.points, p.criterionId))
    return out


def plan(
    completed: list[str],
    upcoming: list[str] | None,
    activities: list[Activity],
    rubric: Rubric,
    pinned: list[Pin] = (),
    manual: list[str] = (),
    max_new: int | None = None,
    now: datetime | None = None,
    weights: PriorityWeights | None = None,
    include_expired: bool = False,
) -> ScenarioPlan:
    """Best total from completed + useful upcoming activities, using as few new ones as possible.

    Among plans with the same total and the same number of new activities, higher priority ones win."""
    pinned, manual = list(pinned), list(manual)
    by_id = {a.id: a for a in activities}
    done = sorted(set(completed) & by_id.keys())
    base = optimizer.optimize(done, activities, rubric, pinned, manual)
    checks = analyze_upcoming(done, upcoming, activities, rubric, pinned, manual, now, weights)
    usable = sorted(c.activityId for c in checks if not c.isDuplicate and (include_expired or not c.isExpired))
    prio = {c.activityId: c.priorityScore for c in checks}

    # Price tiers that never overlap: one new activity (10) > all priority bonuses (< 1) > all done activities (< 0.001).
    bonus = 1 / (len(usable) + 2)
    cost = {aid: 0.001 / (len(done) + 2) for aid in done}
    cost |= {aid: 10 - prio[aid] / 100 * bonus for aid in usable}
    limit = (usable, max_new) if max_new is not None else None
    result = optimizer.optimize(done + usable, activities, rubric, pinned, manual, cost=cost, limit=limit)

    new = set(usable)
    recommended = sorted((x for x in result.assignments if x.activityId in new and x.points > 0),
                         key=lambda x: (-prio[x.activityId], -x.points, x.activityId))
    rec = {x.activityId for x in recommended}
    return ScenarioPlan(
        currentTotal=base.total,
        bestTotal=result.total,
        totalGain=round(result.total - base.total, 6),
        recommendedUpcoming=recommended,
        skippedUpcoming=[c.activityId for c in checks if c.activityId not in rec],
        upcomingChecks=checks,
        priorityCriteria=rank_criteria(done, activities, rubric, pinned, manual),
        scenarioResult=result,
    )
