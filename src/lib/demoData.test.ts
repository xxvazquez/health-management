import { afterEach, describe, expect, it, vi } from "vitest";
import { buildDemoDataset, DEMO_TODAY_LUNCH } from "./demoData";

function lunchOn(date: string): string[] {
  const { items, logs } = buildDemoDataset();
  const names = new Map(items.map((i) => [i.identity, i.rawName]));
  return logs
    .filter((l) => l.date === date && l.mealTag === "Lunch")
    .map((l) => names.get(l.itemIdentity)!)
    .sort();
}

describe("buildDemoDataset", () => {
  afterEach(() => vi.useRealTimers());

  it("logs exactly the fixed lunch today", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 15, 10, 0) });
    expect(lunchOn("2026-12-15")).toEqual(DEMO_TODAY_LUNCH.items.map(([name]) => name).sort());
  });

  it("ends on the app's day, which starts at 3 AM", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 15, 1, 0) });
    const { logs } = buildDemoDataset();
    expect(logs.some((l) => l.date === "2026-12-15")).toBe(false);
    expect(lunchOn("2026-12-14")).toEqual(DEMO_TODAY_LUNCH.items.map(([name]) => name).sort());
  });

  it("is the same on every build", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 15, 10, 0) });
    expect(buildDemoDataset()).toEqual(buildDemoDataset());
  });
});
