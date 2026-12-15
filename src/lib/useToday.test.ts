// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { useToday } from "./useToday";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useToday", () => {
  it("keeps the log day on the evening before until 3 AM", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 16, 1, 0));
    expect(renderHook(() => useToday()).result.current).toBe("2026-12-15");
  });

  it("gives the calendar date after midnight when asked", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 16, 1, 0));
    expect(renderHook(() => useToday({ calendar: true })).result.current).toBe("2026-12-16");
  });

  it("agrees with the log day during the day", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 16, 13, 0));
    expect(renderHook(() => useToday({ calendar: true })).result.current).toBe(renderHook(() => useToday()).result.current);
  });
});
