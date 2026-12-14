// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onSaveFailure } from "@/lib/saveFailure";
import { usePendingWrites } from "./usePendingWrites";

const failures = vi.fn();
let unsubscribe = () => {};

beforeEach(() => {
  failures.mockClear();
  unsubscribe = onSaveFailure(failures);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  unsubscribe();
  cleanup();
  vi.restoreAllMocks();
});

describe("usePendingWrites", () => {
  it("ignores a second write on a busy key and releases it once the first lands", async () => {
    const { result } = renderHook(() => usePendingWrites());
    let release!: () => void;
    const first = vi.fn(() => new Promise<void>((r) => (release = r)));
    const second = vi.fn(async () => {});
    let p!: Promise<boolean>;
    act(() => {
      p = result.current.run("k", first);
    });
    expect(result.current.isPending("k")).toBe(true);
    expect(await act(() => result.current.run("k", second))).toBe(false);
    expect(second).not.toHaveBeenCalled();
    await act(async () => {
      release();
      expect(await p).toBe(true);
    });
    expect(result.current.isPending("k")).toBe(false);
    expect(failures).not.toHaveBeenCalled();
  });

  it("reports a failed write, re-reads, releases the key and resolves false", async () => {
    const onFailure = vi.fn(async () => {});
    const { result } = renderHook(() => usePendingWrites({ onFailure }));
    const ok = await act(() => result.current.run("k", async () => Promise.reject(new Error("write failed"))));
    expect(ok).toBe(false);
    expect(failures).toHaveBeenCalledTimes(1);
    expect(onFailure).toHaveBeenCalledTimes(1);
    expect(result.current.isBusy("k")).toBe(false);
    expect(result.current.isPending("k")).toBe(false);
  });

  it("lets the same write be retried after a failure", async () => {
    const { result } = renderHook(() => usePendingWrites());
    const work = vi.fn().mockRejectedValueOnce(new Error("write failed")).mockResolvedValue(undefined);
    expect(await act(() => result.current.run("k", work))).toBe(false);
    expect(await act(() => result.current.run("k", work))).toBe(true);
    expect(work).toHaveBeenCalledTimes(2);
    expect(failures).toHaveBeenCalledTimes(1);
  });

  it("still releases the key when the re-read after a failure fails too", async () => {
    const { result } = renderHook(() => usePendingWrites({ onFailure: async () => Promise.reject(new Error("read failed")) }));
    expect(await act(() => result.current.run("k", async () => Promise.reject(new Error("write failed"))))).toBe(false);
    expect(result.current.isBusy("k")).toBe(false);
  });
});
