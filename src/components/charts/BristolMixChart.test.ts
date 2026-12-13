import { describe, expect, it } from "vitest";
import { bristolBuckets } from "./BristolMixChart";
import { makeStoolLog } from "@/lib/testFixtures";

describe("bristolBuckets", () => {
  it("shares each bucket's readings by type and leaves out empty ones", () => {
    const logs = [
      makeStoolLog({ date: "2026-01-05", bristolScores: [1] }),
      makeStoolLog({ date: "2026-01-06", bristolScores: [1, 4] }),
      makeStoolLog({ date: "2026-01-20", bristolScores: [6] }),
    ];
    // 60 days → weekly buckets starting on Mondays.
    const buckets = bristolBuckets(logs, "2026-01-01", "2026-03-01");
    expect(buckets.map((b) => [b.start, b.kind, b.readings])).toEqual([
      ["2026-01-05", "week", 3],
      ["2026-01-19", "week", 1],
    ]);
    expect(buckets[0].shares.map(Math.round)).toEqual([67, 0, 0, 33, 0, 0, 0]);
    expect(buckets[1].shares[5]).toBe(100);
  });
});

describe("bristolBuckets with a set size", () => {
  it("groups by month when asked, even for a short window", () => {
    const logs = [makeStoolLog({ date: "2026-01-05", bristolScores: [1] }), makeStoolLog({ date: "2026-02-03", bristolScores: [4] })];
    expect(bristolBuckets(logs, "2026-01-01", "2026-02-28", "month").map((b) => [b.start, b.kind])).toEqual([
      ["2026-01-01", "month"],
      ["2026-02-01", "month"],
    ]);
  });
});
