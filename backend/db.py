import json
import os
import re
from datetime import datetime, timedelta, timezone
from functools import cache
from html import unescape
from pathlib import Path

from models import Activity, Rubric, Student

DATA = Path(__file__).parent / "data"
# Criteria are versioned static data keyed by semester: data/criteria-<semester>.json and
# data/activities-<semester>.json (iCTSV AId -> eligible criteria). Never stored in Firestore.
SEMESTER = os.getenv("SEMESTER", "2026.1")


def demo_mode() -> bool:
    return os.getenv("DEMO_MODE", "").lower() == "true"


def _load(name: str):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


@cache
def _firestore():
    import firebase_admin
    from firebase_admin import credentials, firestore

    raw = os.getenv("FIREBASE_KEY")
    key = Path(__file__).parent / "key.json"
    if raw:
        cred = credentials.Certificate(json.loads(raw))
    elif key.exists():
        cred = credentials.Certificate(str(key))
    else:
        cred = credentials.ApplicationDefault()  # Cloud Run: the service account, no key file
    return firestore.client(firebase_admin.initialize_app(cred))


def _semester_file(kind: str, semester: str) -> str:
    return f"{kind}-{semester.replace('.', '-')}.json"


# TODO: verify group V.1 max on iCTSV: this data says 6, another source says 10.
@cache
def get_rubric(semester: str = SEMESTER) -> Rubric:
    return Rubric(**_load(_semester_file("criteria", semester)))


@cache
def get_mapping(semester: str = SEMESTER) -> dict[str, tuple[str, list[str]]]:
    """iCTSV AId -> (title, eligible criterion ids) for the semester."""
    return {str(a["aId"]): (a["title"], a["criteriaIds"]) for a in _load(_semester_file("activities", semester))}


def _criteria_lst(raw) -> list:
    """iCTSV CriteriaLst as a list; iCTSV sometimes sends it as a JSON string or ""."""
    if isinstance(raw, str):
        try:
            raw = json.loads(raw) if raw.strip() else []
        except ValueError:
            return []
    return raw if isinstance(raw, list) else []


def _normalize_ctsv_datetime(raw: object, field: str, aid: str) -> str | None:
    if raw is None or raw == "":
        return None
    if not isinstance(raw, str):
        raise ValueError(f"activity {aid} has invalid {field}")
    try:
        value = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError(f"activity {aid} has invalid {field}") from exc
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone(timedelta(hours=7)))
    return value.isoformat()


def _normalize_ctsv_description(raw: object, aid: str) -> str:
    if raw is None:
        return ""
    if not isinstance(raw, str):
        raise ValueError(f"activity {aid} has invalid ADesc")
    text = unescape(re.sub(r"<[^>]*>", " ", raw))
    return re.sub(r"\s+", " ", text).strip()


def normalize_ctsv_activity(raw: dict) -> dict:
    """Map one published iCTSV activity to the local catalog schema."""
    source_id = raw.get("AId")
    if isinstance(source_id, bool) or not isinstance(source_id, (int, str)):
        raise ValueError("published activity is missing AId")
    aid = str(source_id).strip()
    if not aid:
        raise ValueError("published activity has empty AId")
    name = raw.get("AName")
    if not isinstance(name, str) or not name.strip():
        raise ValueError(f"activity {aid} is missing AName")

    location = raw.get("APlace")
    if location is not None and not isinstance(location, str):
        raise ValueError(f"activity {aid} has invalid APlace")

    raw_criteria = raw.get("ACriteriaLst")
    if raw_criteria is None or raw_criteria == "":
        raw_criteria = []
    elif isinstance(raw_criteria, str):
        try:
            raw_criteria = json.loads(raw_criteria)
        except json.JSONDecodeError as exc:
            raise ValueError(f"activity {aid} has invalid ACriteriaLst JSON") from exc
    if not isinstance(raw_criteria, list):
        raise ValueError(f"activity {aid} has invalid ACriteriaLst")

    criteria = []
    for index, item in enumerate(raw_criteria):
        if not isinstance(item, dict):
            raise ValueError(f"activity {aid} has invalid ACriteriaLst item {index}")
        cid = item.get("CId")
        if isinstance(cid, bool) or not isinstance(cid, (int, str)):
            raise ValueError(f"activity {aid} has invalid CId at item {index}")
        try:
            criteria.append({"CId": int(cid)})
        except ValueError as exc:
            raise ValueError(f"activity {aid} has invalid CId at item {index}") from exc

    return {
        "id": aid,
        "name": name.strip(),
        "start": _normalize_ctsv_datetime(raw.get("StartTime"), "StartTime", aid),
        "end": _normalize_ctsv_datetime(raw.get("FinishTime"), "FinishTime", aid),
        "location": location.strip() if location else "",
        "registerDeadline": _normalize_ctsv_datetime(raw.get("Deadline"), "Deadline", aid),
        "description": _normalize_ctsv_description(raw.get("ADesc"), aid),
        "CriteriaLst": criteria,
    }


def resolve_criteria(criteria_lst, aid: str, rubric: Rubric, mapping: dict) -> tuple[list[str], str, list[int]]:
    """Eligible criteria for one activity: (criterion ids, source, unmapped CIds).

    Order: a. live iCTSV CriteriaLst[].CId matched on cId; b. the semester mapping on aId;
    c. "unknown" (the student picks). Never guessed. CIds outside the rubric are returned as unmapped."""
    by_cid = {c.cId: c.id for _, _, c in rubric.walk()}
    cids = []
    for item in _criteria_lst(criteria_lst):
        try:
            cids.append(int(item["CId"]))
        except (TypeError, KeyError, ValueError):
            continue
    live = sorted({by_cid[c] for c in cids if c in by_cid})
    unmapped = sorted({c for c in cids if c not in by_cid})
    if live:
        return live, "ictsv", unmapped
    if aid in mapping:
        return list(mapping[aid][1]), "mapping", unmapped
    return [], "unknown", unmapped


_PLAIN_FIELDS = ("name", "start", "end", "location", "registerDeadline", "description")


# Cached for the process lifetime: a full load costs ~1 read per activity.
@cache
def get_activities() -> tuple[Activity, ...]:
    if demo_mode():
        raws = _load("activities.json")
    else:
        # shortcut: assumes Firestore docs use our field names; map real names here once a record is inspected.
        raws = [{"id": d.id, **d.to_dict()} for d in _firestore().collection("activities").stream()]
    rubric, mapping = get_rubric(), get_mapping()
    out = []
    for r in raws:
        aid = str(r["id"])
        ids, source, unmapped = resolve_criteria(r.get("CriteriaLst"), aid, rubric, mapping)
        plain = {k: r[k] for k in _PLAIN_FIELDS if r.get(k) is not None}
        out.append(Activity(id=aid, **plain, criteriaIds=ids, eligibility=source, unmappedCIds=unmapped))
    # Semester activities missing from the catalog are added by their mapping title.
    seen = {a.id for a in out}
    out += [
        Activity(id=aid, name=title.strip(), criteriaIds=list(ids), eligibility="mapping")
        for aid, (title, ids) in mapping.items()
        if aid not in seen
    ]
    if demo_mode() and os.getenv("DEMO_FULL_CATALOG", "").lower() != "true":
        # The demo shows a short, hand-picked list (data/demo.json) so it fits one page.
        keep = set(_load("demo.json")["activityIds"])
        out = [a for a in out if a.id in keep]
    # Activities with known criteria first; stable sort keeps the catalog order (newest first) inside each part.
    return tuple(sorted(out, key=lambda a: a.eligibility == "unknown"))


# Mock student only: never real student data.
def get_student() -> Student:
    return Student(**_load("student.json"))
