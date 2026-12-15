"use client";

import { addDaysToDate, listDatesBetween } from "@/lib/aggregations/common";

const CELL = 13;
const GAP = 3;
const TRACK = `repeat(7, ${CELL}px)`;

/** Monday-based weekday index (0 = Mon … 6 = Sun) for a YYYY-MM-DD date. */
function mondayIndex(date: string): number {
  return (new Date(`${date}T00:00:00`).getDay() + 6) % 7;
}

/** The seven weekday initials, on the same 7-column track as a
 * `HabitMonthGrid` so they line up above it. */
export function HabitGridWeekdays() {
  return (
    <div className="grid" style={{ gridTemplateColumns: TRACK, gap: GAP }}>
      {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
        <span key={i} className="text-center text-xs font-medium" style={{ color: "var(--text-muted)" }}>
          {d}
        </span>
      ))}
    </div>
  );
}

/** One month of a habit's history as a small calendar grid — a solid
 * accent cell for every completed day, a faint one for every other day in
 * the month, fainter still for days outside the habit's tracked window or
 * off its schedule. With `shade`, a completed day is lighter or darker by
 * its logged value (0 = lightest, 1 = full colour). */
export function HabitMonthGrid({
  monthAnchor,
  completedDates,
  firstTrackedDate,
  today,
  color,
  isScheduled = () => true,
  shade,
}: {
  /** Any YYYY-MM-DD inside the month to show. */
  monthAnchor: string;
  completedDates: Set<string>;
  firstTrackedDate: string;
  today: string;
  color: string;
  /** False for a day the schedule doesn't expect. */
  isScheduled?: (date: string) => boolean;
  shade?: (date: string) => number | null;
}) {
  const ym = monthAnchor.slice(0, 7);
  const firstOfMonth = `${ym}-01`;
  const gridStart = addDaysToDate(firstOfMonth, -mondayIndex(firstOfMonth));
  const [y, m] = ym.split("-").map(Number);
  const lastOfMonth = new Date(y, m, 0);
  const lastISO = `${ym}-${String(lastOfMonth.getDate()).padStart(2, "0")}`;
  const gridEnd = addDaysToDate(lastISO, 6 - mondayIndex(lastISO));

  const days = listDatesBetween(gridStart, gridEnd);

  return (
    <div className="grid" style={{ gridTemplateColumns: TRACK, gap: GAP }}>
      {days.map((date) => {
        const inMonth = date.slice(0, 7) === ym;
        if (!inMonth) return <span key={date} style={{ width: CELL, height: CELL }} aria-hidden="true" />;
        const done = completedDates.has(date);
        const inPlay = date <= today && date >= firstTrackedDate && isScheduled(date);
        const level = done && shade ? shade(date) : null;
        return (
          <span
            key={date}
            title={`${date}: ${done ? "logged" : date > today ? "upcoming" : "not logged"}`}
            style={{
              width: CELL,
              height: CELL,
              borderRadius: 3,
              background: done
                ? level != null
                  ? `color-mix(in oklab, ${color} ${Math.round(40 + 60 * level)}%, var(--surface-1))`
                  : color
                : inPlay
                  ? "var(--gridline)"
                  : "color-mix(in oklab, var(--gridline) 38%, transparent)",
            }}
          />
        );
      })}
    </div>
  );
}

const MONTH_LETTERS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const YEAR_BAR_AREA = 44;

/** Twelve bars, one per calendar month, height proportional to that
 * month's consistency (or, without `showPct`, to its days against the
 * busiest month), with the number of days completed that month sitting
 * above the bar. A month with no tracked days has no bar at all (just its
 * letter), so "nothing logged" and "logged, but rarely" never look alike. */
export function HabitYearBars({
  monthly,
  color,
  showPct = true,
}: {
  /** Exactly 12 entries, Jan→Dec; `pct` null for a month with no tracked days. */
  monthly: { pct: number | null; done: number }[];
  color: string;
  /** False when `pct` is only a bar height, never a consistency score. */
  showPct?: boolean;
}) {
  return (
    <div className="grid items-end" style={{ gridTemplateColumns: "repeat(12, 1fr)", gap: 3 }}>
      {monthly.map((mo, i) => (
        <div key={i} className="flex flex-col items-center">
          <div
            className="flex w-full flex-col items-center justify-end"
            style={{ height: YEAR_BAR_AREA + 16 }}
            title={mo.pct != null ? `${MONTH_LETTERS[i]}: ${mo.done} days${showPct ? `, ${Math.round(mo.pct)}%` : ""}` : undefined}
          >
            {mo.pct != null && mo.done > 0 && (
              <span className="text-xs leading-none tabular-nums" style={{ color: "var(--text-muted)" }}>
                {mo.done}
              </span>
            )}
            {mo.pct != null && (
              <span
                className="mt-0.5 w-full rounded-t-sm"
                style={{ height: Math.max(2, Math.round((mo.pct / 100) * YEAR_BAR_AREA)), background: color }}
              />
            )}
          </div>
          <span
            className="w-full border-t pt-0.5 text-center text-xs font-medium leading-none"
            style={{ color: "var(--text-muted)", borderColor: "var(--gridline)" }}
          >
            {MONTH_LETTERS[i]}
          </span>
        </div>
      ))}
    </div>
  );
}
