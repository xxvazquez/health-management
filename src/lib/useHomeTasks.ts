"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/supabase/AuthContext";
import {
  clearHomeCount,
  createHomeTask,
  deleteHomeTask,
  fetchHomeData,
  saveHomeCount,
  updateHomeTask,
  type HomeCount,
  type HomeTask,
  type HomeTaskPatch,
  type NewHomeTask,
} from "@/lib/supabase/homeTasks";
import { buildDemoHomeCounts, buildDemoHomeTasks, DEMO_ME, DEMO_PARTNER } from "@/lib/demoHome";
import { usePreferences } from "@/lib/usePreferences";
import { useSnapshotCache } from "@/lib/useSnapshotCache";

type HomeData = { tasks: HomeTask[]; counts: HomeCount[]; partnerId: string | null };

/** Module-level cache so Log, Trends and Settings share one state across
 * client-side navigation — same pattern as useCoffee. */
let cache: ({ userId: string } & HomeData) | null = null;

const HOME_TABLES = ["home_tasks", "home_task_counts"] as const;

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

function demoId(): string {
  return `demo-home-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

const sameSlot = (c: HomeCount, taskId: string, personId: string, month: string) => c.taskId === taskId && c.personId === personId && c.month === month;

/** The monthly home and self-care task counts behind Log → Home and
 * Trends → Home. */
export function useHomeTasks() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user?.id ?? null;
  const isDemo = !authLoading && !session;
  const seed = cache && cache.userId === userId ? cache : null;
  const { prefs } = usePreferences();

  const [tasks, setTasks] = useState<HomeTask[]>(() => seed?.tasks ?? buildDemoHomeTasks());
  const [counts, setCounts] = useState<HomeCount[]>(() => seed?.counts ?? buildDemoHomeCounts());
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
      setCounts(data.counts);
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
      cache = { userId, tasks, counts, partnerId };
      persist({ tasks, counts, partnerId });
    }
  }, [userId, isDemo, loading, tasks, counts, partnerId, persist]);

  const myId = isDemo ? DEMO_ME : userId;
  const me: HomePerson | null = useMemo(
    () => (myId ? { id: myId, name: prefs.homeNames?.me?.trim() || "You", color: ME_COLOR, ink: ME_COLOR } : null),
    [myId, prefs.homeNames?.me],
  );
  const partner: HomePerson | null = useMemo(
    () => (partnerId ? { id: partnerId, name: prefs.homeNames?.partner?.trim() || "Partner", color: PARTNER_COLOR, ink: PARTNER_INK } : null),
    [partnerId, prefs.homeNames?.partner],
  );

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
      if (counts.some((c) => c.taskId === task.id)) return;
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      if (isDemo) return;
      try {
        await deleteHomeTask(task.id);
      } catch (err) {
        setTasks((prev) => [...prev, task]);
        throw err;
      }
    },
    [isDemo, counts],
  );

  /** Sets one person's count for a task and month; null clears it back to
   * "not counted". */
  const setCount = useCallback(
    async (taskId: string, personId: string, month: string, value: number | null) => {
      const previous = counts.find((c) => sameSlot(c, taskId, personId, month)) ?? null;
      if ((previous?.count ?? null) === value) return;
      setCounts((prev) => {
        const rest = prev.filter((c) => !sameSlot(c, taskId, personId, month));
        return value === null ? rest : [...rest, { taskId, personId, month, count: value }];
      });
      if (isDemo) return;
      try {
        if (value === null) await clearHomeCount(taskId, personId, month);
        else await saveHomeCount({ taskId, personId, month, count: value });
      } catch (err) {
        setCounts((prev) => [...prev.filter((c) => !sameSlot(c, taskId, personId, month)), ...(previous ? [previous] : [])]);
        throw err;
      }
    },
    [isDemo, counts],
  );

  return { tasks: sorted, counts, me, partner, loading: !isDemo && loading, error, isDemo, addTask, editTask, removeTask, setCount };
}
