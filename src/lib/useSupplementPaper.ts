"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/supabase/AuthContext";
import { useData } from "@/lib/DataContext";
import { getAllItems, withDataLock } from "@/lib/db/indexedDb";
import type { PaperTracking } from "@/lib/aggregations/itemStats";
import type { RawItem } from "@/lib/types";
import { PAPER_DAYS_TABLE, fetchSupplementPaperDays, paperDaysByItem, type PaperDay } from "@/lib/supabase/supplementPaperDays";
import { usePreferences } from "@/lib/usePreferences";
import { useSnapshotCache } from "@/lib/useSnapshotCache";

/** Shared across Log, Trends and Settings for the session, like useHomeTasks. */
let cache: { userId: string; days: PaperDay[] } | null = null;

const TABLES = [PAPER_DAYS_TABLE] as const;

/** How supplements are tracked, yours only: tapped daily in Log ("app") or
 * kept on the printed sheet and entered afterwards by week or month
 * ("paper"), with the supplements switched On paper. */
export function useSupplementTracking() {
  const { prefs, update } = usePreferences();
  const setMethod = useCallback((m: "app" | "paper") => update({ supplementTracking: m }), [update]);
  const onPaper = useMemo(() => new Set(prefs.paperSupplements ?? []), [prefs.paperSupplements]);
  const setOnPaper = useCallback(
    (itemIdentity: string, on: boolean) => {
      const next = new Set(prefs.paperSupplements ?? []);
      if (on) next.add(itemIdentity);
      else next.delete(itemIdentity);
      update({ paperSupplements: [...next] });
    },
    [prefs.paperSupplements, update],
  );
  return { method: prefs.supplementTracking === "paper" ? ("paper" as const) : ("app" as const), setMethod, onPaper, setOnPaper };
}

/** Each supplement's days entered from the paper sheet. `ready` is false
 * until they're known, so nothing is assumed taken on a day that may
 * already be saved. */
export function useSupplementPaperDays() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user?.id ?? null;
  const isDemo = !authLoading && !session;
  const seed = cache && cache.userId === userId ? cache : null;

  const [days, setDays] = useState<PaperDay[]>(() => seed?.days ?? []);
  const [loading, setLoading] = useState(seed === null);
  const [error, setError] = useState(false);

  const { persist } = useSnapshotCache<{ days: PaperDay[] }>({
    feature: "supplement-paper-days-by-item",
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

  /** Shows days just saved (their rows are queued) as entered. */
  const markConfirmed = useCallback((added: PaperDay[]) => {
    setDays((prev) => {
      const seen = new Set(prev.map((d) => `${d.itemIdentity}|${d.date}`));
      return [...prev, ...added.filter((d) => !seen.has(`${d.itemIdentity}|${d.date}`))];
    });
  }, []);

  const byItem = useMemo(() => paperDaysByItem(days), [days]);
  return { byItem, ready: !isDemo && !authLoading && !loading && !error, error, markConfirmed };
}

/** Paper days for Trends, with the supplement rows they belong to (name,
 * category, archived), re-read after every shared refresh, so a supplement
 * entered only from paper is listed under its own name. */
export function useSupplementPaperTracking(): PaperTracking {
  const { byItem } = useSupplementPaperDays();
  const { status, events } = useData();
  const [items, setItems] = useState<RawItem[]>([]);
  useEffect(() => {
    if (status === "loading") return;
    let cancelled = false;
    void withDataLock(() => getAllItems()).then((stored) => {
      if (!cancelled) setItems(stored.filter((i) => i.itemType === "supplement"));
    });
    return () => {
      cancelled = true;
    };
  }, [status, events]);
  return useMemo(() => ({ days: byItem, items: items.filter((i) => byItem.has(i.identity)) }), [byItem, items]);
}
