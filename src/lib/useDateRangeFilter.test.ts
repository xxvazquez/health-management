// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { analyticsSpan, rangeChoiceFrom, resolveRangeChoice, useDateRangeFilter } from "./useDateRangeFilter";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

const span = { start: "2026-01-01", end: "2026-10-07" };

describe("range choice", () => {
  it("keeps a window ending on the log day rolling", () => {
    const choice = rangeChoiceFrom({ start: "2026-09-08", end: "2026-10-07" }, span);
    expect(choice).toEqual({ days: 30 });
    // Two weeks of new data later it still covers the last 30 days.
    expect(resolveRangeChoice(choice, { start: "2026-01-01", end: "2026-10-21" })).toEqual({ start: "2026-09-22", end: "2026-10-21" });
  });

  it("resolves the same window against another dashboard's own span", () => {
    expect(resolveRangeChoice({ days: 30 }, { start: "2026-03-01", end: "2026-10-02" })).toEqual({ start: "2026-09-03", end: "2026-10-02" });
  });

  it("treats the whole span as all time", () => {
    const choice = rangeChoiceFrom(span, span);
    expect(choice).toEqual({ all: true });
    expect(resolveRangeChoice(choice, { start: "2026-01-01", end: "2026-11-01" })).toEqual({ start: "2026-01-01", end: "2026-11-01" });
  });

  it("keeps a custom span fixed and clamps it into the data", () => {
    const choice = rangeChoiceFrom({ start: "2026-03-01", end: "2026-03-31" }, span);
    expect(choice).toEqual({ start: "2026-03-01", end: "2026-03-31" });
    expect(resolveRangeChoice(choice, { start: "2026-03-10", end: "2026-10-07" })).toEqual({ start: "2026-03-10", end: "2026-03-31" });
    expect(resolveRangeChoice(choice, { start: "2026-05-01", end: "2026-10-07" })).toBeNull();
  });
});

describe("shared window end", () => {
  const today = "2026-12-16";
  const food = [{ date: "2026-01-03" }, { date: "2026-12-16" }];
  const stool = [{ date: "2026-02-10" }, { date: "2026-12-14" }];
  const workout = [{ date: "2025-06-01" }, { date: "2026-11-20" }];

  it("ends every span on the log day, not the newest entry", () => {
    expect(analyticsSpan(food, today)).toEqual({ start: "2026-01-03", end: today });
    expect(analyticsSpan(stool, today)).toEqual({ start: "2026-02-10", end: today });
    expect(analyticsSpan(workout, today)).toEqual({ start: "2025-06-01", end: today });
  });

  it("gives every dashboard the same dates for the same rolling choice", () => {
    for (const choice of [{ days: 7 }, { days: 30 }, { days: 90 }, { days: 182 }]) {
      const ranges = [food, stool, workout].map((events) => resolveRangeChoice(choice, analyticsSpan(events, today)!));
      expect(ranges[1]).toEqual(ranges[0]);
      expect(ranges[2]).toEqual(ranges[0]);
    }
  });

  it("ignores entries dated after today", () => {
    expect(analyticsSpan([...stool, { date: "2026-12-20" }], today)).toEqual({ start: "2026-02-10", end: today });
    expect(analyticsSpan([{ date: "2026-12-20" }], today)).toBeNull();
  });

  it("has no span for a tab with nothing logged", () => {
    expect(analyticsSpan([], today)).toBeNull();
  });
});

describe("useDateRangeFilter", () => {
  const events = [{ date: "2026-10-01" }, { date: "2026-12-10" }, { date: "2026-12-16" }];

  it("keeps yesterday's log day until 3 AM", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 16, 2, 59));
    const { result } = renderHook(() => useDateRangeFilter(events, 30));
    expect(result.current.range).toEqual({ start: "2026-11-16", end: "2026-12-15" });
    expect(result.current.filtered.map((e) => e.date)).toEqual(["2026-12-10"]);
  });

  it("moves to the new day at 3 AM", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 16, 3, 0));
    const { result } = renderHook(() => useDateRangeFilter(events, 30));
    expect(result.current.range).toEqual({ start: "2026-11-17", end: "2026-12-16" });
  });

  it("keeps the shared window when another tab is empty or idle", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 16, 12, 0));
    const empty = renderHook(() => useDateRangeFilter([] as { date: string }[], 30));
    expect(empty.result.current.range).toBeUndefined();
    const idle = renderHook(() => useDateRangeFilter([{ date: "2026-06-01" }, { date: "2026-11-01" }], 30));
    const active = renderHook(() => useDateRangeFilter(events, 30));
    expect(idle.result.current.range).toEqual(active.result.current.range);
    expect(active.result.current.range).toEqual({ start: "2026-11-17", end: "2026-12-16" });
  });
});
