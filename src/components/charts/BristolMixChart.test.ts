import { describe, expect, it } from "vitest";
import { bristolBuckets, bristolTrend, commonestType, curveThrough, heroBand } from "./BristolMixChart";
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

describe("commonestType / heroBand", () => {
  it("picks the most common shown type", () => {
    const shares = [50, 30, 0, 20, 0, 0, 0];
    expect(commonestType(shares, new Set())).toEqual({ type: 1, pct: 50 });
    expect(commonestType(shares, new Set([1]))).toEqual({ type: 2, pct: 30 });
    expect(commonestType(shares, new Set([1, 2, 4]))).toBeNull();
  });

  it("leads with normal, then hard, then loose", () => {
    expect(heroBand(new Set()).key).toBe("normal");
    expect(heroBand(new Set(["normal"])).key).toBe("hard");
    expect(heroBand(new Set(["normal", "hard"])).key).toBe("loose");
  });
});

describe("curveThrough", () => {
  it("never overshoots the points it passes through", () => {
    const pts = [
      { x: 0, y: 50 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
      { x: 30, y: 100 },
    ];
    const nums = curveThrough(pts)
      .split(/[C ,]/)
      .filter(Boolean)
      .map(Number);
    const ys = nums.filter((_, i) => i % 2 === 1);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(100);
  });
});

describe("bristolTrend", () => {
  const DAY = 86_400_000;
  it("follows the types and breaks across a stretch with nothing logged", () => {
    const pts = [0, 1, 2, 3, 4].map((d) => ({ t: d * DAY, type: 1 })).concat([96, 97, 98, 99, 100].map((d) => ({ t: d * DAY, type: 4 })));
    const runs = bristolTrend(pts, 0, 100 * DAY, 100);
    expect(runs).toHaveLength(2);
    expect(runs[0][0].v).toBeCloseTo(1);
    expect(runs[1][runs[1].length - 1].v).toBeCloseTo(4);
  });
});
