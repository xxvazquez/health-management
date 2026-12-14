"use client";

import { useEffect, useMemo, useState, type ComponentType } from "react";
import clsx from "clsx";
import { useVisibleDomains, type TrackedDomain } from "@/lib/visibleDomains";
import { TYPE_ACCENT } from "@/taxonomy/categories";
import { FoodDashboard } from "@/components/analytics/FoodDashboard";
import { SupplementsDashboard } from "@/components/analytics/SupplementsDashboard";
import { HabitsDashboard } from "@/components/analytics/HabitsDashboard";
import { DigestionDashboard } from "@/components/analytics/DigestionDashboard";
import { WorkoutDashboard } from "@/components/analytics/WorkoutDashboard";
import { CycleDashboard } from "@/components/analytics/CycleDashboard";
import { PatternsDashboard } from "@/components/analytics/PatternsDashboard";
import { HighlightsDashboard } from "@/components/analytics/HighlightsDashboard";
import { HomeDashboard } from "@/components/analytics/HomeDashboard";
import { HOME_ACCENT } from "@/components/log/logSections";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { PageHeading } from "@/components/ui/PageHeading";
import { TrendsActionsSlot } from "@/components/analytics/TrendsActions";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { useData } from "@/lib/DataContext";
import { useScrollEdge } from "@/lib/useScrollEdge";

/** One page for every analytics dashboard, switched by a Log-style tab bar
 * (`/analytics#food`) instead of one sidebar entry each. Highlights comes
 * first, an overview of what changed across the sections. Each tab is gated
 * by the same Manage visibility rule its Log tab uses (`isVisible`);
 * Patterns follows Symptoms since it's built on symptom associations. The
 * dashboards render their own empty states; a date-range filter goes into
 * the title row through `TrendsActions`.
 * Each tab mirrors a Log tracking domain. Blood/lab analysis lives on
 * Health → Results, not here. */
const TABS: { id: string; label: string; domain?: TrackedDomain; accent: string; Component: ComponentType; hasSections?: boolean }[] = [
  { id: "highlights", label: "Highlights", accent: "var(--ui-accent)", Component: HighlightsDashboard },
  { id: "food", label: "Food", domain: "food", accent: TYPE_ACCENT.food, Component: FoodDashboard, hasSections: true },
  { id: "supplements", label: "Supplements", domain: "supplement", accent: TYPE_ACCENT.supplement, Component: SupplementsDashboard },
  { id: "habits", label: "Habits", domain: "habit", accent: TYPE_ACCENT.habit, Component: HabitsDashboard },
  { id: "digestion", label: "Digestion", domain: "stool", accent: "var(--series-indigo)", Component: DigestionDashboard },
  { id: "workout", label: "Workout", domain: "workout", accent: TYPE_ACCENT.workout, Component: WorkoutDashboard },
  { id: "cycle", label: "Cycle", domain: "cycle", accent: "var(--series-4)", Component: CycleDashboard },
  { id: "patterns", label: "Patterns", domain: "outcome", accent: "var(--series-berry)", Component: PatternsDashboard },
  { id: "home", label: "Home", domain: "home", accent: HOME_ACCENT, Component: HomeDashboard },
];

export default function AnalyticsPage() {
  const { isVisible, domainOrder } = useVisibleDomains();
  const { status } = useData();
  // Same order as Log's tabs (Settings → Visible sections).
  // Highlights leads while any section is visible.
  const visibleTabs = useMemo(() => {
    const sections = TABS.filter((t) => t.domain && isVisible(t.domain)).sort(
      (a, b) => domainOrder.indexOf(a.domain!) - domainOrder.indexOf(b.domain!),
    );
    return sections.length > 0 ? [TABS[0], ...sections] : [];
  }, [isVisible, domainOrder]);

  // Starts at the first tab ("highlights") for a match with the statically-
  // rendered HTML, then syncs to the URL hash on mount (and on every
  // back/forward) — reading `location` in the initializer would be a
  // hydration mismatch.
  const [tabId, setTabId] = useState<string>(TABS[0].id);
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);
  const tabsEdge = useScrollEdge<HTMLDivElement>();

  useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.replace("#", "");
      // Blood analysis moved to Health → Results.
      if (id === "labs") {
        window.location.replace("/medical/#results");
        return;
      }
      if (TABS.some((t) => t.id === id)) setTabId(id);
      // Back from a highlight to the bare page returns to the first tab.
      else if (!id) setTabId(TABS[0].id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  function selectTab(id: string) {
    setTabId(id);
    if (typeof window !== "undefined") window.history.replaceState(null, "", `#${id}`);
  }

  const active = visibleTabs.find((t) => t.id === tabId) ?? visibleTabs[0];

  // Which sections show depends on the data, so wait for it rather than
  // flashing a partial tab list or "every section is hidden".
  if (status === "loading") return <PageSkeleton />;
  if (!active) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeading>Trends</PageHeading>
        <p className="py-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
          Every section is hidden — turn one back on from Settings.
        </p>
      </div>
    );
  }

  const ActiveDashboard = active.Component;

  return (
    <div className="flex flex-col gap-6">
      {/* Stable neutral rule on the page heading — the per-domain colour
          lives on the tab rail and the charts (the Log↔Trends mirror),
          not on the page chrome, which shouldn't flip through eight hues
          as you switch tabs. */}
      <PageHeading actions={<div ref={setActionsSlot} className="flex items-center" />}>Trends</PageHeading>

      {/* Sticky on mobile for the plain single-scroll dashboards, so the
          domain switcher stays reachable. On Food it isn't — Food's own
          section tabs take the sticky slot there instead (two stacked
          sticky bars would eat half a phone screen). Always sticky on `lg`. */}
      <div
        ref={tabsEdge}
        className={clsx(
          "-mx-4 bg-[var(--page-backdrop)] px-4 py-1.5 sm:-mx-6 sm:px-6 lg:sticky lg:top-0 lg:z-20 lg:-mx-8 lg:px-8",
          !active.hasSections && "sticky top-0 z-20",
        )}
      >
        <SegmentedTabs
          ariaLabel="Trends dashboard"
          items={visibleTabs.map((t) => ({ id: t.id, label: t.label, accent: t.accent }))}
          activeId={active.id}
          onSelect={selectTab}
        />
      </div>

      <TrendsActionsSlot.Provider value={actionsSlot}>
        <ActiveDashboard />
      </TrendsActionsSlot.Provider>
    </div>
  );
}
