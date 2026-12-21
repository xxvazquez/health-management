"use client";

import { useMemo } from "react";
import { useData } from "@/lib/DataContext";
import { usePreferences } from "@/lib/usePreferences";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { Methodology } from "@/components/ui/Methodology";
import { AdherenceCardGrid } from "@/components/analytics/AdherenceCardGrid";
import { supplementStats } from "@/lib/aggregations/supplements";
import { TYPE_ACCENT } from "@/taxonomy/categories";
import { useSupplementPaperTracking } from "@/lib/useSupplementPaper";

export function SupplementsDashboard() {
  const { status, events } = useData();
  const { prefs } = usePreferences();
  const paper = useSupplementPaperTracking();

  // Fiber is logged here but tracked for its digestive relevance — its
  // stats live on the Stool dashboard.
  const stats = useMemo(
    () =>
      supplementStats(
        events.filter((e) => !(e.itemType === "supplement" && e.category === "Fiber")),
        { days: paper.days, items: paper.items.filter((i) => i.category !== "Fiber") },
      ),
    [events, paper],
  );

  if (status === "loading") return <PageSkeleton />;
  if (status === "empty") return <EmptyState />;

  return (
    <div className="flex flex-col gap-5">
      <AdherenceCardGrid stats={stats} events={events} accent={TYPE_ACCENT.supplement} noun="supplement" schedules={prefs.itemSchedules} paperDays={paper.days} />

      <Methodology>
        A day counts once the supplement has been logged or entered from paper, through to today — or, for an
        archived supplement, to its last log or paper day. Consistency is measured against its schedule (Settings → the supplement →
        Schedule): every day by default, a set number of times a week, or specific weekdays, where days off the
        schedule never count as misses. Set to As needed, it shows only the days, never a consistency score. Only days you logged in the app or entered from paper count, so a day
        with neither is never a miss, and an item with fewer than 7 scheduled days shows as New. Archiving hides it from new logging; its history stays here.
      </Methodology>
    </div>
  );
}
