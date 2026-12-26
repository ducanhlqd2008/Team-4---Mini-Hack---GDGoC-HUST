// Mirrors backend/models.py
export type Eligibility = "ictsv" | "mapping" | "unknown";
export type Activity = {
  id: string;
  name: string;
  start: string | null;
  end: string | null;
  location: string;
  registerDeadline: string | null;
  criteriaIds: string[];
  eligibility: Eligibility;
  unmappedCIds: number[]; // iCTSV CIds outside this rubric (another rubric or penalties)
};
export type Criterion = { id: string; cId: number; name: string; points: number };
export type Group = { id: string; name: string; max: number; criteria: Criterion[] };
export type Category = { id: string; name: string; max: number; groups: Group[] };
// exclusive: alternative levels of one task (e.g. V.3.g / V.3.h); at most one per set counts.
export type Grade = { min: number; name: string };
export type Rubric = { semester: string; totalMax: number; categories: Category[]; exclusive?: string[][]; grades?: Grade[]; manual?: string[] };
export type Pin = { activityId: string; criterionId: string };
export type OptimizeRequest = { activityIds: string[]; pinned: Pin[]; manualCriteria: string[] };
export type Assignment = { activityId: string | null; criterionId: string; points: number }; // null: marked by hand
export type GroupResult = { id: string; name: string; earned: number; max: number };
export type CategoryResult = GroupResult & { groups: GroupResult[] };
export type OptimizeResult = {
  total: number;
  grade?: string | null; // xếp loại, e.g. "Khá"
  assignments: Assignment[];
  categories: CategoryResult[];
  unused: string[];
};
export type Student = {
  id: string;
  name: string;
  completedActivityIds: string[];
  ownAssignments: Assignment[];
  ownTotal: number;
};
export type Suggestion = { activityId: string; gain: number; criterionId?: string | null; effort: number | null; reason: string | null };
