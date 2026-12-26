import type { Activity, Category, Criterion, OptimizeRequest, Rubric } from "./types";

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

// Category (I–V) of each criterion id.
export const categoryIndex = (rubric: Rubric): Map<string, Category> =>
  new Map(rubric.categories.flatMap((cat) => cat.groups.flatMap((g) => g.criteria.map((c) => [c.id, cat] as const))));

// Short tab label used by the design: TC1…TC5 in rubric order.
export const tabLabel = (rubric: Rubric, categoryId: string) => `TC${rubric.categories.findIndex((c) => c.id === categoryId) + 1}`;

// Categories an activity can count toward (empty when its criteria are unknown).
export const activityCategories = (activity: Activity, index: Map<string, Category>): Set<string> =>
  new Set(activity.criteriaIds.flatMap((id) => (index.has(id) ? [index.get(id)!.id] : [])));

// Highest points an activity could add on its own, before caps and duplicates.
export const maxPoints = (activity: Activity, criteria: Criterion[]) =>
  Math.max(0, ...criteria.filter((c) => activity.criteriaIds.includes(c.id)).map((c) => c.points));

// Ticking one level of an exclusive set (e.g. V.3.g / V.3.h) unticks the other levels.
export const toggleManual = (marked: Set<string>, id: string, rubric: Rubric): Set<string> => {
  const next = new Set(marked);
  if (next.delete(id)) return next;
  for (const set of rubric.exclusive ?? []) if (set.includes(id)) set.forEach((other) => next.delete(other));
  next.add(id);
  return next;
};

// The next grade above the total, and how many points it needs.
export const nextGrade = (total: number, rubric: Rubric): { name: string; need: number } | null => {
  const above = (rubric.grades ?? []).filter((g) => g.min > total).sort((a, b) => a.min - b.min)[0];
  return above ? { name: above.name, need: Math.round((above.min - total) * 100) / 100 } : null;
};

// Display code of a group, e.g. "I.2" → "1.2" (category position + group number).
export const groupLabel = (rubric: Rubric, groupId: string) => {
  const [cat, n] = groupId.split(".");
  return `${rubric.categories.findIndex((c) => c.id === cat) + 1}.${n}`;
};

// Activity still to come: its registration deadline (else end, else start) is not past. Undated = not upcoming.
export const upcomingDate = (activity: Activity, now: Date): Date | null => {
  const raw = activity.registerDeadline ?? activity.end ?? activity.start;
  const d = raw ? new Date(raw) : null;
  return d && !Number.isNaN(d.getTime()) && d >= now ? d : null;
};
