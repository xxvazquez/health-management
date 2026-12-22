"use client";

import { useMemo, useState } from "react";
import { addDaysToDate, monthStart } from "@/lib/aggregations/common";
import { ChevronIcon } from "@/components/ui/icons";
import { groupIntoPeriodRuns, currentCycleStatus, predictUpcomingPeriods } from "@/lib/aggregations/cycle";
import { PERIOD_INTENSITIES, COLLECTION_METHODS, type RawPeriodLog, type PeriodIntensity, type CollectionMethod } from "@/lib/types";
import { ItemBands, ItemButton, ItemMark } from "./ItemGrid";
import { ScaleButtons } from "./ScaleButtons";
import { reportSaveFailure } from "@/lib/saveFailure";

const FLOW_OPTIONS = PERIOD_INTENSITIES.map((level, i) => ({ value: i, label: level }));

function formatShortDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** "13–16 Oct", or "30 Oct – 2 Nov" across a month boundary. */
function formatDateSpan(from: string, to: string): string {
  if (from.slice(0, 7) === to.slice(0, 7)) return `${Number(from.slice(8))}–${formatShortDate(to)}`;
  return `${formatShortDate(from)} – ${formatShortDate(to)}`;
}

function formatMonthLabel(monthDate: string): string {
  return new Date(`${monthDate}T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

/** Monday-first, always 7-column weeks — includes the trailing days of the
 * previous/next month needed to complete the first/last week, same as any
 * standard month-grid calendar. */
function calendarGridDates(monthDate: string): string[] {
  const first = new Date(`${monthDate}T00:00:00`);
  const startOffset = (first.getDay() + 6) % 7; // days since Monday
  const gridStart = new Date(first);
  gridStart.setDate(gridStart.getDate() - startOffset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart);
    d.setDate(d.getDate() + i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
}

const WEEKDAY_LABELS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

// Ovulation lands ~14 days before the next period; the fertile window is
// the ovulation day plus the five days before it.
const LUTEAL_PHASE_DAYS = 14;
const FERTILE_WINDOW_DAYS = 6;
const FERTILE_FILL = "color-mix(in oklab, var(--brand-wave) 30%, var(--surface-1))";

/** How strongly a recorded day's cell fills with the cycle accent — light
 * flow reads as a pale tint, Super Heavy as a near-solid, saturated fill,
 * so the calendar itself shows flow intensity at a glance. */
const INTENSITY_FILL_PERCENT: Record<PeriodIntensity, number> = {
  Light: 28,
  Medium: 48,
  Heavy: 68,
  "Super Heavy": 88,
};

function shiftMonth(monthDate: string, delta: number): string {
  const d = new Date(`${monthDate}T00:00:00`);
  d.setMonth(d.getMonth() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

/** One compact month — two of these render side by side (stacked on
 * narrow screens) so the calendar fills the card without each day cell
 * growing to fit the space, and without needing a click just to peek at
 * next month. */
function MonthGrid({
  month,
  today,
  date,
  accent,
  recordedByDate,
  predictedDates,
  fertileDates,
  onNavigateToDate,
}: {
  month: string;
  today: string;
  date: string;
  accent: string;
  recordedByDate: Map<string, RawPeriodLog>;
  predictedDates: Set<string>;
  fertileDates: Set<string>;
  onNavigateToDate: (date: string) => void;
}) {
  const grid = useMemo(() => calendarGridDates(month), [month]);
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
        {formatMonthLabel(month)}
      </p>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
        {WEEKDAY_LABELS.map((w) => (
          <span key={w} className="w-8">
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {grid.map((d) => {
          const inMonth = d.slice(0, 7) === month.slice(0, 7);
          const recorded = recordedByDate.get(d);
          const predicted = !recorded && predictedDates.has(d);
          const fertile = !recorded && !predicted && fertileDates.has(d);
          const isToday = d === today;
          const isSelected = d === date;
          const fillPercent = recorded ? INTENSITY_FILL_PERCENT[recorded.intensity] : null;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onNavigateToDate(d)}
              className="flex h-8 w-8 flex-col items-center justify-center rounded-md text-xs transition-colors"
              style={{
                background: fillPercent != null
                  ? `color-mix(in oklab, ${accent} ${fillPercent}%, var(--surface-1))`
                  : predicted
                    ? `color-mix(in oklab, ${accent} 16%, var(--surface-1))`
                    : fertile
                      ? FERTILE_FILL
                      : "transparent",
                color: fillPercent != null ? (fillPercent >= 80 ? "var(--on-accent)" : fillPercent >= 55 ? "var(--on-accent-mid)" : "var(--text-primary)") : inMonth ? "var(--text-primary)" : "var(--text-muted)",
                border: isSelected ? `2px solid ${accent}` : isToday ? `1px solid ${accent}` : "1px solid transparent",
                // Only a bare (untracked) day dims for being outside the
                // current month — a recorded, predicted or fertile day
                // stays at full strength regardless, so a real period
                // logged in the trailing/leading days of the grid never
                // gets mistaken for a dimmer "predicted" one.
                opacity: !recorded && !predicted && !fertile && !inMonth ? 0.4 : 1,
              }}
            >
              {Number(d.slice(8, 10))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CycleTab({
  periodLogs,
  date,
  today,
  isDemoData,
  accent,
  onSetDay,
  onClearDay,
  onNavigateToDate,
}: {
  periodLogs: RawPeriodLog[];
  /** The Log page's globally selected day — Current Cycle reads/edits this
   * date's entry, same as every other tab logs against it. */
  date: string;
  today: string;
  isDemoData: boolean;
  accent: string;
  onSetDay: (date: string, intensity: PeriodIntensity, collectionMethods: CollectionMethod[]) => Promise<unknown>;
  onClearDay: (date: string) => Promise<unknown>;
  onNavigateToDate: (date: string) => void;
}) {
  const [calendarMonth, setCalendarMonth] = useState(() => monthStart(date));
  // Stepping the day into another month brings the calendar along.
  const [shownDateMonth, setShownDateMonth] = useState(() => monthStart(date));
  if (monthStart(date) !== shownDateMonth) {
    setShownDateMonth(monthStart(date));
    setCalendarMonth(monthStart(date));
  }
  const [pending, setPending] = useState(false);

  const runs = useMemo(() => groupIntoPeriodRuns(periodLogs), [periodLogs]);
  const status = useMemo(() => currentCycleStatus(runs, date), [runs, date]);
  const predictions = useMemo(() => predictUpcomingPeriods(runs, 3, today), [runs, today]);

  const selectedEntry = useMemo(() => periodLogs.find((l) => l.date === date) ?? null, [periodLogs, date]);

  const recordedByDate = useMemo(() => new Map(periodLogs.map((l) => [l.date, l])), [periodLogs]);
  // Shaded band is the expected period only (expectedStart through its
  // typical length) — NOT earliest-to-latest-start plus length. That wider
  // span is real uncertainty info (shown as text at the top
  // instead), but painting it on the calendar made one predicted period
  // look like an 11+ day blob whenever recent cycles varied at all, and
  // let adjacent predictions visually merge into each other.
  const predictedDates = useMemo(() => {
    const set = new Set<string>();
    for (const p of predictions) {
      let d = p.expectedStart;
      const end = addDaysToDate(p.expectedStart, p.expectedLength - 1);
      while (d <= end) {
        set.add(d);
        d = addDaysToDate(d, 1);
      }
    }
    return set;
  }, [predictions]);

  // Fertile window per predicted cycle: ovulation ~14 days before that
  // period's expected start, plus the five days leading up to it. Same
  // prediction source as the shaded band above, so it only shows once
  // there are enough recorded cycles to project from.
  const fertileDates = useMemo(() => {
    const set = new Set<string>();
    for (const p of predictions) {
      const ovulation = addDaysToDate(p.expectedStart, -LUTEAL_PHASE_DAYS);
      let d = addDaysToDate(ovulation, -(FERTILE_WINDOW_DAYS - 1));
      while (d <= ovulation) {
        set.add(d);
        d = addDaysToDate(d, 1);
      }
    }
    return set;
  }, [predictions]);

  async function setIntensity(level: PeriodIntensity) {
    if (isDemoData || pending) return;
    setPending(true);
    try {
      if (selectedEntry?.intensity === level) {
        await onClearDay(date);
      } else {
        await onSetDay(date, level, selectedEntry?.collectionMethods ?? []);
      }
    } catch (err) {
      reportSaveFailure(err);
    } finally {
      setPending(false);
    }
  }

  async function toggleCollectionMethod(method: CollectionMethod) {
    if (isDemoData || pending || !selectedEntry) return;
    setPending(true);
    const methods = selectedEntry.collectionMethods.includes(method)
      ? selectedEntry.collectionMethods.filter((m) => m !== method)
      : [...selectedEntry.collectionMethods, method];
    try {
      await onSetDay(date, selectedEntry.intensity, methods);
    } catch (err) {
      reportSaveFailure(err);
    } finally {
      setPending(false);
    }
  }

  const secondMonth = useMemo(() => shiftMonth(calendarMonth, 1), [calendarMonth]);
  const thirdMonth = useMemo(() => shiftMonth(calendarMonth, 2), [calendarMonth]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-1 text-sm group-data-[layout=desktop]/log:pl-10">
        <span>
          {status.onPeriod ? `Day ${status.periodDay} of your period` : status.cycleDay != null ? `Day ${status.cycleDay} of your cycle` : "No period recorded yet"}
        </span>
        {!status.onPeriod && predictions[0] && (
          <span style={{ color: "var(--text-secondary)" }}>
            Next period around {formatShortDate(predictions[0].expectedStart)}
            {predictions[0].earliestStart !== predictions[0].latestStart && ` (${formatDateSpan(predictions[0].earliestStart, predictions[0].latestStart)})`}
          </span>
        )}
      </div>

      <ItemBands
        bands={[
          {
            key: "flow",
            title: "Period flow",
            content: (
              <div className="flex max-w-lg items-center py-1.5">
                <ScaleButtons
                  label="Period flow"
                  options={FLOW_OPTIONS}
                  value={selectedEntry ? PERIOD_INTENSITIES.indexOf(selectedEntry.intensity) : null}
                  onPick={(i) => void setIntensity(PERIOD_INTENSITIES[i])}
                />
              </div>
            ),
          },
          selectedEntry
            ? {
                key: "collection",
                title: "Collection method",
                names: [...COLLECTION_METHODS],
                content: COLLECTION_METHODS.map((method) => {
                  const on = selectedEntry.collectionMethods.includes(method);
                  return <ItemButton key={method} name={method} mark={<ItemMark doses={on ? 1 : 0} />} on={on} onTap={() => void toggleCollectionMethod(method)} />;
                }),
              }
            : {
                key: "collection",
                title: "Collection method",
                content: (
                  <p className="flex min-h-9 items-center text-sm" style={{ color: "var(--text-secondary)" }}>
                    Pick the flow first.
                  </p>
                ),
              },
        ]}
      />

      <section aria-label="Period calendar" className="flex flex-col gap-3 border-t pt-2 group-data-[layout=desktop]/log:pl-10" style={{ borderColor: "var(--log-line)" }}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Period calendar</h3>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setCalendarMonth((m) => shiftMonth(m, -1))}
              className="tap-target flex h-7 w-7 items-center justify-center rounded-md"
              style={{ color: "var(--text-secondary)" }}
              aria-label="Previous month"
            >
              <ChevronIcon dir="left" size={15} />
            </button>
            <button
              type="button"
              onClick={() => setCalendarMonth((m) => shiftMonth(m, 1))}
              className="tap-target flex h-7 w-7 items-center justify-center rounded-md"
              style={{ color: "var(--text-secondary)" }}
              aria-label="Next month"
            >
              <ChevronIcon dir="right" size={15} />
            </button>
          </div>
        </div>

        {/* Compact months, not one stretched to the card's full width —
         * fills the space without either the day cells growing or needing
         * an extra click to see what's coming. 2-up down to tablet, 3-up on
         * desktop where there's still room to spare; stacks on mobile. */}
        <div className="flex flex-wrap justify-center gap-x-8 gap-y-5 lg:justify-start">
          <MonthGrid month={calendarMonth} today={today} date={date} accent={accent} recordedByDate={recordedByDate} predictedDates={predictedDates} fertileDates={fertileDates} onNavigateToDate={onNavigateToDate} />
          <MonthGrid month={secondMonth} today={today} date={date} accent={accent} recordedByDate={recordedByDate} predictedDates={predictedDates} fertileDates={fertileDates} onNavigateToDate={onNavigateToDate} />
          <div className="hidden xl:block">
            <MonthGrid month={thirdMonth} today={today} date={date} accent={accent} recordedByDate={recordedByDate} predictedDates={predictedDates} fertileDates={fertileDates} onNavigateToDate={onNavigateToDate} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-xs lg:justify-start" style={{ color: "var(--text-secondary)" }}>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: `color-mix(in oklab, ${accent} 55%, var(--surface-1))` }} />
            Cycle day
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: `color-mix(in oklab, ${accent} 16%, var(--surface-1))` }} />
            Predicted
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: FERTILE_FILL }} />
            Fertile window
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ border: `1px solid ${accent}` }} />
            Today
          </span>
        </div>
      </section>
    </div>
  );
}
