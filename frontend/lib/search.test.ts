import { expect, test } from "vitest";
import { matches } from "./search";

test("search ignores case and Vietnamese diacritics", () => {
  expect(matches("Hội thảo hướng nghiệp", "hoi thao")).toBe(true);
  expect(matches("Đại Cồ Việt", "dai co")).toBe(true);
  expect(matches("Tình nguyện", "thể thao")).toBe(false);
});
