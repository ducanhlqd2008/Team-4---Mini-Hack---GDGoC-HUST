// Mirrors backend/models.py
export type Option = { criterionId: string; points: number };
export type Activity = {
  id: string;
  name: string;
  start: string | null;
  end: string | null;
  location: string;
  registerDeadline: string | null;
  options: Option[];
};
export type Section = { id: string; name: string; cap: number };
export type Criterion = { id: string; sectionId: string; name: string; cap: number };
export type CriteriaResponse = { sections: Section[]; criteria: Criterion[]; isPlaceholder: boolean };
export type OptimizeRequest = { activityIds: string[] };
export type Assignment = { activityId: string; criterionId: string; points: number };
export type SectionResult = { id: string; name: string; earned: number; cap: number };
export type OptimizeResult = {
  total: number;
  assignments: Assignment[];
  sections: SectionResult[];
  unused: string[];
};
export type Student = {
  id: string;
  name: string;
  completedActivityIds: string[];
  ownAssignments: Assignment[];
  ownTotal: number;
};
export type Suggestion = { activityId: string; gain: number; effort: number | null; reason: string | null };
