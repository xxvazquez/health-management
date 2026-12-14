// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { RawItem, RawLog } from "@/lib/types";

const store = vi.hoisted(() => ({
  items: [] as unknown[],
  logs: [] as unknown[],
  reads: 0,
  locked: 0,
  failReads: 0,
  ensureDefaults: vi.fn(async () => {}),
}));

vi.mock("@/lib/db/indexedDb", () => ({
  withDataLock: async <T,>(fn: () => Promise<T>) => {
    store.locked++;
    return fn();
  },
  getAllItems: async () => {
    store.reads++;
    if (store.failReads > 0) {
      store.failReads--;
      throw new Error("read failed");
    }
    return [...store.items];
  },
  getAllLogs: async () => [...store.logs],
  getAllDiary: async () => [],
  getAllCategories: async () => [],
  getAllStoolLogs: async () => [],
  getAllWorkoutLogs: async () => [],
  getAllPeriodLogs: async () => [],
}));
vi.mock("@/lib/categoryResolution", () => ({ ensureDefaultWorkoutItems: store.ensureDefaults }));
vi.mock("@/lib/demoData", () => ({
  buildDemoDataset: () => ({
    items: [{ identity: "demo:oats", itemType: "food" }],
    logs: [{ identity: "l", itemIdentity: "demo:oats" }],
    stoolLogs: [{ id: "s" }],
    workoutLogs: [],
    periodLogs: [],
  }),
}));

import { useLogSnapshot } from "./useLogSnapshot";

type Props = Parameters<typeof useLogSnapshot>[0];
const food = { identity: "apple", itemType: "food" } as RawItem;
const exercise = { identity: "run", itemType: "workout" } as RawItem;
const aLog = { identity: "l1", itemIdentity: "apple" } as RawLog;

function setup(initial: Partial<Props> = {}) {
  const refresh = vi.fn(async () => null as Props["events"] | null);
  const props: Props = { isDemoData: false, status: "ready", events: [], refresh, ...initial };
  const hook = renderHook((p: Props) => useLogSnapshot(p), { initialProps: props });
  return { ...hook, props, refresh };
}

beforeEach(() => {
  store.items = [exercise];
  store.logs = [];
  store.reads = 0;
  store.locked = 0;
  store.failReads = 0;
  store.ensureDefaults.mockClear();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useLogSnapshot: loading", () => {
  it("reads the whole cache under the data lock on mount", async () => {
    store.items = [food, exercise];
    store.logs = [aLog];
    const { result } = setup();
    await waitFor(() => expect(result.current.data.logs).toEqual([aLog]));
    expect(result.current.data.items).toEqual([food, exercise]);
    expect(result.current.ready).toBe(true);
    expect(store.reads).toBe(1);
    expect(store.locked).toBe(1);
  });

  it("is empty and not ready before the first read", () => {
    const { result } = setup();
    expect(result.current.ready).toBe(false);
    expect(result.current.data).toEqual({ items: [], logs: [], diary: [], categories: [], stoolLogs: [], workoutLogs: [], periodLogs: [] });
  });

  it("waits while an empty cache is still loading, so a signed-out first paint isn't a blank day", async () => {
    const { result, rerender, props } = setup({ status: "loading" });
    await waitFor(() => expect(store.reads).toBe(1));
    expect(result.current.ready).toBe(false);
    rerender({ ...props, status: "empty" });
    await waitFor(() => expect(result.current.ready).toBe(true));
  });

  it("is ready at once when the cache already has logs, even while loading", async () => {
    store.logs = [aLog];
    const { result } = setup({ status: "loading" });
    await waitFor(() => expect(result.current.ready).toBe(true));
  });
});

describe("useLogSnapshot: refresh", () => {
  it("re-reads the cache after every DataContext refresh, even when status stays the same", async () => {
    const { result, rerender, props } = setup();
    await waitFor(() => expect(store.reads).toBe(1));
    store.logs = [aLog];
    rerender({ ...props, events: [] });
    await waitFor(() => expect(result.current.data.logs).toEqual([aLog]));
    expect(store.reads).toBe(2);
  });

  it("re-reads when the status changes", async () => {
    const { rerender, props } = setup({ status: "loading" });
    await waitFor(() => expect(store.reads).toBe(1));
    rerender({ ...props, status: "ready" });
    await waitFor(() => expect(store.reads).toBe(2));
  });

  it("refreshAfterWrite reads the cache at once, then refreshes without reading it a second time", async () => {
    const produced = [] as Props["events"];
    const { result, rerender, props, refresh } = setup();
    refresh.mockResolvedValue(produced);
    await waitFor(() => expect(store.reads).toBe(1));

    store.logs = [aLog];
    await act(() => result.current.refreshAfterWrite());
    expect(store.reads).toBe(2);
    expect(result.current.data.logs).toEqual([aLog]);
    expect(refresh).toHaveBeenCalledTimes(1);

    // DataContext hands back the events its refresh produced: no third read.
    await act(async () => {});
    rerender({ ...props, events: produced });
    await act(async () => {});
    expect(store.reads).toBe(2);

    // A later refresh from elsewhere is read as usual.
    rerender({ ...props, events: [] });
    await waitFor(() => expect(store.reads).toBe(3));
  });

  it("still reads after a write when the refresh produced nothing", async () => {
    const { result, rerender, props } = setup();
    await waitFor(() => expect(store.reads).toBe(1));
    await act(() => result.current.refreshAfterWrite());
    rerender({ ...props, events: [] });
    await waitFor(() => expect(store.reads).toBe(3));
  });
});

describe("useLogSnapshot: demo fallback", () => {
  it("shows the demo dataset while signed out with nothing logged, ready at once", () => {
    const { result } = setup({ isDemoData: true, status: "loading" });
    expect(result.current.ready).toBe(true);
    expect(result.current.data.items).toEqual([{ identity: "demo:oats", itemType: "food" }]);
    expect(result.current.data.stoolLogs).toEqual([{ id: "s" }]);
    expect(result.current.data.diary).toEqual([]);
    expect(result.current.data.categories).toEqual([]);
  });

  it("switches to the cache once real data replaces the demo", async () => {
    store.logs = [aLog];
    const { result, rerender, props } = setup({ isDemoData: true });
    rerender({ ...props, isDemoData: false });
    await waitFor(() => expect(result.current.data.logs).toEqual([aLog]));
  });
});

describe("useLogSnapshot: first-run workout setup", () => {
  it("adds the default exercises once for a signed-in user with none, then re-reads", async () => {
    store.items = [food];
    const { rerender, props } = setup();
    await waitFor(() => expect(store.ensureDefaults).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(store.reads).toBe(2));
    rerender({ ...props, events: [] });
    await waitFor(() => expect(store.reads).toBe(3));
    expect(store.ensureDefaults).toHaveBeenCalledTimes(1);
  });

  it("leaves a user who already has exercises alone", async () => {
    const { rerender, props } = setup();
    await waitFor(() => expect(store.reads).toBe(1));
    store.items = [food];
    rerender({ ...props, events: [] });
    await waitFor(() => expect(store.reads).toBe(2));
    expect(store.ensureDefaults).not.toHaveBeenCalled();
  });

  it("never adds exercises to the demo", async () => {
    store.items = [];
    setup({ isDemoData: true });
    await waitFor(() => expect(store.reads).toBe(1));
    await act(async () => {});
    expect(store.ensureDefaults).not.toHaveBeenCalled();
  });
});

describe("useLogSnapshot: failed reads", () => {
  it("reports an error instead of an empty day when the first read fails", async () => {
    store.failReads = 1;
    const { result } = setup();
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.ready).toBe(false);
  });

  it("recovers on the next DataContext refresh", async () => {
    store.failReads = 1;
    store.logs = [aLog];
    const { result, rerender, props } = setup();
    await waitFor(() => expect(result.current.error).toBe(true));
    rerender({ ...props, events: [] });
    await waitFor(() => expect(result.current.data.logs).toEqual([aLog]));
    expect(result.current.error).toBe(false);
    expect(result.current.ready).toBe(true);
  });

  it("keeps the last good day on screen when a later read fails", async () => {
    store.logs = [aLog];
    const { result, rerender, props } = setup();
    await waitFor(() => expect(result.current.data.logs).toEqual([aLog]));
    store.failReads = 1;
    rerender({ ...props, events: [] });
    await waitFor(() => expect(store.reads).toBe(2));
    expect(result.current.data.logs).toEqual([aLog]);
    expect(result.current.error).toBe(false);
    expect(result.current.ready).toBe(true);
  });

  it("refreshAfterWrite still refreshes when its read fails", async () => {
    const { result, refresh } = setup();
    await waitFor(() => expect(store.reads).toBe(1));
    store.failReads = 1;
    await act(() => result.current.refreshAfterWrite());
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("never reports an error over the demo", async () => {
    store.failReads = 1;
    const { result } = setup({ isDemoData: true });
    await waitFor(() => expect(store.reads).toBe(1));
    await act(async () => {});
    expect(result.current.error).toBe(false);
    expect(result.current.ready).toBe(true);
  });
});
