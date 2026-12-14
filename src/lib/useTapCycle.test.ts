// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTapCycle } from "./useTapCycle";

describe("useTapCycle", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function setup(busy = () => false) {
    const commits: (number | null | undefined)[] = [];
    const hook = renderHook(() => {
      const taps = useTapCycle<string>({
        commit: async (id) => {
          commits.push(taps.target(id));
        },
        isBusy: busy,
      });
      return taps;
    });
    return { hook, commits };
  }

  it("shows each tap at once and writes once with the settled value", () => {
    const { hook, commits } = setup();
    act(() => {
      hook.result.current.cycle("a", "a", null);
      hook.result.current.cycle("a", "a", null);
    });
    expect(hook.result.current.display("a", null)).toBe(2);
    expect(commits).toEqual([]);
    act(() => vi.advanceTimersByTime(500));
    expect(commits).toEqual([2]);
  });

  it("cycles 1 → 2 → 3 → clear from the persisted value", () => {
    const { hook } = setup();
    act(() => hook.result.current.cycle("a", "a", 3));
    expect(hook.result.current.display("a", 3)).toBe(null);
    act(() => hook.result.current.cycle("a", "a", 3));
    expect(hook.result.current.display("a", 3)).toBe(1);
  });

  it("drops the shown value once saved, unless another tap is queued", () => {
    const { hook } = setup();
    act(() => hook.result.current.cycle("a", "a", null));
    act(() => vi.advanceTimersByTime(500));
    act(() => hook.result.current.settle("a", 1));
    expect(hook.result.current.display("a", 7)).toBe(7);

    act(() => hook.result.current.cycle("a", "a", null));
    act(() => hook.result.current.settle("a", 1));
    expect(hook.result.current.display("a", 7)).toBe(1);
  });

  it("waits while the previous write is still running", () => {
    let busy = true;
    const { hook, commits } = setup(() => busy);
    act(() => hook.result.current.cycle("a", "a", null));
    act(() => vi.advanceTimersByTime(1500));
    expect(commits).toEqual([]);
    busy = false;
    act(() => vi.advanceTimersByTime(500));
    expect(commits).toEqual([1]);
  });

  it("writes a queued tap when the screen unmounts", () => {
    const { hook, commits } = setup();
    act(() => hook.result.current.cycle("a", "a", null));
    hook.unmount();
    expect(commits).toEqual([1]);
    act(() => vi.advanceTimersByTime(1000));
    expect(commits).toEqual([1]);
  });
});
