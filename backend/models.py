from pydantic import BaseModel


class Option(BaseModel):
    criterionId: str
    points: float


class Activity(BaseModel):
    id: str
    name: str
    start: str | None = None
    end: str | None = None
    location: str = ""
    registerDeadline: str | None = None
    options: list[Option] = []


class Section(BaseModel):
    id: str
    name: str
    cap: float


class Criterion(BaseModel):
    id: str
    sectionId: str
    name: str
    cap: float


class CriteriaResponse(BaseModel):
    sections: list[Section]
    criteria: list[Criterion]
    isPlaceholder: bool = False


class OptimizeRequest(BaseModel):
    activityIds: list[str]


class Assignment(BaseModel):
    activityId: str
    criterionId: str
    points: float


class SectionResult(BaseModel):
    id: str
    name: str
    earned: float
    cap: float


class OptimizeResult(BaseModel):
    total: float
    assignments: list[Assignment]
    sections: list[SectionResult]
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
    effort: int | None = None
    reason: str | None = None
