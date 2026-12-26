"""Gemini effort estimates (1-5). AI never calculates points or picks a criterion."""
import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from functools import cache

import httpx
from pydantic import BaseModel, Field, ValidationError

import optimizer
from models import Activity, Pin, Rubric, Suggestion

# Gemini's OpenAI-compatible endpoint; free tier key from Google AI Studio.
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
# "-latest" alias so the default keeps working when Google retires a model version.
DEFAULT_MODEL = "gemini-flash-lite-latest"

PROMPT = (
    "Bạn ước lượng công sức để một sinh viên tham gia hoạt động sau, thang 1 (rất nhẹ) đến 5 (rất nặng). "
    'Chỉ trả về JSON: {"effort": <1-5>, "reason": "<một câu tiếng Việt>"}.'
)


class Effort(BaseModel):
    effort: int = Field(ge=1, le=5)
    reason: str


@cache
def _estimate(name: str, start: str | None, end: str | None, location: str) -> Effort | None:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        return None
    try:
        r = httpx.post(
            GEMINI_URL,
            headers={"Authorization": f"Bearer {key}"},
            json={
                "model": os.getenv("GEMINI_MODEL") or DEFAULT_MODEL,
                "messages": [
                    {"role": "system", "content": PROMPT},
                    {"role": "user", "content": json.dumps({"name": name, "start": start, "end": end, "location": location}, ensure_ascii=False)},
                ],
                "response_format": {"type": "json_object"},
            },
            timeout=10,
        )
        r.raise_for_status()
        return Effort.model_validate_json(r.json()["choices"][0]["message"]["content"])
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError, ValidationError):
        return None


def estimate(a: Activity) -> Effort | None:
    return _estimate(a.name, a.start, a.end, a.location)


def _open(a: Activity, now: datetime) -> bool:
    try:
        return a.registerDeadline is None or datetime.fromisoformat(a.registerDeadline) >= now
    except ValueError:
        return False


def suggest(
    selected: list[str],
    activities: list[Activity],
    rubric: Rubric,
    pinned: list[Pin] = (),
    manual: list[str] = (),
    estimate=estimate,
    now: datetime | None = None,
    limit: int = 10,
) -> list[Suggestion]:
    """Open activities ranked by points they would still add under the caps, per unit of effort."""
    now = now or datetime.now(timezone.utc)
    pinned, manual = list(pinned), list(manual)
    base = optimizer.optimize(selected, activities, rubric, pinned, manual).total
    chosen = set(selected) | {p.activityId for p in pinned}
    gains = []
    for a in activities:
        if a.id in chosen or not a.criteriaIds or not _open(a, now):
            continue
        r = optimizer.optimize(selected + [a.id], activities, rubric, pinned, manual)
        gain = r.total - base
        if gain > 1e-6:
            cid = next((x.criterionId for x in r.assignments if x.activityId == a.id), None)
            gains.append((round(gain, 6), a, cid))
    gains.sort(key=lambda g: (-g[0], g[1].id))
    top = gains[:limit]
    with ThreadPoolExecutor(max_workers=5) as pool:
        efforts = list(pool.map(lambda g: estimate(g[1]), top))
    out = [
        Suggestion(activityId=a.id, gain=g, criterionId=cid, effort=e.effort if e else None, reason=e.reason if e else None)
        for (g, a, cid), e in zip(top, efforts)
    ]
    # Rated ones by gain per effort first; unrated ("Chưa đánh giá") after, by gain.
    return sorted(out, key=lambda s: (s.effort is None, -(s.gain / s.effort) if s.effort else -s.gain, s.activityId))
