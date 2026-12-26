import { afterEach, expect, test, vi } from "vitest";
import { optimize } from "./api";

afterEach(() => vi.unstubAllGlobals());

test("optimize POSTs the request and returns the result", async () => {
  const result = { total: 5, assignments: [], categories: [], unused: [] };
  const req = { activityIds: ["1"], pinned: [{ activityId: "1", criterionId: "III.1.b" }], manualCriteria: ["V.3.g"] };
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
  vi.stubGlobal("fetch", fetchMock);
  expect(await optimize(req)).toEqual(result);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("http://localhost:8000/optimize");
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body)).toEqual(req);
});

test("optimize throws on HTTP error", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
  await expect(optimize({ activityIds: [], pinned: [], manualCriteria: [] })).rejects.toThrow("500");
});
