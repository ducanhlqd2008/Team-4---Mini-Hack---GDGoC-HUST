import db
from models import Rubric

RUBRIC = db.get_rubric("2026.1")
MAPPING = db.get_mapping("2026.1")


def test_rubric_shape():
    assert RUBRIC.semester == "2026.1" and RUBRIC.totalMax == 100
    assert len(RUBRIC.categories) == 5
    assert sum(len(cat.groups) for cat in RUBRIC.categories) == 13
    crits = [c for _, _, c in RUBRIC.walk()]
    assert len(crits) == 58
    assert len({c.id for c in crits}) == 58 and len({c.cId for c in crits}) == 58
    assert {c.cId for c in crits} == set(range(114, 172))


def test_every_mapped_criterion_exists():
    ids = {c.id for _, _, c in RUBRIC.walk()}
    assert len(MAPPING) == 197
    assert all(cid in ids for _, crits in MAPPING.values() for cid in crits)


def test_resolve_prefers_live_ictsv_cids():
    ids, source, unmapped = db.resolve_criteria([{"CId": 134}, {"CId": 999}], "16078", RUBRIC, MAPPING)
    assert (ids, source, unmapped) == (["III.1.b"], "ictsv", [999])


def test_resolve_falls_back_to_mapping_then_unknown():
    assert db.resolve_criteria(None, "16078", RUBRIC, MAPPING) == (["III.1.b", "III.2.e"], "mapping", [])
    assert db.resolve_criteria("", "1", RUBRIC, MAPPING) == ([], "unknown", [])


def test_out_of_rubric_cids_stay_visible():
    # Only penalty / other-rubric CIds: not used as criteria, but kept as unmapped.
    assert db.resolve_criteria('[{"CId": 50}]', "1", RUBRIC, MAPPING) == ([], "unknown", [50])


def test_semester_file_naming():
    assert db._semester_file("criteria", "2026.1") == "criteria-2026-1.json"
    assert isinstance(db.get_rubric("2026.1"), Rubric)
