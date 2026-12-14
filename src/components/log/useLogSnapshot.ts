"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { useData } from "@/lib/DataContext";
import { ensureDefaultWorkoutItems } from "@/lib/categoryResolution";
import { buildDemoDataset } from "@/lib/demoData";
import {
  getAllCategories,
  getAllDiary,
  getAllItems,
  getAllLogs,
  getAllPeriodLogs,
  getAllStoolLogs,
  getAllWorkoutLogs,
  withDataLock,
} from "@/lib/db/indexedDb";
import type { RawCategory, RawDiaryEntry, RawItem, RawLog, RawPeriodLog, RawStoolLog, RawWorkoutLog } from "@/lib/types";

type DataState = ReturnType<typeof useData>;

/** Everything the Log page reads from the local cache. */
export interface LogSnapshot {
  items: RawItem[];
  logs: RawLog[];
  diary: RawDiaryEntry[];
  categories: RawCategory[];
  stoolLogs: RawStoolLog[];
  workoutLogs: RawWorkoutLog[];
  periodLogs: RawPeriodLog[];
}

const EMPTY: LogSnapshot = { items: [], logs: [], diary: [], categories: [], stoolLogs: [], workoutLogs: [], periodLogs: [] };

/**
 * The Log page's data: the local cache, re-read after every DataContext
 * refresh, or the demo dataset while signed out with nothing logged. A
 * signed-in user with no exercises gets the default ones once.
 *
 * - `data`: what the page shows (the cache, the demo, or empty before the
 *   first read).
 * - `ready`: false until there's something worth painting — an empty cache
 *   waits for DataContext to decide on demo data, so a signed-out first
 *   paint doesn't flash a blank day.
 * - `error`: the cache couldn't be read and there's nothing to show yet. The
 *   next DataContext refresh reads it again; a failed re-read keeps the last
 *   good snapshot on screen.
 * - `refreshAfterWrite`: re-reads the cache at once, then refreshes
 *   DataContext in the background without reading the cache a second time.
 */
export function useLogSnapshot({
  isDemoData,
  status,
  events,
  refresh,
}: Pick<DataState, "isDemoData" | "status" | "events" | "refresh">): {
  data: LogSnapshot;
  ready: boolean;
  error: boolean;
  refreshAfterWrite: () => Promise<void>;
} {
  const [snapshot, setSnapshot] = useState<LogSnapshot | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  // Events from a refresh this page started right after re-reading the
  // cache itself, so the reload effect skips them.
  const ownRefreshEvents = useRef(new WeakSet<object>());

  const loadSnapshot = useCallback(async () => {
    // One read under withDataLock, so it never lands mid-pull and sees a
    // half-repopulated cache. A failure is already reported by the lock.
    try {
      const [items, logs, diary, categories, stoolLogs, workoutLogs, periodLogs] = await withDataLock(() =>
        Promise.all([getAllItems(), getAllLogs(), getAllDiary(), getAllCategories(), getAllStoolLogs(), getAllWorkoutLogs(), getAllPeriodLogs()]),
      );
      setSnapshot({ items, logs, diary, categories, stoolLogs, workoutLogs, periodLogs });
      setReadFailed(false);
    } catch {
      setReadFailed(true);
    }
  }, []);

  useEffect(() => {
    // Every refresh brings a new `events` array, so a background pull that
    // leaves status at "ready" still gets re-read.
    if (ownRefreshEvents.current.has(events)) return;
    void loadSnapshot();
  }, [status, events, loadSnapshot]);

  // Default exercises for a signed-in user who has none, once real data
  // has loaded.
  const bootstrappedWorkoutItems = useRef(false);
  useEffect(() => {
    if (isDemoData || !snapshot || bootstrappedWorkoutItems.current) return;
    if (snapshot.items.some((i) => i.itemType === "workout")) {
      bootstrappedWorkoutItems.current = true;
      return;
    }
    bootstrappedWorkoutItems.current = true;
    void ensureDefaultWorkoutItems().then(() => void loadSnapshot());
  }, [isDemoData, snapshot, loadSnapshot]);

  const demo = useMemo(() => (isDemoData ? buildDemoDataset() : null), [isDemoData]);
  const error = demo === null && snapshot === null && readFailed;
  const ready = demo !== null || (snapshot !== null && (snapshot.logs.length > 0 || status !== "loading"));
  const data = useMemo<LogSnapshot>(
    () =>
      demo
        ? { items: demo.items, logs: demo.logs, diary: [], categories: [], stoolLogs: demo.stoolLogs, workoutLogs: demo.workoutLogs, periodLogs: demo.periodLogs }
        : (snapshot ?? EMPTY),
    [demo, snapshot],
  );

  const refreshAfterWrite = useCallback(async () => {
    await loadSnapshot();
    void refresh().then((produced) => {
      if (produced) ownRefreshEvents.current.add(produced);
    });
  }, [loadSnapshot, refresh]);

  return { data, ready, error, refreshAfterWrite };
}
