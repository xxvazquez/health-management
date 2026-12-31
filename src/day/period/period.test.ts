import { expect, it } from "vitest";
import { latestOf } from "./usePeriod";

it("finds the latest period, also with one day left out", () => {
  expect(latestOf(new Set())).toBeNull();
  expect(latestOf(new Set(["2026-02-28", "2026-03-01", "2026-03-03", "2026-02-02"]))).toEqual(["2026-02-28", "2026-03-03"]);
  expect(latestOf(new Set(["2026-03-01", "2026-03-04"]))).toEqual(["2026-03-04", "2026-03-04"]);
});
