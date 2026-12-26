from typing import Annotated, Iterator, Literal

from pydantic import BaseModel, Field, model_validator

# Request size caps: the catalog has ~600 activities and the rubric 58 criteria; anything bigger is abuse.
Ids = Annotated[list[str], Field(max_length=1000)]
Few = Annotated[list[str], Field(max_length=100)]

# Where an activity's eligible criteria came from (see db.resolve_criteria).
Eligibility = Literal["ictsv", "mapping", "unknown"]


class Activity(BaseModel):
    id: str
    name: str
    description: str | None = None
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
    activityIds: Ids
    pinned: Annotated[list[Pin], Field(max_length=1000)] = []  # user-chosen criterion per activity; always respected
    manualCriteria: Few = []  # criteria achieved without an activity (GPA, certificates, awards)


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


class ActivityMove(BaseModel):
    """A completed activity the planner moves to another criterion to make room for a new one."""
    activityId: str
    fromCriterionId: str
    toCriterionId: str | None = None  # None: no longer counted


class PriorityWeights(BaseModel):
    """Weights of the four ranking signals for new activities (points > deadline > online > duration)."""
    points: float = 0.45
    deadline: float = 0.25
    online: float = 0.15
    duration: float = 0.15


class PriorityBreakdown(BaseModel):
    """Each ranking signal on a 0..1 scale, to explain the priority score."""
    pointsScore: float
    deadlineScore: float
    onlineScore: float
    durationScore: float


ActivityMode = Literal["online", "hybrid", "offline"]
UpcomingStatus = Literal["available", "partial", "duplicate", "expired", "unknown"]


class UpcomingCheck(BaseModel):
    """One not-yet-done activity: does it add points, and how urgent is it."""
    activityId: str
    status: UpcomingStatus  # unknown: no eligible criteria, the student must pick one
    isDuplicate: bool  # adds nothing on top of the completed activities
    isExpired: bool = False
    gain: float
    maxOptionPoints: float  # best points among its eligible criteria, before caps
    assignedCriterionId: str | None = None
    moves: list[ActivityMove] = []
    mode: ActivityMode = "offline"
    durationHours: float = 2.0
    hoursUntilDeadline: float | None = None
    priorityScore: float = 0.0  # 0..100, higher = do it first
    priorityBreakdown: PriorityBreakdown | None = None
    reason: str


class PriorityCriterion(BaseModel):
    """A criterion not yet achieved, with the points it would still add under the caps."""
    criterionId: str
    groupId: str
    categoryId: str
    name: str
    points: float
    potentialGain: float
    groupRemaining: float


class ScenarioRequest(BaseModel):
    completedActivityIds: Ids
    upcomingActivityIds: Ids | None = None  # None: every activity with eligible criteria
    maxNew: int | None = None
    weights: PriorityWeights | None = None
    includeExpired: bool = False
    pinned: Annotated[list[Pin], Field(max_length=1000)] = []  # applies to completed activities
    manualCriteria: Few = []


class ScenarioPlan(BaseModel):
    currentTotal: float
    bestTotal: float
    totalGain: float
    recommendedUpcoming: list[Assignment]  # in the order to do them
    skippedUpcoming: list[str]
    upcomingChecks: list[UpcomingCheck]
    priorityCriteria: list[PriorityCriterion]
    scenarioResult: OptimizeResult
