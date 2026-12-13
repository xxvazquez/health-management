import { describe, expect, it } from "vitest";
import { bristolBuckets, commonestType, typeColor } from "./BristolCharts";
import { makeStoolLog } from "@/lib/testFixtures";

describe("bristolBuckets", () => {
  it("shares each bucket's movements by type and leaves out empty ones", () => {
    const logs = [
      makeStoolLog({ date: "2026-01-05", bristolScores: [1] }),
      makeStoolLog({ date: "2026-01-06", bristolScores: [1] }),
      makeStoolLog({ date: "2026-01-07", bristolScores: [4] }),
      makeStoolLog({ date: "2026-01-20", bristolScores: [6] }),
    ];
    // 60 days → weekly buckets starting on Mondays.
    const buckets = bristolBuckets(logs, "2026-01-01", "2026-03-01");
    expect(buckets.map((b) => [b.start, b.kind, b.movements, b.thin])).toEqual([
      ["2026-01-05", "week", 3, false],
      ["2026-01-19", "week", 1, true],
    ]);
    expect(buckets[0].shares.map(Math.round)).toEqual([67, 0, 0, 33, 0, 0, 0]);
    expect(buckets[1].shares[5]).toBe(100);
    expect([buckets[0].low, buckets[0].usual, buckets[0].high]).toEqual([1, 1, 4]);
  });

  it("takes each movement's averaged type for its range", () => {
    const logs = [makeStoolLog({ date: "2026-01-05", bristolScores: [1, 4] }), makeStoolLog({ date: "2026-01-06", bristolScores: [6, 7] })];
    const [b] = bristolBuckets(logs, "2026-01-01", "2026-03-01");
    expect([b.low, b.usual, b.high]).toEqual([3, 3, 6]);
  });

  it("marks buckets the range cuts short", () => {
    const logs = [makeStoolLog({ date: "2026-01-02" }), makeStoolLog({ date: "2026-02-10" })];
    const buckets = bristolBuckets(logs, "2026-01-02", "2026-02-15", "month");
    expect(buckets.map((b) => [b.start, b.complete])).toEqual([
      ["2026-01-02", false],
      ["2026-02-01", false],
    ]);
    expect(bristolBuckets(logs, "2026-01-01", "2026-01-31", "month")[0].complete).toBe(true);
  });
});

describe("commonestType / typeColor", () => {
  it("picks the most common type", () => {
    expect(commonestType([50, 30, 0, 20, 0, 0, 0])).toEqual({ type: 1, pct: 50 });
    expect(commonestType([0, 0, 0, 0, 0, 0, 0])).toBeNull();
  });

  it("colours below normal blue, normal green and above red", () => {
    expect(typeColor(2)).toBe("var(--series-2)");
    expect(typeColor(3)).toBe("var(--status-good)");
    expect(typeColor(4)).toBe("var(--status-good)");
    expect(typeColor(5)).toBe("var(--status-critical)");
  });
});
