import type { Criterion, OptimizeRequest, Rubric } from "./types";

export const allCriteria = (rubric: Rubric): Criterion[] =>
  rubric.categories.flatMap((c) => c.groups.flatMap((g) => g.criteria));

// Only pins of selected activities are sent; unpinned activities are left to the optimizer.
export const buildRequest = (selected: Set<string>, pins: Record<string, string>, manual: Set<string>): OptimizeRequest => ({
  activityIds: [...selected],
  pinned: Object.entries(pins)
    .filter(([activityId, criterionId]) => selected.has(activityId) && criterionId)
    .map(([activityId, criterionId]) => ({ activityId, criterionId })),
  manualCriteria: [...manual],
});
