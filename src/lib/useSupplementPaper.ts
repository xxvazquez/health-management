"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/supabase/AuthContext";
import { PAPER_DAYS_TABLE, fetchSupplementPaperDays } from "@/lib/supabase/supplementPaperDays";
import { usePreferences } from "@/lib/usePreferences";
import { useSnapshotCache } from "@/lib/useSnapshotCache";

/** Shared across Log, Trends and Settings for the session, like useHomeTasks. */
let cache: { userId: string; days: string[] } | null = null;

const TABLES = [PAPER_DAYS_TABLE] as const;

/** How supplements are tracked, yours only: tapped daily in Log ("app") or
 * kept on the printed sheet and entered afterwards by week or month ("paper"). */
export function useSupplementTracking(): { method: "app" | "paper"; setMethod: (m: "app" | "paper") => void } {
  const { prefs, update } = usePreferences();
  const setMethod = useCallback((m: "app" | "paper") => update({ supplementTracking: m }), [update]);
  return { method: prefs.supplementTracking === "paper" ? "paper" : "app", setMethod };
}

/** Days confirmed from the paper sheet. `ready` is false until they're
 * known, so nothing is assumed taken on a day that may already be saved. */
export function useSupplementPaperDays() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user?.id ?? null;
  const isDemo = !authLoading && !session;
  const seed = cache && cache.userId === userId ? cache : null;

  const [days, setDays] = useState<string[]>(() => seed?.days ?? []);
  const [loading, setLoading] = useState(seed === null);
  const [error, setError] = useState(false);

  const { persist } = useSnapshotCache<{ days: string[] }>({
    feature: "supplement-paper-days",
    tables: TABLES,
    userId,
    isDemo: isDemo || authLoading,
    seeded: seed !== null,
    fetcher: async () => ({ days: await fetchSupplementPaperDays() }),
    apply: (data) => {
      setDays(data.days);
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
      cache = { userId, days };
      persist({ days });
    }
  }, [userId, isDemo, loading, days, persist]);

  /** Shows days just saved (their rows are queued) as confirmed. */
  const markConfirmed = useCallback((added: string[]) => {
    setDays((prev) => Array.from(new Set([...prev, ...added])).sort());
  }, []);

  const daySet = useMemo(() => new Set(days), [days]);
  return { days: daySet, ready: !isDemo && !authLoading && !loading && !error, error, markConfirmed };
}
