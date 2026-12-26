from typing import Iterator, Literal

from pydantic import BaseModel, model_validator

# Where an activity's eligible criteria came from (see db.resolve_criteria).
Eligibility = Literal["ictsv", "mapping", "unknown"]


class Activity(BaseModel):
    id: str
    name: str
    start: str | None = None
    end: str | None = None
    location: str = ""
    registerDeadline: str | None = None
    criteriaIds: list[str] = []
    eligibility: Eligibility = "unknown"
    unmappedCIds: list[int] = []  # iCTSV CIds outside this rubric (another rubric or penalties)


class Criterion(BaseModel):
    id: str  # our code, e.g. "III.1.b"
    cId: int  # iCTSV CId
    name: str
    points: float


class Group(BaseModel):
    id: str
    name: str
    max: float
    criteria: list[Criterion]


class Category(BaseModel):
    id: str
    name: str
    max: float
    groups: list[Group]


class Grade(BaseModel):
    min: float  # lowest total for this grade
    name: str  # e.g. "Khá"


class Rubric(BaseModel):
    semester: str
    totalMax: float
    categories: list[Category]
    # Alternative levels of one task (e.g. "xuất sắc" / "tốt" / "hoàn thành"): at most one per set counts.
    exclusive: list[list[str]] = []
    grades: list[Grade] = []  # xếp loại rèn luyện, any order; empty = no grade shown
    # Criteria no iCTSV activity maps to (GPA, certificates, awards): the student ticks them. Empty = all.
    manual: list[str] = []

    @model_validator(mode="after")
    def _known_exclusive(self):
        known = {c.id for _, _, c in self.walk()}
        if bad := ({cid for s in self.exclusive for cid in s} | set(self.manual)) - known:
            raise ValueError(f"exclusive or manual names unknown criteria {sorted(bad)}")
        return self

    def walk(self) -> Iterator[tuple[Category, Group, Criterion]]:
        for cat in self.categories:
            for g in cat.groups:
                for c in g.criteria:
                    yield cat, g, c


class Pin(BaseModel):
    activityId: str
    criterionId: str


class OptimizeRequest(BaseModel):
    activityIds: list[str]
    pinned: list[Pin] = []  # user-chosen criterion per activity; always respected
    manualCriteria: list[str] = []  # criteria achieved without an activity (GPA, certificates, awards)


class Assignment(BaseModel):
    activityId: str | None  # None: criterion marked by hand
    criterionId: str
    points: float


class GroupResult(BaseModel):
    id: str
    name: str
    earned: float
    max: float


class CategoryResult(BaseModel):
    id: str
    name: str
    earned: float
    max: float
    groups: list[GroupResult]


class OptimizeResult(BaseModel):
    total: float
    grade: str | None = None  # xếp loại for the total, from rubric.grades
    assignments: list[Assignment]
    categories: list[CategoryResult]
    unused: list[str]


class Student(BaseModel):
    id: str
    name: str
    completedActivityIds: list[str]
    ownAssignments: list[Assignment] = []
    ownTotal: float = 0


class Suggestion(BaseModel):
    activityId: str
    gain: float
    criterionId: str | None = None  # where the optimizer would count it
    effort: int | None = None
    reason: str | None = None
