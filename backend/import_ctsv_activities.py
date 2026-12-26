import argparse
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

import httpx

import db

API_URL = "https://ctsv.hust.edu.vn/api-t/Activity/GetPublishActivity"
OUTPUT = db.DATA / "activities.json"


def process_response(payload: object) -> list[dict]:
    if not isinstance(payload, dict):
        raise ValueError("iCTSV response must be a JSON object")
    if payload.get("RespCode") != 0:
        raise ValueError(f"iCTSV returned RespCode={payload.get('RespCode')!r}")
    records = payload.get("Activities")
    if not isinstance(records, list) or not records:
        raise ValueError("iCTSV response has no Activities")

    activities = []
    seen = set()
    for index, record in enumerate(records):
        if not isinstance(record, dict):
            raise ValueError(f"iCTSV activity {index} is not an object")
        activity = db.normalize_ctsv_activity(record)
        if activity["id"] in seen:
            raise ValueError(f"duplicate iCTSV AId {activity['id']}")
        seen.add(activity["id"])
        activities.append(activity)
    return activities


def fetch_activities() -> list[dict]:
    response = httpx.post(API_URL, json={}, timeout=30)
    response.raise_for_status()
    return process_response(response.json())


def write_snapshot(path: Path, activities: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False) as stream:
            temporary = Path(stream.name)
            json.dump(activities, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
        temporary.replace(path)
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()


def main() -> int:
    parser = argparse.ArgumentParser(description="Import the public iCTSV activity catalog.")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--dry-run", action="store_true", help="Fetch and validate without writing a file.")
    args = parser.parse_args()

    activities = fetch_activities()
    rubric = db.get_rubric()
    mapping = db.get_mapping()
    known = sum(
        bool(db.resolve_criteria(activity["CriteriaLst"], activity["id"], rubric, mapping)[0])
        for activity in activities
    )
    imported_ids = {activity["id"] for activity in activities}
    mapping_only = len(set(mapping) - imported_ids)
    if not args.dry_run:
        write_snapshot(args.output, activities)
    action = "Would write" if args.dry_run else "Wrote"
    print(
        f"{action} {len(activities)} activities to {args.output}; "
        f"{known} imported activities have known criteria, {len(activities) - known} need mapping; "
        f"{mapping_only} mapping-only activities are absent from this response."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
