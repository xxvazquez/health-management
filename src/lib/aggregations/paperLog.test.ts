import { describe, expect, it } from "vitest";
import { listDatesBetween } from "./common";
import { paperCells, paperSavePlan, periodContaining, periodDates, periodEnd, stepPeriod, withPaperDays, type PaperCell } from "./paperLog";
import { allCauseOptions, computeLaggedAssociations, patternOutcomes } from "./patterns";
import { makeEvent } from "@/lib/testFixtures";

const NOV = listDatesBetween("2026-11-01", "2026-11-30");
const TODAY = "2026-12-20";

function cells(overrides: Partial<Parameters<typeof paperCells>[0]> = {}): PaperCell[] {
  return paperCells({
    dates: NOV,
    today: TODAY,
    createdDate: null,
    schedule: undefined,
    loggedDates: new Set(),
    confirmedDays: new Set(),
    toggled: new Set(),
    ...overrides,
  });
}

const count = (cs: PaperCell[], state: PaperCell["state"]) => cs.filter((c) => c.state === state).length;

describe("paper periods", () => {
  it("weeks run Monday to Sunday and months cover the calendar month", () => {
    expect(periodContaining("week", "2026-12-20")).toEqual({ kind: "week", start: "2026-12-14" });
    expect(periodEnd({ kind: "week", start: "2026-12-14" })).toBe("2026-12-20");
    expect(periodContaining("month", "2026-02-11")).toEqual({ kind: "month", start: "2026-02-01" });
    expect(periodDates({ kind: "month", start: "2026-02-01" })).toHaveLength(28);
  });

  it("steps by a whole week or month, across year ends", () => {
    expect(stepPeriod({ kind: "week", start: "2026-12-28" }, 1)).toEqual({ kind: "week", start: "2027-01-04" });
    expect(stepPeriod({ kind: "month", start: "2026-01-01" }, -1)).toEqual({ kind: "month", start: "2025-12-01" });
  });
});

describe("paperCells", () => {
  it("starts every scheduled day as taken, so only missed days need a tap", () => {
    const missed = new Set(["2026-11-03", "2026-11-09", "2026-11-14", "2026-11-22", "2026-11-28"]);
    const grid = cells({ toggled: missed });
    expect(count(grid, "taken")).toBe(25);
    expect(count(grid, "missed")).toBe(5);
    expect(grid.filter((c) => c.state === "missed").map((c) => c.date)).toEqual([...missed]);
  });

  it("never offers a day that already has a record, even when tapped", () => {
    const grid = cells({ loggedDates: new Set(["2026-11-05"]), toggled: new Set(["2026-11-05"]) });
    expect(grid.find((c) => c.date === "2026-11-05")?.state).toBe("logged");
    expect(count(grid, "taken")).toBe(29);
  });

  it("assumes nothing on a day already confirmed from paper", () => {
    const confirmedDays = new Set(NOV);
    const grid = cells({ confirmedDays, loggedDates: new Set(["2026-11-01", "2026-11-02"]) });
    expect(count(grid, "logged")).toBe(2);
    expect(count(grid, "taken")).toBe(0);
    expect(count(grid, "missed")).toBe(28);
    // A dose remembered later can still be added.
    expect(cells({ confirmedDays, toggled: new Set(["2026-11-10"]) }).find((c) => c.date === "2026-11-10")?.state).toBe("taken");
  });

  it("follows specific-weekday schedules: days off it are neither taken nor missed", () => {
    // Mon (0) and Thu (3); November 2026 starts on a Sunday.
    const grid = cells({ schedule: { kind: "days", days: [0, 3] } });
    expect(count(grid, "taken")).toBe(9);
    expect(count(grid, "missed")).toBe(0);
    expect(grid.find((c) => c.date === "2026-11-01")?.state).toBe("off");
    // Tapping a day off the schedule records a dose that day.
    expect(cells({ schedule: { kind: "days", days: [0, 3] }, toggled: new Set(["2026-11-01"]) })[0].state).toBe("taken");
  });

  it("assumes no days for N× a week, As needed or No schedule", () => {
    for (const schedule of [{ kind: "weekly", times: 3 }, { kind: "as-needed" }, { kind: "none" }] as const) {
      const grid = cells({ schedule });
      expect(count(grid, "taken")).toBe(0);
      expect(count(grid, "off")).toBe(30);
    }
  });

  it("leaves out future days and days before the supplement existed", () => {
    const grid = paperCells({
      dates: listDatesBetween("2026-12-14", "2026-12-27"),
      today: TODAY,
      createdDate: "2026-12-16",
      schedule: undefined,
      loggedDates: new Set(),
      confirmedDays: new Set(),
      toggled: new Set(["2026-12-24", "2026-12-14"]),
    });
    expect(grid.filter((c) => c.state === "taken").map((c) => c.date)).toEqual(listDatesBetween("2026-12-16", "2026-12-20"));
    expect(count(grid, "unavailable")).toBe(9);
  });
});

describe("paperSavePlan", () => {
  it("writes one dose per taken day and a paper day per supplement", () => {
    const magnesium = cells({ toggled: new Set(["2026-11-03", "2026-11-09", "2026-11-14", "2026-11-22", "2026-11-28"]) });
    const vitaminD = cells({ loggedDates: new Set(NOV.slice(0, 10)) });
    const plan = paperSavePlan([
      { itemIdentity: "mg", cells: magnesium, confirmedDays: new Set() },
      { itemIdentity: "vd", cells: vitaminD, confirmedDays: new Set() },
    ]);
    expect(plan.doses.filter((d) => d.itemIdentity === "mg")).toHaveLength(25);
    expect(plan.doses.filter((d) => d.itemIdentity === "vd").map((d) => d.date)).toEqual(NOV.slice(10));
    expect(plan.doses.some((d) => d.date === "2026-11-03" && d.itemIdentity === "mg")).toBe(false);
    // Missed days are entered too: that's what makes them "not taken".
    expect(plan.days.filter((d) => d.itemIdentity === "mg").map((d) => d.date)).toEqual(NOV);
    // Days vitamin D already had a record get no paper day.
    expect(plan.days.filter((d) => d.itemIdentity === "vd").map((d) => d.date)).toEqual(NOV.slice(10));
  });

  it("keeps each supplement's entered days to itself", () => {
    const enteredMg = new Set(NOV.slice(0, 15));
    const magnesium = cells({ confirmedDays: enteredMg });
    const vitaminD = cells();
    const plan = paperSavePlan([
      { itemIdentity: "mg", cells: magnesium, confirmedDays: enteredMg },
      { itemIdentity: "vd", cells: vitaminD, confirmedDays: new Set() },
    ]);
    // Magnesium's entered half assumes nothing and is written again for no one.
    expect(plan.doses.filter((d) => d.itemIdentity === "mg").map((d) => d.date)).toEqual(NOV.slice(15));
    expect(plan.days.filter((d) => d.itemIdentity === "mg").map((d) => d.date)).toEqual(NOV.slice(15));
    // Vitamin D isn't affected by magnesium's entered days.
    expect(plan.doses.filter((d) => d.itemIdentity === "vd")).toHaveLength(30);
    expect(plan.days.filter((d) => d.itemIdentity === "vd")).toHaveLength(30);
  });

  it("writes nothing for a supplement that isn't being entered", () => {
    expect(paperSavePlan([{ itemIdentity: "mg", cells: cells(), confirmedDays: new Set() }]).days.every((d) => d.itemIdentity === "mg")).toBe(true);
    expect(paperSavePlan([])).toEqual({ doses: [], days: [] });
  });

  it("never enters a day still to come or before the supplement existed", () => {
    const week = listDatesBetween("2026-12-15", "2026-12-21").concat("2026-12-22");
    const grid = paperCells({ dates: week, today: TODAY, createdDate: "2026-12-17", schedule: undefined, loggedDates: new Set(), confirmedDays: new Set(), toggled: new Set() });
    const plan = paperSavePlan([{ itemIdentity: "mg", cells: grid, confirmedDays: new Set() }]);
    expect(plan.days.map((d) => d.date)).toEqual(listDatesBetween("2026-12-17", TODAY));
  });

  it("keeps an N× a week supplement's days unassumed but enters them", () => {
    const grid = cells({ schedule: { kind: "weekly", times: 3 }, toggled: new Set(["2026-11-02", "2026-11-04"]) });
    const plan = paperSavePlan([{ itemIdentity: "fish", cells: grid, confirmedDays: new Set() }]);
    expect(plan.doses.map((d) => d.date)).toEqual(["2026-11-02", "2026-11-04"]);
    expect(plan.days).toHaveLength(30);
  });
});

describe("paperCells for a supplement not being entered", () => {
  it("assumes nothing: missed only where its own day was entered from paper", () => {
    const grid = cells({ entering: false, loggedDates: new Set(["2026-11-01"]), confirmedDays: new Set(["2026-11-02"]), toggled: new Set(["2026-11-03"]) });
    expect(grid[0].state).toBe("logged");
    expect(grid[1].state).toBe("missed");
    expect(grid.slice(2).every((c) => c.state === "off")).toBe(true);
  });
});

describe("paper data in daily analytics", () => {
  // November: magnesium on paper on 25 days (stored at the start of the
  // day), bloating logged in the app on the 5 missed days and 2 taken days.
  const missed = ["2026-11-03", "2026-11-09", "2026-11-14", "2026-11-22", "2026-11-28"];
  const local = (date: string, h: number) => {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(y, m - 1, d, h).toISOString();
  };
  const magnesium = NOV.filter((d) => !missed.includes(d)).map((date) =>
    makeEvent({ date, item: "Magnesium", itemType: "supplement", category: "Minerals", itemIdentity: "mg", updatedAt: local(date, 0) }),
  );
  const bloated = [...missed, "2026-11-12", "2026-11-20"];
  const bloating = bloated.map((date) => makeEvent({ date, item: "Bloating", itemType: "outcome", category: "Digestive", itemIdentity: "bl", updatedAt: local(date, 10) }));
  const otherDays = NOV.filter((d) => !bloated.includes(d)).map((date) => makeEvent({ date, item: "Rice", itemType: "food", category: "Grains", itemIdentity: "rice" }));
  const events = [...magnesium, ...bloating, ...otherDays];
  const paper = new Map([["mg", new Set(NOV)]]);

  it("compares bloating on days with and without magnesium, day by day", () => {
    const cause = allCauseOptions(events, [], [], paper).find((c) => c.label === "Supplement: Magnesium")!;
    const outcome = patternOutcomes(events).find((o) => o.label === "Bloating")!;
    const [sameDay] = computeLaggedAssociations(cause, outcome, [0]);
    // Bloating is tracked from its first entry (3 Nov).
    expect(sameDay.withTotal).toBe(23);
    expect(sameDay.withCount).toBe(2);
    expect(sameDay.withoutTotal).toBe(5);
    expect(sameDay.withoutCount).toBe(5);
  });

  it("links supplements and symptoms by date, never by time of day", () => {
    // A dose tapped at 21:00 on a day bloating was logged at 08:00 still
    // counts as a magnesium day.
    const evening = events.map((e) => (e.item === "Magnesium" && e.date === "2026-11-12" ? { ...e, updatedAt: local(e.date, 21) } : e));
    const morning = evening.map((e) => (e.item === "Bloating" && e.date === "2026-11-12" ? { ...e, updatedAt: local(e.date, 8) } : e));
    const cause = allCauseOptions(morning, [], [], paper).find((c) => c.label === "Supplement: Magnesium")!;
    const outcome = patternOutcomes(morning).find((o) => o.label === "Bloating")!;
    expect(cause.times).toBeUndefined();
    expect(outcome.times).toBeUndefined();
    const [sameDay] = computeLaggedAssociations(cause, outcome, [0]);
    expect(sameDay.withTotal).toBe(23);
    expect(sameDay.withCount).toBe(2);
  });

  it("counts a supplement's own paper day as tracked even with nothing else logged", () => {
    const quiet = events.filter((e) => e.date !== "2026-11-28");
    const without = allCauseOptions(quiet).find((c) => c.label === "Supplement: Magnesium")!;
    const withPaper = allCauseOptions(quiet, [], [], paper).find((c) => c.label === "Supplement: Magnesium")!;
    expect(without.tracked.has("2026-11-28")).toBe(false);
    expect(withPaper.tracked.has("2026-11-28")).toBe(true);
  });

  it("never marks another supplement tracked from magnesium's paper days", () => {
    const vitaminD = ["2026-11-01", "2026-11-30"].map((date) =>
      makeEvent({ date, item: "Vitamin D", itemType: "supplement", category: "Vitamins", itemIdentity: "vd" }),
    );
    const all = [...events.filter((e) => e.date !== "2026-11-28"), ...vitaminD];
    const vd = allCauseOptions(all, [], [], paper).find((c) => c.label === "Supplement: Vitamin D")!;
    expect(vd.tracked.has("2026-11-28")).toBe(false);
  });

  it("adds paper days to a supplement's tracked days", () => {
    expect([...withPaperDays(new Set(["2026-11-01"]), new Set(["2026-11-02"]))].sort()).toEqual(["2026-11-01", "2026-11-02"]);
    const tracked = new Set(["2026-11-01"]);
    expect(withPaperDays(tracked, undefined)).toBe(tracked);
  });
});
