import { describe, expect, it } from "vitest";
import { dailyDaysInMonth, expectedInMonth, paperDayTest, paperPct, totalsByItem } from "./supplementTotals";

describe("expectedInMonth", () => {
  it("counts every day of a past month by default", () => {
    expect(expectedInMonth(undefined, "2026-11", "2026-12-20")).toBe(30);
  });

  it("counts only the scheduled weekdays", () => {
    // November 2026 has 5 Mondays.
    expect(expectedInMonth({ kind: "days", days: [0] }, "2026-11", "2026-12-20")).toBe(5);
  });

  it("stops at today in the current month and is null without a schedule", () => {
    expect(expectedInMonth(undefined, "2026-12", "2026-12-10")).toBe(10);
    expect(expectedInMonth({ kind: "as-needed" }, "2026-11", "2026-12-20")).toBeNull();
    expect(expectedInMonth(undefined, "2027-01", "2026-12-20")).toBe(0);
  });
});

describe("paperPct", () => {
  it("measures a monthly total against the schedule, capped at 100%", () => {
    expect(paperPct(15, undefined, "2026-11", "2026-12-20")).toBe(50);
    expect(paperPct(40, undefined, "2026-11", "2026-12-20")).toBe(100);
    expect(paperPct(3, { kind: "none" }, "2026-11", "2026-12-20")).toBeNull();
  });
});

describe("paperDayTest", () => {
  const events = [
    { itemType: "supplement", date: "2026-10-30", completed: true },
    { itemType: "food", date: "2026-12-15", completed: true },
  ];

  it("marks months with a monthly total, whatever the method", () => {
    const onPaper = paperDayTest({ active: false, months: new Set(["2026-11"]) }, events);
    expect([onPaper("2026-11-05"), onPaper("2026-10-31"), onPaper("2026-12-05")]).toEqual([true, false, false]);
  });

  it("marks every day after the last daily entry while Paper log is on", () => {
    const onPaper = paperDayTest({ active: true, months: new Set() }, events);
    expect([onPaper("2026-10-30"), onPaper("2026-10-31"), onPaper("2026-12-15")]).toEqual([false, true, true]);
  });

  it("leaves daily analytics alone in App log with no totals", () => {
    expect(paperDayTest({ active: false, months: new Set() }, events)("2026-12-01")).toBe(false);
    expect(paperDayTest(undefined, events)("2026-12-01")).toBe(false);
  });
});

describe("monthly and daily records stay apart", () => {
  it("groups totals by item and month", () => {
    const m = totalsByItem([
      { id: "a", itemId: "vd", month: "2026-11", doses: 28, updatedAt: "" },
      { id: "b", itemId: "vd", month: "2026-12", doses: 12, updatedAt: "" },
    ]);
    expect(m.get("vd")?.get("2026-11")).toBe(28);
    expect(m.get("vd")?.get("2026-12")).toBe(12);
  });

  it("counts days logged daily in a month, once per day", () => {
    const logs = [
      { itemIdentity: "vd", itemType: "supplement", date: "2026-12-01" },
      { itemIdentity: "vd", itemType: "supplement", date: "2026-12-01" },
      { itemIdentity: "vd", itemType: "supplement", date: "2026-12-03" },
      { itemIdentity: "vd", itemType: "supplement", date: "2026-11-30" },
      { itemIdentity: "rice", itemType: "food", date: "2026-12-01" },
    ];
    expect(Object.fromEntries(dailyDaysInMonth(logs, "2026-12"))).toEqual({ vd: 2 });
  });
});
