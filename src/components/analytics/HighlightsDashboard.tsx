"use client";

import { useMemo, useState } from "react";
import { useSupplementPaperDays } from "@/lib/useSupplementPaper";
import { useData } from "@/lib/DataContext";
import { useToday } from "@/lib/useToday";
import { useCheckIns } from "@/lib/useCheckIns";
import { usePreferences } from "@/lib/usePreferences";
import { useWorkoutUnits } from "@/lib/useWorkoutUnits";
import { useVisibleDomains, type TrackedDomain } from "@/lib/visibleDomains";
import { computeAttention, computeHighlights, type AttentionMeasure, type Highlight, type HighlightFormat } from "@/lib/aggregations/highlights";
import { formatMinutes } from "@/lib/aggregations/common";
import { computeAreas, type AreaSummary } from "@/lib/aggregations/areas";
import { LabSparkline } from "@/components/charts/LabMarkerChart";
import { TYPE_ACCENT } from "@/taxonomy/categories";
import { EmptyState, InlineEmpty } from "@/components/ui/EmptyState";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { Methodology } from "@/components/ui/Methodology";
import { ChevronIcon } from "@/components/ui/icons";
import { BEFORE_COLOR, TrendBar, TrendCaption } from "@/components/analytics/TrendList";
import { STOOL_ACCENT } from "@/components/log/logSections";
import { HealthResultsCard, useHealthFlags } from "@/components/analytics/HealthResultsCard";

/** Cards shown before "Show all". */
const VISIBLE_COUNT = 4;

const DOMAIN_ACCENT: Partial<Record<TrackedDomain, string>> = {
  food: TYPE_ACCENT.food,
  supplement: TYPE_ACCENT.supplement,
  habit: TYPE_ACCENT.habit,
  outcome: TYPE_ACCENT.outcome,
  workout: TYPE_ACCENT.workout,
  stool: STOOL_ACCENT,
};

function formatValue(n: number, format: HighlightFormat): string {
  if (format === "minutes") return formatMinutes(n);
  if (format === "score") return n.toFixed(1);
  if (format === "percent") return `${n}%`;
  return n.toLocaleString();
}

function PeriodBar({ value, label, highlight, color, strong }: { value: number; label: string; highlight: Highlight; color: string; strong?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline gap-1.5">
        <span className="text-sm font-semibold tabular-nums" style={{ color: strong ? "var(--text-primary)" : "var(--text-secondary)" }}>
          {formatValue(value, highlight.format)}
        </span>
        <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
          {highlight.unit}
        </span>
        <span className="ml-auto text-xs" style={{ color: "var(--text-muted)" }}>
          {label}
        </span>
      </div>
      <TrendBar pct={highlight.scaleMax > 0 ? (value / highlight.scaleMax) * 100 : 0} color={color} />
    </div>
  );
}

/** One Apple Health-style highlight: the section, what changed, and the
 * two periods as paired bars. Opens its Trends tab when there is one. */
function HighlightCard({ highlight }: { highlight: Highlight }) {
  const accent = (highlight.domain && DOMAIN_ACCENT[highlight.domain]) || "var(--series-berry)";
  const body = (
    <>
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: accent }}>
          {highlight.section}
        </span>
        {highlight.tab && (
          <span className="ml-auto" style={{ color: "var(--text-muted)" }}>
            <ChevronIcon dir="right" size={14} />
          </span>
        )}
      </div>
      <p className="mt-0.5 text-base font-semibold" style={{ color: "var(--text-primary)" }}>
        {highlight.title}
      </p>
      <div className="mt-3 flex flex-col gap-2.5">
        <PeriodBar value={highlight.now} label="Last 30 days" highlight={highlight} color={accent} strong />
        <PeriodBar value={highlight.before} label="30 days before" highlight={highlight} color={BEFORE_COLOR} />
      </div>
    </>
  );
  const cls = "grouped-card block w-full px-3.5 py-3 text-left";
  return highlight.tab ? (
    // A real link, so Back returns here; the dashboard opens at its top.
    <a href={`#${highlight.tab}`} onClick={() => window.scrollTo(0, 0)} className={cls}>
      {body}
    </a>
  ) : (
    <div className={cls}>
      {body}
    </div>
  );
}

/** Latest period first, as the Changed cards read. */
const PERIOD_LABELS = ["Last 30 days", "30–60 days ago", "60–90 days ago"];
const ATTENTION_RULE = "On most tracked days in each of the last three 30-day periods";

/** A persistent outcome: what it is, the rule it met, and each period's
 * share of tracked days. Opens the Trends tab that covers it. */
function AttentionCard({ measure }: { measure: AttentionMeasure }) {
  const periods = [...measure.periods].reverse();
  return (
    <a href={`#${measure.tab}`} onClick={() => window.scrollTo(0, 0)} className="grouped-card block w-full px-3.5 py-3 text-left">
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-secondary)" }}>
          {measure.section}
        </span>
        <span className="ml-auto" style={{ color: "var(--text-muted)" }}>
          <ChevronIcon dir="right" size={14} />
        </span>
      </div>
      <p className="mt-0.5 text-base font-semibold" style={{ color: "var(--text-primary)" }}>
        {measure.title}
      </p>
      <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
        {ATTENTION_RULE}
      </p>
      <div className="mt-3 flex flex-col gap-2.5">
        {periods.map((p, i) => (
          <div key={p.start} className="flex flex-col gap-1">
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm font-semibold tabular-nums" style={{ color: i === 0 ? "var(--text-primary)" : "var(--text-secondary)" }}>
                {Math.round((p.count / p.tracked) * 100)}%
              </span>
              <span className="text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
                {p.count} of {p.tracked} days
              </span>
              <span className="ml-auto shrink-0 text-xs" style={{ color: "var(--text-muted)" }}>
                {PERIOD_LABELS[i]}
              </span>
            </div>
            <TrendBar pct={(p.count / p.tracked) * 100} color={i === 0 ? "var(--series-slate)" : BEFORE_COLOR} />
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-xs" style={{ color: "var(--text-muted)" }}>
        Tracked days: {measure.unit}
      </p>
    </a>
  );
}

/** One area: its name and last-30-days figure, the last 60 days as a line,
 * and a chevron into its tab. A figure already shown under Changed reads
 * "Shown above" instead. */
function AreaRow({ area, shownAbove }: { area: AreaSummary; shownAbove: boolean }) {
  const line = (width: number) =>
    area.trend && <LabSparkline values={area.trend} refLow={null} refHigh={null} width={width} height={24} color="var(--series-slate)" />;
  return (
    <a href={`#${area.tab}`} onClick={() => window.scrollTo(0, 0)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2.5 text-left">
      <span className="flex min-w-0 flex-1 flex-col lg:flex-row lg:items-baseline lg:gap-3">
        <span className="text-sm lg:w-28 lg:shrink-0" style={{ color: "var(--text-primary)" }}>
          {area.label}
        </span>
        <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
          {shownAbove ? (
            "Shown above"
          ) : area.figure == null ? (
            <span style={{ color: "var(--text-muted)" }}>{area.missing}</span>
          ) : (
            <>
              <span className="font-semibold tabular-nums" style={{ color: "var(--text-primary)" }}>
                {area.figure}
              </span>{" "}
              {area.detail}
            </>
          )}
        </span>
      </span>
      <span className="lg:hidden">{line(72)}</span>
      <span className="max-lg:hidden">{line(120)}</span>
      <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
        <ChevronIcon dir="right" size={14} />
      </span>
    </a>
  );
}

/** Trends' overview: what changed most in the last 30 days, across every
 * visible section. */
export function HighlightsDashboard() {
  const { status, events, workoutLogs, stoolLogs, periodLogs } = useData();
  const { checkIns: allCheckIns, loading: checkInsLoading, error: checkInsError, isDemo } = useCheckIns();
  // Check-ins join in once check-ins have loaded.
  const checkIns = useMemo(() => (isDemo || (!checkInsLoading && !checkInsError) ? allCheckIns : []), [allCheckIns, checkInsLoading, checkInsError, isDemo]);
  const { prefs } = usePreferences();
  const { isVisible } = useVisibleDomains();
  const unitByExercise = useWorkoutUnits();
  const today = useToday();
  const calendarToday = useToday({ calendar: true });
  const healthFlags = useHealthFlags(calendarToday);
  const [showAll, setShowAll] = useState(false);

  // Measures with enough data in every period; the persistent ones are Needs attention.
  const measures = useMemo(
    () => computeAttention({ events, stoolLogs, checkIns, today }).filter((m) => !m.domain || isVisible(m.domain)),
    [events, stoolLogs, checkIns, today, isVisible],
  );
  const attention = useMemo(() => measures.filter((m) => m.persistent), [measures]);
  const highlights = useMemo(() => {
    // A persistent finding already shows each period, so its change isn't repeated.
    const replaced = new Set(attention.map((m) => m.replaces));
    return computeHighlights({ events, workoutLogs, stoolLogs, checkIns, unitByExercise, schedules: prefs.itemSchedules ?? {}, today }).filter(
      (h) => (!h.domain || isVisible(h.domain)) && !replaced.has(h.id),
    );
  }, [attention, events, workoutLogs, stoolLogs, checkIns, unitByExercise, prefs.itemSchedules, today, isVisible]);

  const { byItem: paperDays } = useSupplementPaperDays();
  const areas = useMemo(
    () =>
      computeAreas({ events, workoutLogs, stoolLogs, periodLogs, checkIns, unitByExercise, schedules: prefs.itemSchedules ?? {}, today, supplementPaperDays: paperDays }).filter(
        (a) => !a.domain || isVisible(a.domain),
      ),
    [events, workoutLogs, stoolLogs, periodLogs, checkIns, unitByExercise, prefs.itemSchedules, today, isVisible, paperDays],
  );
  const shownIds = useMemo(() => new Set(highlights.map((h) => h.id)), [highlights]);

  if (status === "loading") return <PageSkeleton />;
  if (status === "empty") return <EmptyState />;

  const shown = showAll ? highlights : highlights.slice(0, VISIBLE_COUNT);

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      {measures.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <TrendCaption>Needs attention</TrendCaption>
          {attention.length === 0 ? (
            <div className="grouped-card px-3.5 py-3">
              <p className="text-sm" style={{ color: "var(--text-primary)" }}>
                No tracked measure met this rule
              </p>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                {ATTENTION_RULE}
              </p>
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {attention.map((m) => (
                <AttentionCard key={m.id} measure={m} />
              ))}
            </div>
          )}
        </section>
      )}
      {healthFlags && <HealthResultsCard flags={healthFlags} today={calendarToday} />}
      {(measures.length > 0 || healthFlags) && <TrendCaption>Changed</TrendCaption>}
      {highlights.length === 0 ? (
        <InlineEmpty title="Nothing stands out" description="Highlights appear when something changes compared with the month before." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.map((h) => (
            <HighlightCard key={h.id} highlight={h} />
          ))}
        </div>
      )}
      {highlights.length > VISIBLE_COUNT && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="hit-slop self-start px-3.5 text-sm font-medium" style={{ color: "var(--ui-accent)" }}>
          {showAll ? "Show fewer" : `Show all ${highlights.length}`}
        </button>
      )}

      {areas.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <TrendCaption>Areas</TrendCaption>
          <div className="inset-rows grouped-card [--row-inset:0.875rem]">
            {areas.map((a) => (
              <AreaRow key={a.id} area={a} shownAbove={a.replaces != null && shownIds.has(a.replaces)} />
            ))}
          </div>
          <p className="px-3.5 text-xs" style={{ color: "var(--text-muted)" }}>
            Figures cover the last 30 days, lines the last 60.
          </p>
        </section>
      )}

      <Methodology>
        Each highlight compares the last 30 days, up to yesterday, with the 30 days before. Averages (steps, sleep,
        mood, energy, overwhelm) use only the days with a value. Counts (training days, symptom days, different foods) only
        compare months when both were logged on a similar number of days. Supplements and habits are measured
        against their schedules. Small changes are left out, and the biggest come first. Needs attention lists hard
        or loose stools, a symptom, low mood or energy (a check-in of 2 or less), or high overwhelm (4 or more) when it came up on more than half
        the days it was tracked in each of the last three 30-day periods, each with enough days logged; days nothing
        was logged are left out, never counted as days without it. Areas cover the last 30 days of each section: normal stools
        and symptom days as a share of the days each was tracked, averages over the days with a value, and supplements
        and habits as the average consistency of every active item with a schedule (archived, No schedule and As needed
        left out). Each line point covers 10 days and needs a few days logged; an area logged too little shows no figure.
        Health shows the last blood test&rsquo;s results furthest outside their range (optimal range where set) when
        that test is under a year old, a blood-pressure average of Low or Stage 1 and above from at least three
        readings in the last 30 days, or else the latest weight in those 30 days when it&rsquo;s outside your own goal.
      </Methodology>
    </div>
  );
}
