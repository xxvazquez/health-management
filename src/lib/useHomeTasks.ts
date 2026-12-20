"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/supabase/AuthContext";
import {
  addHomeEntry,
  BOTH,
  createHomeTask,
  deleteHomeEntry,
  deleteHomeSheetPage,
  deleteHomeTask,
  fetchHomeData,
  newHomeEntry,
  newHomeSheetPage,
  saveHomeSheetPage,
  updateHomeTask,
  type HomeEntry,
  type HomeSheetPageRow,
  type HomeTask,
  type HomeTaskPatch,
  type NewHomeTask,
} from "@/lib/supabase/homeTasks";
import { buildDemoHomeEntries, buildDemoHomeTasks, DEMO_ME, DEMO_PARTNER } from "@/lib/demoHome";
import { countsFromEntries } from "@/lib/aggregations/home";
import { usePreferences } from "@/lib/usePreferences";
import { useSnapshotCache } from "@/lib/useSnapshotCache";
import { sharedPageSettings, type SheetPage, type SheetPageSettings } from "@/lib/homeSheets";

type HomeData = { tasks: HomeTask[]; entries: HomeEntry[]; pages: HomeSheetPageRow[]; partnerId: string | null };

/** Module-level cache so Log, Trends and Settings share one state across
 * client-side navigation — same pattern as useCoffee. */
let cache: ({ userId: string } & HomeData) | null = null;

const HOME_TABLES = ["home_tasks", "home_task_entries", "home_sheet_pages"] as const;

export interface HomePerson {
  id: string;
  name: string;
  /** Fill for bars, dots and tiles. */
  color: string;
  /** Text in that colour, readable on the page. */
  ink: string;
}

export const ME_COLOR = "var(--home-me)";
export const PARTNER_COLOR = "var(--home-partner)";
const PARTNER_INK = "var(--home-partner-ink)";
const BOTH_COLOR = "var(--home-both)";
const BOTH_INK = "var(--home-both-ink)";

function demoId(): string {
  return `demo-home-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/** The home and self-care task entries (and the monthly counts they add
 * up to) behind Log → Home and
 * Trends → Home. */
export function useHomeTasks() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user?.id ?? null;
  const isDemo = !authLoading && !session;
  const seed = cache && cache.userId === userId ? cache : null;
  const { prefs } = usePreferences();

  const [tasks, setTasks] = useState<HomeTask[]>(() => seed?.tasks ?? buildDemoHomeTasks());
  const [entries, setEntries] = useState<HomeEntry[]>(() => seed?.entries ?? buildDemoHomeEntries());
  const [pages, setPages] = useState<HomeSheetPageRow[]>(() => seed?.pages ?? []);
  const [partnerId, setPartnerId] = useState<string | null>(() => (seed ? seed.partnerId : DEMO_PARTNER));
  const [loading, setLoading] = useState(seed === null);
  const [error, setError] = useState(false);

  const { persist } = useSnapshotCache<HomeData>({
    feature: "home",
    tables: HOME_TABLES,
    userId,
    isDemo: isDemo || authLoading,
    seeded: seed !== null,
    fetcher: fetchHomeData,
    apply: (data) => {
      setTasks(data.tasks);
      setEntries(data.entries);
      setPages(data.pages ?? []);
      setPartnerId(data.partnerId);
      setError(false);
    },
    onSettled: () => setLoading(false),
    onError: () => setError(true),
  });

  useEffect(() => {
    if (isDemo || !userId) {
      cache = null;
      return;
    }
    if (!loading) {
      cache = { userId, tasks, entries, pages, partnerId };
      persist({ tasks, entries, pages, partnerId });
    }
  }, [userId, isDemo, loading, tasks, entries, pages, partnerId, persist]);

  const counts = useMemo(() => countsFromEntries(entries), [entries]);

  const myId = isDemo ? DEMO_ME : userId;
  const me: HomePerson | null = useMemo(
    () => (myId ? { id: myId, name: prefs.homeNames?.me?.trim() || "You", color: ME_COLOR, ink: ME_COLOR } : null),
    [myId, prefs.homeNames?.me],
  );
  const partner: HomePerson | null = useMemo(
    () => (partnerId ? { id: partnerId, name: prefs.homeNames?.partner?.trim() || "Partner", color: PARTNER_COLOR, ink: PARTNER_INK } : null),
    [partnerId, prefs.homeNames?.partner],
  );

  /** "Both of you, together": counted once for each of you. Only with a
   * linked partner. */
  const both: HomePerson | null = useMemo(() => (partnerId ? { id: BOTH, name: "Both", color: BOTH_COLOR, ink: BOTH_INK } : null), [partnerId]);

  const sorted = useMemo(() => [...tasks].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)), [tasks]);

  const addTask = useCallback(
    async (input: NewHomeTask) => {
      const sortOrder = tasks.reduce((max, t) => Math.max(max, t.sortOrder), -1) + 1;
      if (isDemo) {
        const created: HomeTask = { id: demoId(), ownerId: DEMO_ME, ...input, name: input.name.trim(), category: input.category.trim(), sortOrder, archived: false };
        setTasks((prev) => [...prev, created]);
        return created;
      }
      const created = await createHomeTask(input, sortOrder);
      setTasks((prev) => [...prev, created]);
      return created;
    },
    [isDemo, tasks],
  );

  const editTask = useCallback(
    async (task: HomeTask, patch: HomeTaskPatch) => {
      const next: HomeTask = { ...task, ...patch, name: (patch.name ?? task.name).trim(), category: (patch.category ?? task.category).trim() };
      setTasks((prev) => prev.map((t) => (t.id === task.id ? next : t)));
      if (isDemo) return;
      try {
        await updateHomeTask(next);
      } catch (err) {
        setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
        throw err;
      }
    },
    [isDemo],
  );

  /** Deletes a task that has never been counted; a counted one is hidden
   * instead, so its history stays in the stats. */
  const removeTask = useCallback(
    async (task: HomeTask) => {
      if (entries.some((e) => e.taskId === task.id)) return;
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      if (isDemo) return;
      try {
        await deleteHomeTask(task.id);
      } catch (err) {
        setTasks((prev) => [...prev, task]);
        throw err;
      }
    },
    [isDemo, entries],
  );

  /** Logs this session's amounts for a task and month, one entry per
   * person with an amount (0 counts as "done 0 times"). */
  const addEntries = useCallback(
    async (taskId: string, month: string, amounts: { personId: string; amount: number }[]) => {
      if (!myId) return;
      const created = amounts.map(({ personId, amount }) => newHomeEntry(myId, taskId, personId, month, amount));
      if (created.length === 0) return;
      setEntries((prev) => [...prev, ...created]);
      if (isDemo) return;
      try {
        for (const entry of created) await addHomeEntry(entry);
      } catch (err) {
        const ids = new Set(created.map((e) => e.id));
        setEntries((prev) => prev.filter((e) => !ids.has(e.id)));
        throw err;
      }
    },
    [isDemo, myId],
  );

  const removeEntry = useCallback(
    async (entry: HomeEntry) => {
      setEntries((prev) => prev.filter((e) => e.id !== entry.id));
      if (isDemo) return;
      try {
        await deleteHomeEntry(entry.id);
      } catch (err) {
        setEntries((prev) => [...prev, entry]);
        throw err;
      }
    },
    [isDemo],
  );

  const sharedPages = useMemo(() => sharedPageSettings(pages), [pages]);

  /** Saves a shared page's picture and write-in rows for the household. */
  const saveSharedPage = useCallback(
    async (page: Pick<SheetPage, "kind" | "name">, next: SheetPageSettings) => {
      const current = [...pages].filter((p) => p.kind === page.kind && p.name === page.name).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
      const base = current ?? (isDemo ? { id: demoId(), ownerId: DEMO_ME, kind: page.kind, name: page.name, icon: null, writeIn: 0, updatedAt: "" } : await newHomeSheetPage(page.kind, page.name));
      const row: HomeSheetPageRow = { ...base, icon: next.icon ?? null, writeIn: next.writeIn ?? 0, updatedAt: new Date().toISOString() };
      setPages((prev) => [...prev.filter((p) => p.id !== row.id), row]);
      if (isDemo) return;
      try {
        await saveHomeSheetPage(row, Boolean(current));
      } catch (err) {
        setPages((prev) => [...prev.filter((p) => p.id !== row.id), ...(current ? [current] : [])]);
        throw err;
      }
    },
    [isDemo, pages],
  );

  /** Carries a shared page's settings over to its new title, dropping the old rows. */
  const renameSharedPage = useCallback(
    async (page: Pick<SheetPage, "kind" | "name">, name: string) => {
      const old = pages.filter((p) => p.kind === page.kind && p.name === page.name);
      const settings = sharedPages[`${page.kind}/${page.name}`];
      if (!old.length || !settings) return;
      await saveSharedPage({ kind: page.kind, name }, settings);
      setPages((prev) => prev.filter((p) => !old.includes(p)));
      if (isDemo) return;
      for (const row of old) await deleteHomeSheetPage(row.id);
    },
    [isDemo, pages, sharedPages, saveSharedPage],
  );

  // Print-only tasks (supplements kept in Log → Supplements) sit on the
  // paper sheet but are never listed or counted in Home.
  const counted = useMemo(() => sorted.filter((t) => !t.printOnly), [sorted]);
  return { tasks: sorted, counted, entries, counts, me, partner, both, sharedPages, loading: !isDemo && loading, error, isDemo, addTask, editTask, removeTask, addEntries, removeEntry, saveSharedPage, renameSharedPage };
}
