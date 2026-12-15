import { describe, expect, it } from "vitest";
import { listDatesBetween } from "./common";
import { adherenceStanding, isScheduledDay, isUnscheduled, scheduleLabel, scheduledAdherence, scheduledStreak, type ItemSchedule } from "./schedule";

// 2026-09-07 is a Monday.
const weeks = (n: number) => listDatesBetween("2026-09-07", `2026-09-${String(6 + n * 7).padStart(2, "0")}`);
const TODAY = "2026-10-01";

describe("scheduleLabel", () => {
  it("reads naturally", () => {
    expect(scheduleLabel(undefined)).toBe("Every day");
    expect(scheduleLabel({ kind: "weekly", times: 3 })).toBe("3× a week");
    expect(scheduleLabel({ kind: "days", days: [3, 0] })).toBe("Mon, Thu");
  });
});

describe("scheduledAdherence", () => {
  it("counts every day with no schedule", () => {
    const dates = weeks(1);
    expect(scheduledAdherence(dates, new Set(dates.slice(0, 7)), undefined, TODAY).pct).toBe(100);
    expect(scheduledAdherence(dates, new Set(dates.slice(0, 1)), undefined, TODAY).pct).toBe(14.3);
  });

  it("only expects the chosen weekdays", () => {
    const dates = weeks(2);
    const mondays = new Set(dates.filter((d) => isScheduledDay({ kind: "days", days: [0] }, d)));
    const result = scheduledAdherence(dates, mondays, { kind: "days", days: [0] }, TODAY);
    expect(result.pct).toBe(100);
    expect(result.done).toBe(2);
  });

  it("lets a weekly item reach 100% and doesn't credit extra days", () => {
    const dates = weeks(2);
    const done = new Set(["2026-09-07", "2026-09-09", "2026-09-14", "2026-09-15", "2026-09-16", "2026-09-17"]);
    // Week 1: 2 of 2; week 2: 4 logged, still 2 of 2.
    expect(scheduledAdherence(dates, done, { kind: "weekly", times: 2 }, TODAY).pct).toBe(100);
    expect(scheduledAdherence(dates, new Set(["2026-09-07"]), { kind: "weekly", times: 2 }, TODAY).pct).toBe(25);
  });

  it("doesn't count today as missed before it's logged", () => {
    expect(scheduledAdherence([TODAY], new Set(), undefined, TODAY).pct).toBeNull();
    expect(scheduledAdherence([TODAY], new Set([TODAY]), undefined, TODAY).pct).toBe(100);
  });

  it("never counts the week in progress against a weekly item", () => {
    const dates = listDatesBetween("2026-09-28", TODAY); // Mon–Thu of this week
    expect(scheduledAdherence(dates, new Set(), { kind: "weekly", times: 3 }, TODAY).pct).toBeNull();
  });
});

describe("scheduledStreak", () => {
  it("runs over scheduled days only and ignores today until it's logged", () => {
    const dates = listDatesBetween("2026-09-21", TODAY);
    const schedule = { kind: "days" as const, days: [0, 3] }; // Mon, Thu
    const done = new Set(["2026-09-21", "2026-09-24", "2026-09-28"]);
    expect(scheduledStreak(dates, done, schedule, "current", TODAY)).toBe(3);
    expect(scheduledStreak(dates, done, { kind: "weekly", times: 2 }, "current", TODAY)).toBeNull();
  });
});

describe("No schedule and As needed", () => {
  const dates = weeks(2);
  const done = new Set(dates.slice(0, 3));

  it("are labelled and never scored, streaked or expected", () => {
    for (const schedule of [{ kind: "none" }, { kind: "as-needed" }] as ItemSchedule[]) {
      expect(isUnscheduled(schedule)).toBe(true);
      expect(scheduledAdherence(dates, done, schedule, TODAY)).toEqual({ pct: null, done: 3 });
      expect(scheduledStreak(dates, done, schedule, "longest", TODAY)).toBeNull();
      expect(isScheduledDay(schedule, dates[0])).toBe(false);
    }
    expect(scheduleLabel({ kind: "none" })).toBe("No schedule");
    expect(scheduleLabel({ kind: "as-needed" })).toBe("As needed");
  });

  it("leave no entry and set schedules scored", () => {
    expect(isUnscheduled(undefined)).toBe(false);
    expect(isUnscheduled({ kind: "weekly", times: 2 })).toBe(false);
    expect(isUnscheduled({ kind: "days", days: [0] })).toBe(false);
  });
});

describe("adherenceStanding", () => {
  it("calls an item with under 7 scheduled days New", () => {
    const dates = listDatesBetween("2026-09-24", "2026-09-29");
    expect(adherenceStanding(dates, new Set(dates), undefined, TODAY)).toBe("new");
    expect(adherenceStanding([...dates, "2026-09-30"], new Set(dates), undefined, "2026-10-05")).toBe("scored");
  });

  it("counts only scheduled days toward the 7", () => {
    const dates = weeks(2);
    const mondays: ItemSchedule = { kind: "days", days: [0] };
    expect(adherenceStanding(dates, new Set(dates), mondays, TODAY)).toBe("new");
  });

  it("doesn't count today before it's logged", () => {
    const dates = listDatesBetween("2026-09-25", TODAY);
    expect(dates).toHaveLength(7);
    expect(adherenceStanding(dates, new Set(dates.slice(0, 6)), undefined, TODAY)).toBe("new");
  });

  it("follows only the schedule set in Settings, never how often it was taken", () => {
    const dates = weeks(2);
    const rarely = new Set(dates.slice(0, 1));
    // No entry is every day: scored, however rarely taken.
    expect(adherenceStanding(dates, rarely, undefined, TODAY)).toBe("scored");
    expect(adherenceStanding(dates, rarely, { kind: "weekly", times: 3 }, TODAY)).toBe("scored");
    expect(adherenceStanding(dates, new Set(dates), { kind: "as-needed" }, TODAY)).toBe("as-needed");
    expect(adherenceStanding(dates, new Set(dates), { kind: "none" }, TODAY)).toBe("no-schedule");
    // Even on its first day, an explicit choice wins over New.
    expect(adherenceStanding([TODAY], new Set([TODAY]), { kind: "as-needed" }, TODAY)).toBe("as-needed");
  });

  it("scores over the logged days only, so unlogged days are not misses", () => {
    // Logged on 8 of 30 days and taken on every one of them.
    const logged = listDatesBetween("2026-09-01", "2026-09-30").filter((_, i) => i % 4 === 0);
    expect(logged).toHaveLength(8);
    expect(adherenceStanding(logged, new Set(logged), undefined, TODAY)).toBe("scored");
    expect(scheduledAdherence(logged, new Set(logged), undefined, TODAY).pct).toBe(100);
  });
});
