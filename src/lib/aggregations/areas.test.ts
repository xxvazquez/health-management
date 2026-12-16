import { describe, expect, it } from "vitest";
import { computeAreas, trendPoints, type AreaInput } from "./areas";
import { computeHighlights, highlightWindows } from "./highlights";
import { addDaysToDate, listDatesBetween } from "./common";
import { makeEvent, makePeriodLog, makeStoolLog } from "@/lib/testFixtures";
import type { RawWorkoutLog, WorkoutUnit } from "@/lib/types";

const TODAY = "2026-10-16";
const now = highlightWindows(TODAY).now;
const nowDays = listDatesBetween(now.start, now.end);
const sixtyDays = listDatesBetween(addDaysToDate(now.end, -59), now.end);

function input(overrides: Partial<AreaInput>): AreaInput {
  return { events: [], workoutLogs: [], stoolLogs: [], periodLogs: [], checkIns: [], unitByExercise: new Map(), schedules: {}, today: TODAY, ...overrides };
}
const area = (i: Partial<AreaInput>, id: string) => computeAreas(input(i)).find((a) => a.id === id);
const food = (dates: string[]) => dates.map((date) => makeEvent({ date, item: "Rice", itemType: "food" }));

describe("trendPoints", () => {
  it("splits the 60 days ending yesterday into six 10-day points", () => {
    const points = trendPoints(TODAY);
    expect(points).toHaveLength(6);
    expect(points[0]).toEqual({ start: "2026-08-17", end: "2026-08-26" });
    expect(points[5]).toEqual({ start: "2026-10-06", end: "2026-10-15" });
  });
});

describe("computeAreas", () => {
  it("leaves out every area that was never logged", () => {
    expect(computeAreas(input({}))).toEqual([]);
  });

  it("keeps the areas in a fixed order", () => {
    const units = new Map<string, WorkoutUnit>([["Steps", "steps"]]);
    const list = computeAreas(
      input({
        stoolLogs: [makeStoolLog({ date: nowDays[0] })],
        events: [makeEvent({ date: nowDays[0], item: "Bloating", itemType: "outcome" }), makeEvent({ date: nowDays[0], item: "Sleep", itemType: "habit", value: 420 })],
        checkIns: [{ date: nowDays[0], mood: 3, energy: 3, overwhelm: null, note: "" }],
        periodLogs: [makePeriodLog({ date: nowDays[0] })],
        workoutLogs: [{ id: "s", date: nowDays[0], exercise: "Steps", weightKg: 5000, updatedAt: 0 }],
        unitByExercise: units,
      }),
    );
    expect(list.map((a) => a.id)).toEqual(["digestion", "symptoms", "mood", "energy", "sleep", "cycle", "activity"]);
  });

  it("shows a real zero over tracked days", () => {
    const stoolLogs = sixtyDays.map((date) => makeStoolLog({ date, bristolScores: [1] }));
    const digestion = area({ stoolLogs }, "digestion");
    expect(digestion).toMatchObject({ figure: "0%", value: 0 });
    expect(digestion!.trend).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("shows no figure or line when too little was logged", () => {
    const stoolLogs = nowDays.slice(0, 9).map((date) => makeStoolLog({ date }));
    expect(area({ stoolLogs }, "digestion")).toMatchObject({ figure: null, value: null, trend: null, missing: "Not enough logged" });
  });

  it("leaves gaps in the line where a point has too little, and drops it with fewer than four points", () => {
    const thirty = area({ stoolLogs: nowDays.map((date) => makeStoolLog({ date })) }, "digestion");
    expect(thirty).toMatchObject({ figure: "100%" });
    expect(thirty!.trend).toBeNull();
    const forty = area({ stoolLogs: sixtyDays.slice(20).map((date) => makeStoolLog({ date })) }, "digestion");
    expect(forty!.trend).toEqual([null, null, 100, 100, 100, 100]);
  });

  it("divides symptom days by days symptom tracking was possible, not days a symptom came up", () => {
    // App used every day; a symptom logged before the window keeps tracking active.
    const events = [
      ...food(sixtyDays),
      makeEvent({ date: sixtyDays[0], item: "Bloating", itemType: "outcome" }),
      ...nowDays.slice(0, 6).map((date) => makeEvent({ date, item: "Bloating", itemType: "outcome" })),
    ];
    expect(area({ events }, "symptoms")).toMatchObject({ figure: "20%", value: 20 });
  });

  it("never counts a day without any logging toward the symptom denominator", () => {
    const used = nowDays.slice(0, 24);
    const events = [...food(used), ...used.slice(0, 6).map((date) => makeEvent({ date, item: "Bloating", itemType: "outcome" }))];
    expect(area({ events }, "symptoms")).toMatchObject({ figure: "25%" });
  });

  it("shows zero symptoms when tracking was active and none came up", () => {
    const events = [...food(sixtyDays), makeEvent({ date: addDaysToDate(now.start, -1), item: "Bloating", itemType: "outcome" })];
    expect(area({ events }, "symptoms")).toMatchObject({ figure: "0%", value: 0 });
  });

  it("averages check-ins over rated days only", () => {
    const checkIns = nowDays.slice(0, 8).map((date, i) => ({ date, mood: i < 4 ? 2 : 4, energy: null, overwhelm: null, note: "" }));
    const list = computeAreas(input({ checkIns }));
    expect(list.find((a) => a.id === "mood")).toMatchObject({ figure: "3.0", replaces: "mood" });
    expect(list.some((a) => a.id === "energy")).toBe(false);
  });

  describe("supplements", () => {
    const supp = (date: string, item: string, extra: Partial<Parameters<typeof makeEvent>[0]> = {}) =>
      makeEvent({ date, item, itemType: "supplement", itemIdentity: `id-${item}`, ...extra });

    it("keeps an active scheduled item with no recent entries, and leaves out archived, as-needed and unscheduled ones", () => {
      const early = addDaysToDate(sixtyDays[0], -20);
      const events = [
        ...[early, ...sixtyDays].map((d) => supp(d, "Vitamin D")),
        // Active, every day, last taken long ago: still counts, at 0%.
        supp(early, "Magnesium"),
        // Archived: left out.
        ...sixtyDays.slice(0, 5).map((d) => supp(d, "Iron", { isArchived: true })),
        // As needed: left out.
        supp(early, "Paracetamol"),
        // No schedule (a habit): left out.
        ...sixtyDays.map((d) => makeEvent({ date: d, item: "Read", itemType: "habit", itemIdentity: "id-Read" })),
      ];
      const schedules = { "id-Paracetamol": { kind: "as-needed" as const }, "id-Read": { kind: "none" as const } };
      const list = computeAreas(input({ events, schedules }));
      expect(list.find((a) => a.id === "supplements")).toMatchObject({ figure: "50%", detail: "of planned days, across 2 supplements" });
      expect(list.find((a) => a.id === "habits")).toMatchObject({ figure: null, missing: "No scheduled items" });
    });
  });

  it("names the Changed highlight that shows the same figure", () => {
    const units = new Map<string, WorkoutUnit>([["Steps", "steps"]]);
    const before = listDatesBetween(addDaysToDate(now.start, -30), addDaysToDate(now.start, -1));
    const workoutLogs: RawWorkoutLog[] = [
      ...before.map((date) => ({ id: `b${date}`, date, exercise: "Steps", weightKg: 4000, updatedAt: 0 })),
      ...nowDays.map((date) => ({ id: `n${date}`, date, exercise: "Steps", weightKg: 9000, updatedAt: 0 })),
    ];
    const activity = area({ workoutLogs, unitByExercise: units }, "activity");
    expect(activity).toMatchObject({ figure: "9,000" });
    const shown = computeHighlights({ events: [], workoutLogs, stoolLogs: [], checkIns: [], unitByExercise: units, schedules: {}, today: TODAY });
    expect(shown.map((h) => h.id)).toContain(activity!.replaces);
  });

  it("gives the cycle day against the next expected start", () => {
    const starts = ["2026-07-20", "2026-08-17", "2026-09-14", "2026-10-12"];
    const periodLogs = starts.flatMap((s) => [0, 1, 2].map((i) => makePeriodLog({ date: addDaysToDate(s, i) })));
    expect(area({ periodLogs }, "cycle")).toMatchObject({ figure: "Day 5", detail: "of about 28", trend: null });
  });
});
