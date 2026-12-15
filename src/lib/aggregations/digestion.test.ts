import { describe, expect, it } from "vitest";
import {
  averageTimeOnToiletMinutes,
  bristolAssessedDates,
  movementType,
  bristolTypeDates,
  digestiveSymptomDays,
  digestiveSymptomDetail,
  hygieneDistribution,
  stoolColorDistribution,
  movementSummary,
  bandSharesByPhase,
  normalPhaseExtremes,
  bandSplit,
  typeShares,
  stoolRegularity,
  usualStoolTime,
  stoolSizeDistribution,
  timeOfDay,
  withMovementStats,
} from "./digestion";
import { makeEvent, makeStoolLog } from "@/lib/testFixtures";

describe("bristolAssessedDates", () => {
  it("returns every logged date", () => {
    const logs = [makeStoolLog({ date: "2026-01-01" }), makeStoolLog({ date: "2026-01-02", bristolScores: [2] })];
    expect(bristolAssessedDates(logs)).toEqual(new Set(["2026-01-01", "2026-01-02"]));
  });
});

describe("movementType / bristolTypeDates", () => {
  it("averages a movement's types, a half rounded toward normal", () => {
    expect(movementType([4])).toBe(4);
    expect(movementType([1, 4])).toBe(3);
    expect(movementType([1, 2])).toBe(2);
    expect(movementType([4, 5])).toBe(4);
    expect(movementType([6, 7])).toBe(6);
    expect(movementType([1, 7])).toBe(4);
    expect(movementType([])).toBeNull();
  });

  it("matches a date by each movement's averaged type", () => {
    const logs = [makeStoolLog({ date: "2026-01-01", bristolScores: [1, 4] }), makeStoolLog({ date: "2026-01-02", bristolScores: [] })];
    expect(bristolTypeDates(logs, [3, 4])).toEqual(new Set(["2026-01-01"]));
    expect(bristolTypeDates(logs, [1, 2])).toEqual(new Set());
  });
});

describe("stoolColorDistribution / hygieneDistribution", () => {
  it("excludes entries with no color / hygiene set", () => {
    const logs = [makeStoolLog({ color: null, hygiene: [] })];
    expect(stoolColorDistribution(logs)).toEqual([]);
    expect(hygieneDistribution(logs)).toEqual([]);
  });

  it("distributes by the set value", () => {
    const logs = [makeStoolLog({ color: "Brown" }), makeStoolLog({ color: "Brown" }), makeStoolLog({ color: "Green" })];
    const dist = stoolColorDistribution(logs);
    expect(dist[0]).toMatchObject({ label: "Brown", count: 2, sharePct: 66.7 });
  });

  it("counts each hygiene value of a multi-value entry", () => {
    const logs = [
      makeStoolLog({ hygiene: ["Dirty", "Water and soap"] }),
      makeStoolLog({ hygiene: ["Dirty"] }),
    ];
    const dist = hygieneDistribution(logs);
    expect(dist.find((d) => d.label === "Dirty")).toMatchObject({ count: 2, sharePct: 100 });
    expect(dist.find((d) => d.label === "Water and soap")).toMatchObject({ count: 1, sharePct: 50 });
  });
});

describe("averageTimeOnToiletMinutes", () => {
  it("returns null when nothing recorded a duration", () => {
    expect(averageTimeOnToiletMinutes([makeStoolLog({ timeOnToiletMinutes: null })])).toBeNull();
  });

  it("averages only entries that recorded a duration", () => {
    const logs = [makeStoolLog({ timeOnToiletMinutes: 5 }), makeStoolLog({ timeOnToiletMinutes: 10 }), makeStoolLog({ timeOnToiletMinutes: null })];
    expect(averageTimeOnToiletMinutes(logs)).toBe(7.5);
  });
});

describe("movementSummary", () => {
  it("averages a day from the first movement ever logged, not the whole range", () => {
    const logs = ["2026-01-05", "2026-01-06", "2026-01-06", "2026-01-08"].map((date) => makeStoolLog({ date }));
    expect(movementSummary(logs, { start: "2026-01-01", end: "2026-01-08" })).toEqual({ count: 4, perDay: 1 });
  });
});

describe("digestive symptom days", () => {
  const symptom = (date: string, item = "Bloating", updatedAt: string | null = null) =>
    makeEvent({ date, item, itemType: "outcome", category: "Digestive Symptom", value: 1, completed: true, updatedAt });
  const other = (date: string) => makeEvent({ date, item: "Headache", itemType: "outcome", category: "Other Symptom", value: 1, completed: true });

  it("counts days with a digestive symptom out of the days symptoms were logged", () => {
    const events = [symptom("2026-01-02"), symptom("2026-01-02", "Gas"), other("2026-01-03"), symptom("2026-01-04")];
    const { now } = digestiveSymptomDays(events, { start: "2026-01-02", end: "2026-01-04" });
    expect(now).toEqual({ days: 2, trackedDays: 3 });
  });

  it("gives a symptom's bars, usual time of day and last occurrence", () => {
    const events = [symptom("2026-01-02", "Bloating", "2026-01-02T19:30:00"), other("2026-01-03"), symptom("2026-01-04", "Bloating", "2026-01-04T20:15:00")];
    const detail = digestiveSymptomDetail(events, "Bloating", { start: "2026-01-01", end: "2026-01-04" });
    expect(detail.bars.map((b) => b.value)).toEqual([null, 1, 0, 1]);
    expect(detail.mostOften).toBe("Evening");
    expect(detail.last).toEqual({ date: "2026-01-04", at: "2026-01-04T20:15:00" });
    expect(detail.now).toEqual({ days: 2, trackedDays: 3 });
  });
});

describe("timeOfDay", () => {
  it("splits the day into morning, afternoon, evening and night", () => {
    expect([4, 5, 12, 17, 22].map(timeOfDay)).toEqual(["Night", "Morning", "Afternoon", "Evening", "Night"]);
  });
});

describe("withMovementStats", () => {
  it("merges characteristics and movement symptoms, counted once per movement", () => {
    const logs = [makeStoolLog({ characteristics: ["Sticky"], symptoms: ["Urgency"] }), makeStoolLog({ characteristics: [], symptoms: ["Urgency"] })];
    expect(withMovementStats(logs)).toEqual([
      { label: "Urgency", count: 2, total: 2, mostlyWith: null },
      { label: "Sticky", count: 1, total: 2, mostlyWith: null },
    ]);
  });

  it("names the band a characteristic mostly comes with", () => {
    const logs = [1, 2, 1, 4].map((score) => makeStoolLog({ bristolScores: [score], characteristics: ["Straining"] }));
    expect(withMovementStats(logs)[0].mostlyWith).toEqual({ band: "hard", pct: 75 });
  });
});

describe("stoolRegularity", () => {
  it("counts days without a movement from the first one, today left out until logged", () => {
    const logs = ["2026-01-02", "2026-01-03", "2026-01-07"].map((date) => makeStoolLog({ date }));
    const r = stoolRegularity(logs, { start: "2026-01-01", end: "2026-01-09" }, "2026-01-09");
    expect(r).toEqual({ days: 7, daysWithout: 4, longestGap: { days: 3, start: "2026-01-04", end: "2026-01-06" } });
  });
});

describe("normalPhaseExtremes", () => {
  const phase = (p: string, normal: number) => ({ phase: p, movements: 13, hard: 100 - normal, normal, loose: 0 });

  it("names the most and least normal phase when they differ enough", () => {
    expect(normalPhaseExtremes([phase("Menstrual", 40), phase("Luteal", 10), phase("Follicular", 25)])).toMatchObject({
      most: { phase: "Menstrual" },
      least: { phase: "Luteal" },
    });
  });

  it("names none for a gap of a movement or two, or a single phase", () => {
    expect(normalPhaseExtremes([phase("Menstrual", 8), phase("Luteal", 0)])).toBeNull();
    expect(normalPhaseExtremes([phase("Menstrual", 60)])).toBeNull();
  });
});

describe("usualStoolTime / bandSharesByPhase", () => {
  it("finds the usual time of day", () => {
    const at = (h: string) => makeStoolLog({ loggedAt: `2026-01-01T${h}:00:00` });
    expect(usualStoolTime([at("08"), at("09"), at("20")])).toEqual({ label: "Morning", sharePct: 66.7 });
  });

  it("splits bands by phase, leaving out phases with too few movements", () => {
    const luteal = [1, 2, 3, 4, 5, 6, 7, 8].map((d) => makeStoolLog({ date: `2026-01-0${d}`, bristolScores: [d === 8 ? 6 : 4] }));
    const menstrual = [1, 2, 3, 4, 5, 6, 7].map((d) => makeStoolLog({ date: `2026-02-0${d}`, bristolScores: [1] }));
    const phases = new Map([...luteal.map((l) => [l.date, "Luteal" as const] as const), ...menstrual.map((l) => [l.date, "Menstrual" as const] as const)]);
    expect(bandSharesByPhase([...luteal, ...menstrual], phases, ["Menstrual", "Luteal"] as const)).toEqual([{ phase: "Luteal", movements: 8, hard: 0, normal: 88, loose: 12 }]);
  });
});

describe("stoolSizeDistribution", () => {  it("ranks sizes, unset ones left out", () => {
    const logs = [makeStoolLog({ size: "Large" }), makeStoolLog({ size: "Small" }), makeStoolLog({ size: "Large" }), makeStoolLog({ size: null })];
    expect(stoolSizeDistribution(logs)[0]).toEqual({ label: "Large", count: 2, sharePct: 66.7 });
  });
});

describe("typeShares / bandSplit", () => {
  it("counts every movement once, at its averaged type", () => {
    const logs = [makeStoolLog({ bristolScores: [1] }), makeStoolLog({ bristolScores: [1, 4] }), makeStoolLog({ bristolScores: [2, 4] }), makeStoolLog({ bristolScores: [] })];
    const { movements, shares } = typeShares(logs);
    expect(movements).toBe(3);
    expect(shares.map((v) => Math.round(v * 10) / 10)).toEqual([33.3, 0, 66.7, 0, 0, 0, 0]);
  });

  it("rounds the three bands to add up to exactly 100", () => {
    expect(bandSplit([33.4, 0, 33.3, 0, 33.3, 0, 0])).toEqual({ hard: 34, normal: 33, loose: 33 });
    expect(bandSplit([5.3, 5.3, 20.1, 20.1, 49.2, 0, 0])).toEqual({ hard: 11, normal: 40, loose: 49 });
    expect(bandSplit([0, 0, 0, 0, 0, 0, 0])).toEqual({ hard: 0, normal: 0, loose: 0 });
  });
});
