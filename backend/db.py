import json
import os
from functools import cache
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


_PLAIN_FIELDS = ("name", "start", "end", "location", "registerDeadline")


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
        demo = _load("demo.json")
        keep, names = set(demo["activityIds"]), demo.get("names", {})
        out = [a.model_copy(update={"name": names[a.id]}) if a.id in names else a for a in out if a.id in keep]
    # Activities with known criteria first; stable sort keeps the catalog order (newest first) inside each part.
    return tuple(sorted(out, key=lambda a: a.eligibility == "unknown"))


# Mock student only: never real student data.
def get_student() -> Student:
    return Student(**_load("student.json"))
