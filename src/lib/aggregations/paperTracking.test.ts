import { describe, expect, it } from "vitest";
import { computeItemStats, computeItemStatsForFilter } from "./itemStats";
import { supplementStats } from "./supplements";
import { computeAreas, type AreaInput } from "./areas";
import { highlightWindows } from "./highlights";
import { addDaysToDate, listDatesBetween } from "./common";
import { allCauseOptions } from "./patterns";
import { makeEvent } from "@/lib/testFixtures";
import type { RawItem } from "@/lib/types";

const item = (identity: string, rawName: string, extra: Partial<RawItem> = {}): RawItem => ({
  identity,
  itemType: "supplement",
  rawName,
  category: "Minerals",
  categoryId: null,
  isArchived: false,
  createdDate: null,
  reminderTime: null,
  unit: null,
  ...extra,
});
const dose = (date: string, name: string, identity: string, extra: Partial<Parameters<typeof makeEvent>[0]> = {}) =>
  makeEvent({ date, item: name, itemType: "supplement", category: "Minerals", itemIdentity: identity, ...extra });
const NOV = (from: number, to: number) => listDatesBetween(`2026-11-${String(from).padStart(2, "0")}`, `2026-11-${String(to).padStart(2, "0")}`);

describe("paper days in a supplement's tracking period", () => {
  it("counts missed paper days before the first dose, and only doses as taken", () => {
    const events = NOV(4, 10).map((d) => dose(d, "Magnesium", "mg"));
    const [mg] = supplementStats(events, { days: new Map([["mg", new Set(NOV(1, 10))]]), items: [item("mg", "Magnesium")] });
    expect(mg.firstTrackedDate).toBe("2026-11-01");
    expect(mg.daysTracked).toBe(10);
    expect(mg.daysCompleted).toBe(7);
  });

  it("lists a supplement with paper days and no dose from its own item row", () => {
    const events = NOV(1, 5).map((d) => dose(d, "Vitamin D", "vd"));
    const stats = supplementStats(events, {
      days: new Map([
        ["zn", new Set(NOV(1, 5))],
        ["gone", new Set(NOV(1, 5))],
      ]),
      items: [item("zn", "Zinc", { category: "Trace" })],
    });
    const zinc = stats.find((s) => s.item === "Zinc")!;
    expect(zinc).toMatchObject({ itemIdentity: "zn", category: "Trace", daysCompleted: 0, daysTracked: 5, firstTrackedDate: "2026-11-01", isArchived: false });
    // Paper days with no item row are never given a made-up name.
    expect(stats.map((s) => s.item).sort()).toEqual(["Vitamin D", "Zinc"]);
  });

  it("ends an archived supplement at its last paper day when that's after its last dose", () => {
    const events = NOV(1, 5).map((d) => dose(d, "Iron", "fe", { isArchived: true }));
    const activeDates = NOV(1, 20);
    const [iron] = computeItemStats(events, activeDates, { days: new Map([["fe", new Set(NOV(1, 8))]]), items: [] });
    expect(iron.stoppedDate).toBe("2026-11-08");
    expect(iron.daysTracked).toBe(8);
    expect(iron.daysCompleted).toBe(5);
  });

  it("leaves App log supplements exactly as they were", () => {
    const events = [...NOV(3, 9).map((d) => dose(d, "Magnesium", "mg")), dose("2026-11-12", "Magnesium", "mg"), ...NOV(1, 2).map((d) => dose(d, "Iron", "fe", { isArchived: true }))];
    const predicate = (e: { itemType: string }) => e.itemType === "supplement";
    const plain = computeItemStatsForFilter(events, predicate);
    expect(computeItemStatsForFilter(events, predicate, { days: new Map(), items: [] })).toEqual(plain);
    // Another supplement's paper days don't touch these.
    const withOther = computeItemStatsForFilter(events, predicate, { days: new Map([["zn", new Set(NOV(1, 30))]]), items: [item("zn", "Zinc")] });
    expect(withOther.filter((s) => s.item !== "Zinc")).toEqual(plain);
  });

  it("holds a paper-only supplement to the caller's filter", () => {
    const stats = computeItemStatsForFilter([], (e) => e.itemType === "supplement" && e.category !== "Fiber", {
      days: new Map([["psy", new Set(NOV(1, 3))]]),
      items: [item("psy", "Psyllium", { category: "Fiber" })],
    });
    expect(stats).toEqual([]);
  });
});

describe("paper days in the Highlights overview", () => {
  const TODAY = "2026-10-16";
  const now = highlightWindows(TODAY).now;
  const sixtyDays = listDatesBetween(addDaysToDate(now.end, -59), now.end);
  const input = (o: Partial<AreaInput>): AreaInput => ({ events: [], workoutLogs: [], stoolLogs: [], periodLogs: [], checkIns: [], unitByExercise: new Map(), schedules: {}, today: TODAY, ...o });

  it("scores a scheduled paper-only supplement at 0% and never an As needed or No schedule one", () => {
    const events = sixtyDays.map((d) => dose(d, "Vitamin D", "vd"));
    const days = new Map([
      ["zn", new Set(sixtyDays)],
      ["para", new Set(sixtyDays)],
      ["herb", new Set(sixtyDays)],
    ]);
    const items = [item("zn", "Zinc"), item("para", "Paracetamol"), item("herb", "Herbal tea")];
    const schedules = { para: { kind: "as-needed" as const }, herb: { kind: "none" as const } };
    const area = computeAreas(input({ events, schedules, supplementPaper: { days, items } })).find((a) => a.id === "supplements");
    expect(area).toMatchObject({ figure: "50%", detail: "of planned days, across 2 supplements" });
  });

  it("gives App log data the same overview with or without paper tracking", () => {
    const events = sixtyDays.filter((_, i) => i % 2 === 0).map((d) => dose(d, "Vitamin D", "vd"));
    const plain = computeAreas(input({ events })).find((a) => a.id === "supplements");
    const withPaper = computeAreas(input({ events, supplementPaper: { days: new Map(), items: [] } })).find((a) => a.id === "supplements");
    expect(withPaper).toEqual(plain);
  });
});

describe("paper days in Patterns", () => {
  it("starts a supplement's window at its first paper day, like the cards", () => {
    // Entered from paper on 1 Nov (missed) and from 5 Nov; the 2 Nov
    // supplement log is another supplement's, so 2 Nov is no paper day of
    // magnesium's, only a day the section was logged.
    const events = [dose("2026-11-02", "Zinc", "zn"), ...NOV(5, 20).map((d) => dose(d, "Magnesium", "mg"))];
    const paper = new Map([["mg", new Set(["2026-11-01", ...NOV(5, 20)])]]);
    const cause = allCauseOptions(events, [], [], paper).find((c) => c.label === "Supplement: Magnesium")!;
    expect(cause.tracked.has("2026-11-02")).toBe(true);
    expect(cause.dates.has("2026-11-02")).toBe(false);
  });
});
