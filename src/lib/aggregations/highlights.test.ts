import { describe, expect, it } from "vitest";
import { attentionPeriods, computeAttention, computeHighlights, highlightWindows, type HighlightInput } from "./highlights";
import { addDaysToDate, listDatesBetween } from "./common";
import { makeEvent, makeStoolLog } from "@/lib/testFixtures";
import type { RawWorkoutLog, WorkoutUnit } from "@/lib/types";

const TODAY = "2026-10-16";
const w = highlightWindows(TODAY);
const nowDays = listDatesBetween(w.now.start, w.now.end);
const beforeDays = listDatesBetween(w.before.start, w.before.end);

function input(overrides: Partial<HighlightInput>): HighlightInput {
  return { events: [], workoutLogs: [], stoolLogs: [], checkIns: [], unitByExercise: new Map(), schedules: {}, today: TODAY, ...overrides };
}

function workout(date: string, exercise: string, value: number): RawWorkoutLog {
  return { id: `${exercise}-${date}`, date, exercise, weightKg: value, updatedAt: 0 };
}

/** A food logged every day of both windows, so the app counts as used. */
const dailyUse = [...beforeDays, ...nowDays].map((date) => makeEvent({ date, item: "Rice", itemType: "food" }));

describe("highlightWindows", () => {
  it("compares the 30 days ending yesterday with the 30 before", () => {
    expect(w.now).toEqual({ start: "2026-09-16", end: "2026-10-15" });
    expect(w.before).toEqual({ start: "2026-08-17", end: "2026-09-15" });
  });
});

describe("computeHighlights", () => {
  it("averages steps over days with a count, ignoring today", () => {
    const units = new Map<string, WorkoutUnit>([["Steps", "steps"]]);
    const workoutLogs = [
      ...beforeDays.map((d) => workout(d, "Steps", 6000)),
      ...nowDays.filter((_, i) => i % 2 === 0).map((d) => workout(d, "Steps", 9000)),
      workout(TODAY, "Steps", 100),
    ];
    const [steps] = computeHighlights(input({ workoutLogs, unitByExercise: units }));
    expect(steps).toMatchObject({ id: "steps", title: "More steps", now: 9000, before: 6000 });
  });

  it("leaves out a change below the floor", () => {
    const units = new Map<string, WorkoutUnit>([["Steps", "steps"]]);
    const workoutLogs = [...beforeDays.map((d) => workout(d, "Steps", 8000)), ...nowDays.map((d) => workout(d, "Steps", 8300))];
    expect(computeHighlights(input({ workoutLogs, unitByExercise: units }))).toEqual([]);
  });

  it("counts symptom days only when symptom logging covered both windows", () => {
    const symptoms = [
      ...beforeDays.filter((_, i) => i % 3 === 0).map((date) => makeEvent({ date, item: "Bloating", itemType: "outcome" })),
      makeEvent({ date: nowDays[0], item: "Bloating", itemType: "outcome" }),
      makeEvent({ date: nowDays[25], item: "Headache", itemType: "outcome" }),
    ];
    const result = computeHighlights(input({ events: [...dailyUse, ...symptoms] }));
    expect(result.find((h) => h.id === "symptom:Bloating")).toMatchObject({ title: "Fewer days with Bloating", now: 1, before: 10 });
    // A single Headache day isn't a change worth showing.
    expect(result.some((h) => h.id === "symptom:Headache")).toBe(false);
  });

  it("skips symptoms when logging stopped for a month", () => {
    const symptoms = beforeDays.filter((_, i) => i % 3 === 0).map((date) => makeEvent({ date, item: "Bloating", itemType: "outcome" }));
    const onlyBefore = beforeDays.map((date) => makeEvent({ date, item: "Rice", itemType: "food" }));
    const result = computeHighlights(input({ events: [...onlyBefore, ...symptoms] }));
    expect(result.some((h) => h.section === "Symptoms")).toBe(false);
  });

  it("measures supplements against their schedule", () => {
    const vitD = [
      ...beforeDays.map((date) => makeEvent({ date, item: "Vitamin D", itemType: "supplement", itemIdentity: "vd" })),
      ...nowDays.filter((_, i) => i % 2 === 0).map((date) => makeEvent({ date, item: "Vitamin D", itemType: "supplement", itemIdentity: "vd" })),
    ];
    const daily = computeHighlights(input({ events: [...dailyUse, ...vitD] })).find((h) => h.id === "supplement:Vitamin D");
    expect(daily).toMatchObject({ title: "Vitamin D · less often", now: 50, before: 100, format: "percent" });
    // Every other day is exactly the plan for 3× a week, so nothing changed.
    const weekly = computeHighlights(input({ events: [...dailyUse, ...vitD], schedules: { vd: { kind: "weekly", times: 3 } } }));
    expect(weekly.some((h) => h.id === "supplement:Vitamin D")).toBe(false);
  });

  it("never reads supplements kept on paper as missed days", () => {
    const vitD = beforeDays.map((date) => makeEvent({ date, item: "Vitamin D", itemType: "supplement", itemIdentity: "vd" }));
    const months = new Set(nowDays.map((d) => d.slice(0, 7)));
    const withTotals = computeHighlights(input({ events: [...dailyUse, ...vitD], supplementPaper: { active: false, months } }));
    expect(withTotals.some((h) => h.id === "supplement:Vitamin D")).toBe(false);
    const onPaper = computeHighlights(input({ events: [...dailyUse, ...vitD], supplementPaper: { active: true, months: new Set() } }));
    expect(onPaper.some((h) => h.id === "supplement:Vitamin D")).toBe(false);
    // Without paper, the same gap is a real drop.
    expect(computeHighlights(input({ events: [...dailyUse, ...vitD] })).some((h) => h.id === "supplement:Vitamin D")).toBe(true);
  });

  it("scores an item with no schedule entry as daily, however rarely it's taken", () => {
    const rare = [
      makeEvent({ date: beforeDays[0], item: "Antacid", itemType: "supplement", itemIdentity: "ac" }),
      ...beforeDays.filter((_, i) => i % 3 === 0).map((date) => makeEvent({ date, item: "Antacid", itemType: "supplement", itemIdentity: "ac" })),
      makeEvent({ date: nowDays[0], item: "Antacid", itemType: "supplement", itemIdentity: "ac" }),
    ];
    const result = computeHighlights(input({ events: [...dailyUse, ...rare] }));
    expect(result.find((h) => h.id === "supplement:Antacid")).toMatchObject({ title: "Antacid · less often" });
  });

  it("never scores an item set to As needed or No schedule", () => {
    const rare = [
      ...beforeDays.filter((_, i) => i % 3 === 0).map((date) => makeEvent({ date, item: "Antacid", itemType: "supplement", itemIdentity: "ac" })),
      makeEvent({ date: nowDays[0], item: "Antacid", itemType: "supplement", itemIdentity: "ac" }),
      ...beforeDays.map((date) => makeEvent({ date, item: "Cinema", itemType: "habit", itemIdentity: "cin" })),
    ];
    const result = computeHighlights(input({ events: [...dailyUse, ...rare], schedules: { ac: { kind: "as-needed" }, cin: { kind: "none" } } }));
    expect(result.some((h) => h.id === "supplement:Antacid" || h.id === "habit:Cinema")).toBe(false);
  });

  it("averages mood over rated days", () => {
    const checkIns = [
      ...beforeDays.slice(0, 10).map((date) => ({ date, mood: 2, energy: null, overwhelm: null, note: "" })),
      ...nowDays.slice(0, 10).map((date) => ({ date, mood: 4, energy: null, overwhelm: null, note: "" })),
    ];
    const result = computeHighlights(input({ checkIns }));
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: "mood", title: "Better mood", now: 4, before: 2, scaleMax: 5 });
  });

  it("compares hard and loose stools separately, as a share of days with a movement", () => {
    const stoolLogs = [
      ...beforeDays.slice(0, 10).map((date, i) => makeStoolLog({ date, bristolScores: [i < 5 ? 6 : 4] })),
      ...nowDays.slice(0, 10).map((date, i) => makeStoolLog({ date, bristolScores: [i < 1 ? 1 : 4] })),
    ];
    const list = computeHighlights(input({ stoolLogs }));
    expect(list.find((h) => h.id === "stool-loose")).toMatchObject({ title: "Fewer loose stools", now: 0, before: 50 });
    expect(list.find((h) => h.id === "stool-hard")).toBeUndefined();
  });

  it("shows a shift from loose to hard instead of no change", () => {
    const stoolLogs = [
      ...beforeDays.slice(0, 10).map((date) => makeStoolLog({ date, bristolScores: [6] })),
      ...nowDays.slice(0, 10).map((date) => makeStoolLog({ date, bristolScores: [1] })),
    ];
    const list = computeHighlights(input({ stoolLogs }));
    expect(list.find((h) => h.id === "stool-hard")).toMatchObject({ title: "More hard stools", now: 100, before: 0 });
    expect(list.find((h) => h.id === "stool-loose")).toMatchObject({ title: "Fewer loose stools", now: 0, before: 100 });
  });

  it("puts the biggest change first", () => {
    const units = new Map<string, WorkoutUnit>([["Steps", "steps"]]);
    const workoutLogs = [...beforeDays.map((d) => workout(d, "Steps", 6000)), ...nowDays.map((d) => workout(d, "Steps", 7000))];
    const checkIns = [
      ...beforeDays.slice(0, 10).map((date) => ({ date, mood: 1, energy: null, overwhelm: null, note: "" })),
      ...nowDays.slice(0, 10).map((date) => ({ date, mood: 4, energy: null, overwhelm: null, note: "" })),
    ];
    expect(computeHighlights(input({ workoutLogs, unitByExercise: units, checkIns })).map((h) => h.id)).toEqual(["mood", "steps"]);
  });

  it("only compares food variety over a similar number of food days", () => {
    const before = beforeDays.flatMap((date, i) => [makeEvent({ date, item: `Food ${i % 10}` })]);
    const now = nowDays.slice(0, 15).flatMap((date, i) => [makeEvent({ date, item: `Food ${i}` })]);
    expect(computeHighlights(input({ events: [...before, ...now] })).some((h) => h.id === "variety")).toBe(false);
    const fullNow = nowDays.map((date, i) => makeEvent({ date, item: `Food ${i % 20}` }));
    expect(computeHighlights(input({ events: [...before, ...fullNow] })).find((h) => h.id === "variety")).toMatchObject({ now: 20, before: 10 });
  });

  it("starts non-workout comparisons at the analytics start date", () => {
    const early = "2026-02-10";
    const ew = highlightWindows(early);
    const checkIns = listDatesBetween(addDaysToDate(ew.before.start, 0), ew.now.end).map((date, i) => ({ date, mood: i < 30 ? 1 : 5, energy: null, overwhelm: null, note: "" }));
    expect(computeHighlights(input({ checkIns, today: early }))).toEqual([]);
  });
});

describe("computeAttention", () => {
  const periods = attentionPeriods(TODAY);
  const days = periods.map((r) => listDatesBetween(r.start, r.end));
  /** `hard` of the first 20 days of each period hard (Bristol 1), the rest normal. */
  const stools = (hard: number[], logged = [20, 20, 20]) =>
    days.flatMap((d, p) => d.slice(0, logged[p]).map((date, i) => makeStoolLog({ date, bristolScores: [i < hard[p] ? 1 : 4] })));
  const find = (list: ReturnType<typeof computeAttention>, id: string) => list.find((m) => m.id === id);

  it("reads three 30-day periods ending yesterday", () => {
    expect(periods).toEqual([
      { start: "2026-07-18", end: "2026-08-16" },
      { start: "2026-08-17", end: "2026-09-15" },
      { start: "2026-09-16", end: "2026-10-15" },
    ]);
  });

  it("flags an outcome on most tracked days of every period, with each period's figures", () => {
    const hard = find(computeAttention(input({ stoolLogs: stools([19, 18, 20]) })), "attention:stool-hard");
    expect(hard).toMatchObject({ persistent: true, title: "Hard stools", unit: "days with a movement logged", replaces: "stool-hard", tab: "digestion" });
    expect(hard!.periods.map((p) => [p.count, p.tracked])).toEqual([[19, 20], [18, 20], [20, 20]]);
  });

  it("needs more than half, not exactly half", () => {
    expect(find(computeAttention(input({ stoolLogs: stools([10, 15, 15]) })), "attention:stool-hard")?.persistent).toBe(false);
    expect(find(computeAttention(input({ stoolLogs: stools([11, 11, 11]) })), "attention:stool-hard")?.persistent).toBe(true);
  });

  it("does not flag a one-period fluctuation", () => {
    expect(find(computeAttention(input({ stoolLogs: stools([2, 1, 20]) })), "attention:stool-hard")?.persistent).toBe(false);
  });

  it("drops a finding once the latest period no longer qualifies", () => {
    expect(find(computeAttention(input({ stoolLogs: stools([20, 20, 5]) })), "attention:stool-hard")?.persistent).toBe(false);
  });

  it("leaves a measure out when any period has too little data", () => {
    expect(find(computeAttention(input({ stoolLogs: stools([9, 9, 9], [20, 9, 20]) })), "attention:stool-hard")).toBeUndefined();
  });

  it("does not count a single entry as ongoing", () => {
    const stoolLogs = [makeStoolLog({ date: days[2][0], bristolScores: [1] })];
    expect(computeAttention(input({ stoolLogs }))).toEqual([]);
  });

  it("never counts a day without any logging as symptom-free", () => {
    // Bloating on 21 days of each period and nothing else logged: the
    // other days say nothing, so it shows on every tracked day.
    const events = days.flatMap((d) => d.slice(0, 21).map((date) => makeEvent({ date, item: "Bloating", itemType: "outcome" })));
    const bloating = find(computeAttention(input({ events })), "attention:symptom:Bloating");
    expect(bloating).toMatchObject({ persistent: true, section: "Symptoms", replaces: "symptom:Bloating", tab: "patterns" });
    expect(bloating!.periods.map((p) => [p.count, p.tracked])).toEqual([[21, 21], [21, 21], [21, 21]]);
  });

  it("leaves a symptom out when logging stopped for a period", () => {
    const events = [...days[0], ...days[2]].map((date) => makeEvent({ date, item: "Bloating", itemType: "outcome" }));
    expect(find(computeAttention(input({ events })), "attention:symptom:Bloating")).toBeUndefined();
  });

  it("counts a symptom against days symptom logging was active", () => {
    // App used daily; Headache on 10 of 30 days of each period.
    const events = [
      ...days.flat().map((date) => makeEvent({ date, item: "Rice", itemType: "food" })),
      ...days.flatMap((d) => d.filter((_, i) => i % 3 === 0).map((date) => makeEvent({ date, item: "Headache", itemType: "outcome" }))),
    ];
    const headache = find(computeAttention(input({ events })), "attention:symptom:Headache");
    expect(headache?.persistent).toBe(false);
    expect(headache!.periods.every((p) => p.count === 10)).toBe(true);
  });

  it("reads low mood and energy from check-ins, over rated days only", () => {
    const checkIns = days.flatMap((d) => d.slice(0, 8).map((date, i) => ({ date, mood: i < 6 ? 2 : 4, energy: null, overwhelm: null, note: "" })));
    const list = computeAttention(input({ checkIns }));
    expect(find(list, "attention:low-mood")).toMatchObject({ persistent: true, unit: "days it was rated", replaces: "mood" });
    expect(find(list, "attention:low-energy")).toBeUndefined();
  });

  it("reads high overwhelm from check-ins", () => {
    const checkIns = days.flatMap((d) => d.slice(0, 8).map((date, i) => ({ date, mood: null, energy: null, overwhelm: i < 6 ? 5 : 1, note: "" })));
    expect(find(computeAttention(input({ checkIns })), "attention:high-overwhelm")).toMatchObject({ persistent: true, section: "Overwhelm", replaces: "overwhelm" });
  });

  it("reads nothing before the analytics start date", () => {
    expect(computeAttention(input({ stoolLogs: stools([20, 20, 20]), today: "2026-02-15" }))).toEqual([]);
  });
});
