import { afterEach, expect, test, vi } from "vitest";
import { optimize } from "./api";

afterEach(() => vi.unstubAllGlobals());

test("optimize POSTs ids and returns the result", async () => {
  const result = { total: 5, assignments: [], sections: [], unused: [] };
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
  vi.stubGlobal("fetch", fetchMock);
  expect(await optimize(["1"])).toEqual(result);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("http://localhost:8000/optimize");
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body)).toEqual({ activityIds: ["1"] });
});

test("optimize throws on HTTP error", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
  await expect(optimize([])).rejects.toThrow("500");
});
