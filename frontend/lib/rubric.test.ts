import { expect, test } from "vitest";
import { activityCategories, allCriteria, buildRequest, categoryIndex, groupLabel, maxPoints, nextGrade, tabLabel, toggleManual, upcomingDate } from "./rubric";

test("buildRequest sends pins of selected activities only", () => {
  const req = buildRequest(new Set(["a", "b"]), { a: "III.1.b", c: "I.1.a", b: "" }, new Set(["V.3.g"]));
  expect(req).toEqual({ activityIds: ["a", "b"], pinned: [{ activityId: "a", criterionId: "III.1.b" }], manualCriteria: ["V.3.g"] });
});

test("allCriteria flattens categories and groups", () => {
  const c = { id: "x", cId: 1, name: "x", points: 3 };
  const rubric = { semester: "t", totalMax: 100, categories: [{ id: "K", name: "k", max: 5, groups: [{ id: "G", name: "g", max: 5, criteria: [c] }] }] };
  expect(allCriteria(rubric)).toEqual([c]);
});

const crit = (id: string, points: number) => ({ id, cId: 0, name: id, points });
const RUBRIC = {
  semester: "t",
  totalMax: 100,
  categories: [
    { id: "I", name: "i", max: 25, groups: [{ id: "I.1", name: "g", max: 15, criteria: [crit("I.1.a", 6)] }] },
    { id: "V", name: "v", max: 20, groups: [{ id: "V.3", name: "g", max: 15, criteria: [crit("V.3.g", 6), crit("V.3.h", 4)] }] },
  ],
  exclusive: [["V.3.g", "V.3.h"]],
  grades: [{ min: 90, name: "Xuất sắc" }, { min: 80, name: "Tốt" }, { min: 65, name: "Khá" }, { min: 0, name: "Kém" }],
};

test("activity categories and tab labels follow the rubric", () => {
  const act = { id: "a", name: "a", start: null, end: null, location: "", registerDeadline: null, criteriaIds: ["V.3.h", "x"], eligibility: "mapping" as const, unmappedCIds: [] };
  const index = categoryIndex(RUBRIC);
  expect([...activityCategories(act, index)]).toEqual(["V"]);
  expect(tabLabel(RUBRIC, "V")).toBe("TC2");
  expect(maxPoints(act, allCriteria(RUBRIC))).toBe(4);
});

test("ticking one exclusive level unticks the other", () => {
  const once = toggleManual(new Set(["V.3.h", "I.1.a"]), "V.3.g", RUBRIC);
  expect([...once].sort()).toEqual(["I.1.a", "V.3.g"]);
  expect([...toggleManual(once, "V.3.g", RUBRIC)]).toEqual(["I.1.a"]);
});

test("next grade and the points it needs", () => {
  expect(nextGrade(73, RUBRIC)).toEqual({ name: "Tốt", need: 7 });
  expect(nextGrade(95, RUBRIC)).toBeNull();
});

test("groups are labelled by category position", () => {
  expect(groupLabel(RUBRIC, "V.3")).toBe("2.3");
});

test("only only dated, not-yet-past activities are upcoming", () => {
    const a = { id: "1", name: "", start: "2026-01-01", end: null, location: "", registerDeadline: "2026-12-31T00:00:00+07:00", criteriaIds: [], eligibility: "mapping" as const, unmappedCIds: [] };
    const now = new Date("2026-12-26");
    expect(upcomingDate(a, now)?.getDate()).toBe(31);
    expect(upcomingDate({ ...a, registerDeadline: "2026-12-01" }, now)).toBeNull();
  expect(upcomingDate({ ...a, registerDeadline: null, start: null }, now)).toBeNull();
});
