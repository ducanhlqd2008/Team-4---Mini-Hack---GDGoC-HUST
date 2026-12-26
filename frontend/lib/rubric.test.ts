import { expect, test } from "vitest";
import { allCriteria, buildRequest } from "./rubric";

test("buildRequest sends pins of selected activities only", () => {
  const req = buildRequest(new Set(["a", "b"]), { a: "III.1.b", c: "I.1.a", b: "" }, new Set(["V.3.g"]));
  expect(req).toEqual({ activityIds: ["a", "b"], pinned: [{ activityId: "a", criterionId: "III.1.b" }], manualCriteria: ["V.3.g"] });
});

test("allCriteria flattens categories and groups", () => {
  const c = { id: "x", cId: 1, name: "x", points: 3 };
  const rubric = { semester: "t", totalMax: 100, categories: [{ id: "K", name: "k", max: 5, groups: [{ id: "G", name: "g", max: 5, criteria: [c] }] }] };
  expect(allCriteria(rubric)).toEqual([c]);
});
