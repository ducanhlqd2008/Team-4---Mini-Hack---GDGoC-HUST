import json
import os
from functools import cache
from pathlib import Path

from models import Activity, CriteriaResponse, Student

DATA = Path(__file__).parent / "data"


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


# Cached for the process lifetime: a full load costs ~1 read per activity.
@cache
def get_activities() -> tuple[Activity, ...]:
    if demo_mode():
        return tuple(Activity(**a) for a in _load("activities.json"))
    # shortcut: assumes Firestore docs already match Activity; map real field names here in Phase 3.
    docs = _firestore().collection("activities").stream()
    return tuple(Activity(**{"id": d.id, **d.to_dict()}) for d in docs)


# Caps live only in criteria.json, never in Firestore.
@cache
def get_criteria() -> CriteriaResponse:
    return CriteriaResponse(**_load("criteria.json"))


# Mock student only: never real student data.
def get_student() -> Student:
    return Student(**_load("student.json"))
