"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/supabase/AuthContext";
import {
  deleteSupplementMonthTotal,
  fetchSupplementMonthTotals,
  monthTotal,
  saveSupplementMonthTotal,
  type SupplementMonthTotal,
} from "@/lib/supabase/supplementTotals";
import { usePreferences } from "@/lib/usePreferences";
import type { SupplementPaper } from "@/lib/aggregations/supplementTotals";
import { useSnapshotCache } from "@/lib/useSnapshotCache";

/** Shared across Log, Trends and Settings for the session, like useHomeTasks. */
let cache: { userId: string; totals: SupplementMonthTotal[] } | null = null;

const TABLES = ["supplement_month_totals"] as const;

/** How supplements are tracked, yours only: daily in Log ("app") or on the
 * printed sheet with a monthly total per supplement ("paper"). */
export function useSupplementTracking(): { method: "app" | "paper"; setMethod: (m: "app" | "paper") => void } {
  const { prefs, update } = usePreferences();
  const setMethod = useCallback((m: "app" | "paper") => update({ supplementTracking: m }), [update]);
  return { method: prefs.supplementTracking === "paper" ? "paper" : "app", setMethod };
}

/** Monthly supplement totals entered from the paper sheet. */
export function useSupplementTotals() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user?.id ?? null;
  const isDemo = !authLoading && !session;
  const seed = cache && cache.userId === userId ? cache : null;

  const [totals, setTotals] = useState<SupplementMonthTotal[]>(() => seed?.totals ?? []);
  const [loading, setLoading] = useState(seed === null);
  const [error, setError] = useState(false);

  const { persist } = useSnapshotCache<{ totals: SupplementMonthTotal[] }>({
    feature: "supplement-totals",
    tables: TABLES,
    userId,
    isDemo: isDemo || authLoading,
    seeded: seed !== null,
    fetcher: async () => ({ totals: await fetchSupplementMonthTotals() }),
    apply: (data) => {
      setTotals(data.totals);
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
      cache = { userId, totals };
      persist({ totals });
    }
  }, [userId, isDemo, loading, totals, persist]);

  /** Sets one supplement's total for a month; null clears it (back to "not entered"). */
  const setTotal = useCallback(
    async (itemId: string, month: string, doses: number | null) => {
      const existing = totals.find((t) => t.itemId === itemId && t.month === month);
      const before = totals;
      if (doses == null) {
        if (!existing) return;
        setTotals((prev) => prev.filter((t) => t.id !== existing.id));
        if (isDemo) return;
        try {
          await deleteSupplementMonthTotal(existing.id);
        } catch (err) {
          setTotals(before);
          throw err;
        }
        return;
      }
      const next = monthTotal(existing, itemId, month, doses);
      setTotals((prev) => [...prev.filter((t) => t.id !== next.id), next]);
      if (isDemo) return;
      try {
        await saveSupplementMonthTotal(next);
      } catch (err) {
        setTotals(before);
        throw err;
      }
    },
    [totals, isDemo],
  );

  return { totals, loading: !isDemo && loading, error, setTotal };
}

/** What daily analytics need to leave paper-tracked days out. */
export function useSupplementPaper(): { paper: SupplementPaper; totals: SupplementMonthTotal[] } {
  const { method } = useSupplementTracking();
  const { totals } = useSupplementTotals();
  const paper = useMemo(() => ({ active: method === "paper", months: new Set(totals.map((t) => t.month)) }), [method, totals]);
  return { paper, totals };
}
