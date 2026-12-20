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
  it("writes one dose per taken day and confirms every past, unconfirmed day", () => {
    const magnesium = cells({ toggled: new Set(["2026-11-03", "2026-11-09", "2026-11-14", "2026-11-22", "2026-11-28"]) });
    const vitaminD = cells({ loggedDates: new Set(NOV.slice(0, 10)) });
    const plan = paperSavePlan(
      [
        { itemIdentity: "mg", cells: magnesium },
        { itemIdentity: "vd", cells: vitaminD },
      ],
      NOV,
      TODAY,
      new Set(["2026-11-01"]),
    );
    expect(plan.doses.filter((d) => d.itemIdentity === "mg")).toHaveLength(25);
    expect(plan.doses.filter((d) => d.itemIdentity === "vd").map((d) => d.date)).toEqual(NOV.slice(10));
    expect(plan.doses.some((d) => d.date === "2026-11-03" && d.itemIdentity === "mg")).toBe(false);
    expect(plan.days).toEqual(NOV.slice(1));
  });

  it("never confirms a day still to come", () => {
    const week = listDatesBetween("2026-12-14", "2026-12-20").concat("2026-12-21");
    expect(paperSavePlan([], week, TODAY, new Set()).days).not.toContain("2026-12-21");
  });
});

describe("paper data in daily analytics", () => {
  // November: magnesium on paper on 25 days (stamped at the start of the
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

  it("compares bloating on days with and without magnesium, day by day", () => {
    const cause = allCauseOptions(events, [], [], new Set(NOV)).find((c) => c.label === "Supplement: Magnesium")!;
    const outcome = patternOutcomes(events).find((o) => o.label === "Bloating")!;
    const [sameDay] = computeLaggedAssociations(cause, outcome, [0]);
    // Bloating is tracked from its first entry (3 Nov); a paper dose counts
    // as before that day's 10:00 bloating, so both taken days stay in.
    expect(sameDay.withTotal).toBe(23);
    expect(sameDay.withCount).toBe(2);
    expect(sameDay.withoutTotal).toBe(5);
    expect(sameDay.withoutCount).toBe(5);
  });

  it("counts a confirmed paper day as tracked even with nothing else logged", () => {
    const quiet = events.filter((e) => e.date !== "2026-11-28");
    const without = allCauseOptions(quiet).find((c) => c.label === "Supplement: Magnesium")!;
    const withPaper = allCauseOptions(quiet, [], [], new Set(NOV)).find((c) => c.label === "Supplement: Magnesium")!;
    expect(without.tracked.has("2026-11-28")).toBe(false);
    expect(withPaper.tracked.has("2026-11-28")).toBe(true);
  });

  it("adds paper days to a section's tracked days", () => {
    expect([...withPaperDays(new Set(["2026-11-01"]), new Set(["2026-11-02"]))].sort()).toEqual(["2026-11-01", "2026-11-02"]);
    const tracked = new Set(["2026-11-01"]);
    expect(withPaperDays(tracked, undefined)).toBe(tracked);
  });
});
