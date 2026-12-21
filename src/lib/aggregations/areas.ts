import type { CanonicalEvent, RawPeriodLog, RawStoolLog, RawWorkoutLog, WorkoutUnit } from "@/lib/types";
import type { CheckIn } from "@/lib/supabase/checkins";
import type { TrackedDomain } from "@/lib/visibleDomains";
import { ANALYTICS_START_DATE } from "@/lib/config";
import { INPUT_KIND } from "@/taxonomy/inputKinds";
import { withPaperDays } from "./paperLog";
import { addDaysToDate, daysBetween, formatMinutes, symptomTrackedDates, trackedDatesForType, type DateRange } from "./common";
import { bristolAssessedDates, bristolTypeDates } from "./digestion";
import { currentCycleStatus, groupIntoPeriodRuns, predictUpcomingPeriods } from "./cycle";
import { computeItemStatsForFilter, type PaperTracking } from "./itemStats";
import { adherenceStanding, isUnscheduled, scheduledAdherence, type ItemSchedule } from "./schedule";
import { highlightWindows, MIN_CHECKIN_DAYS, MIN_SYMPTOM_TRACKED_DAYS, MIN_VALUE_DAYS } from "./highlights";

/** The trend line: this many points of this many days, the last ending yesterday. */
const TREND_POINTS = 6;
const POINT_DAYS = 10;
/** Fewer points with a value than this and no line is drawn. */
const MIN_TREND_POINTS = 4;
/** Fewest days with a value behind one point (symptoms: tracked days). */
const MIN_POINT_DAYS = 3;
const MIN_POINT_SYMPTOM_DAYS = 5;

export interface AreaSummary {
  id: string;
  label: string;
  /** The last 30 days' figure ("45%", "Day 5"), or null when there is too little to show. */
  figure: string | null;
  /** What the figure is ("of days with a movement logged were normal"). */
  detail: string;
  /** Raw value behind the figure, null alongside it. */
  value: number | null;
  /** Shown in place of a figure when there is too little data. */
  missing: string;
  /** One value per 10-day point over the last 60 days, null where too little
   * was logged; null as a whole when the line wouldn't say anything. */
  trend: (number | null)[] | null;
  /** The Changed highlight that shows this same figure, if any. */
  replaces: string | null;
  domain: TrackedDomain | null;
  tab: string;
}

export interface AreaInput {
  events: CanonicalEvent[];
  workoutLogs: RawWorkoutLog[];
  stoolLogs: RawStoolLog[];
  periodLogs: RawPeriodLog[];
  checkIns: CheckIn[];
  unitByExercise: Map<string, WorkoutUnit>;
  schedules: Record<string, ItemSchedule>;
  today: string;
  /** Supplements' days entered from the paper sheet, with their item rows. */
  supplementPaper?: PaperTracking;
}

/** The six 10-day stretches the trend line reads, oldest first. */
export function trendPoints(today: string): DateRange[] {
  const end = highlightWindows(today).now.end;
  return Array.from({ length: TREND_POINTS }, (_, i) => {
    const last = addDaysToDate(end, -(TREND_POINTS - 1 - i) * POINT_DAYS);
    return { start: addDaysToDate(last, -(POINT_DAYS - 1)), end: last };
  });
}

const inRange = (date: string, r: DateRange) => date >= r.start && date <= r.end;

function trendOf(points: DateRange[], at: (r: DateRange) => number | null): (number | null)[] | null {
  const values = points.map(at);
  return values.filter((v) => v != null).length >= MIN_TREND_POINTS ? values : null;
}

/** Share of `tracked` days in the range that are in `hit`, as a percentage. */
function shareIn(tracked: Set<string>, hit: Set<string>, r: DateRange, min: number): number | null {
  const days = [...tracked].filter((d) => inRange(d, r));
  return days.length < min ? null : (days.filter((d) => hit.has(d)).length / days.length) * 100;
}

/** Average of the day values in the range. */
function averageIn(values: Map<string, number>, r: DateRange, min: number): number | null {
  const inside = [...values].filter(([d]) => inRange(d, r)).map(([, v]) => v);
  return inside.length < min ? null : inside.reduce((n, v) => n + v, 0) / inside.length;
}

/** A day's value (the highest, if logged twice). */
function byDate<T>(rows: T[], date: (r: T) => string, value: (r: T) => number | null): Map<string, number> {
  const m = new Map<string, number>();
  for (const row of rows) {
    const v = value(row);
    if (v == null) continue;
    m.set(date(row), Math.max(m.get(date(row)) ?? -Infinity, v));
  }
  return m;
}

const pctText = (v: number) => `${Math.round(v)}%`;
const scoreText = (v: number) => (Math.round(v * 10) / 10).toFixed(1);

/**
 * One summary per area, in a fixed order: the last 30 days' figure and the
 * last 60 days as a line. Each area follows its own section's rules: rates
 * divide by the days that section was tracked, averages use only days with
 * a value, and supplements and habits follow their schedules. An area never
 * logged is left out; one logged too little shows no figure and no line.
 */
export function computeAreas(input: AreaInput): AreaSummary[] {
  const { workoutLogs, periodLogs, checkIns, unitByExercise, schedules, today } = input;
  // Everything but workouts and cycles starts at the analytics start date.
  const events = input.events.filter((e) => e.date >= ANALYTICS_START_DATE);
  const stoolLogs = input.stoolLogs.filter((s) => s.date >= ANALYTICS_START_DATE);
  const now = highlightWindows(today).now;
  const points = trendPoints(today);
  const out: AreaSummary[] = [];

  const area = (
    base: Omit<AreaSummary, "figure" | "value" | "trend" | "missing"> & { missing?: string },
    at: (r: DateRange, forPoint: boolean) => number | null,
    format: (v: number) => string,
  ) => {
    const value = at(now, false);
    out.push({
      ...base,
      missing: base.missing ?? "Not enough logged",
      value: value == null ? null : value,
      figure: value == null ? null : format(value),
      trend: value == null ? null : trendOf(points, (r) => at(r, true)),
    });
  };

  if (stoolLogs.length > 0) {
    const assessed = bristolAssessedDates(stoolLogs);
    const normal = bristolTypeDates(stoolLogs, [3, 4]);
    area(
      { id: "digestion", label: "Digestion", detail: "of days with a movement were normal (type 3–4)", replaces: null, domain: "stool", tab: "digestion" },
      (r, p) => shareIn(assessed, normal, r, p ? MIN_POINT_DAYS : MIN_VALUE_DAYS),
      pctText,
    );
  }

  const symptomEvents = events.filter((e) => e.itemType === "outcome" && e.completed);
  if (symptomEvents.length > 0) {
    // Days symptom logging was active, whether or not a symptom came up.
    const tracked = symptomTrackedDates(events);
    const withSymptom = new Set(symptomEvents.map((e) => e.date));
    area(
      { id: "symptoms", label: "Symptoms", detail: "of tracked days had a symptom", replaces: null, domain: "outcome", tab: "patterns" },
      (r, p) => shareIn(tracked, withSymptom, r, p ? MIN_POINT_SYMPTOM_DAYS : MIN_SYMPTOM_TRACKED_DAYS),
      pctText,
    );
  }

  const rated = checkIns.filter((c) => c.date >= ANALYTICS_START_DATE);
  for (const [field, label] of [
    ["mood", "Mood"],
    ["energy", "Energy"],
    ["overwhelm", "Overwhelm"],
  ] as const) {
    const values = byDate(rated, (c) => c.date, (c) => c[field]);
    if (values.size === 0) continue;
    area(
      { id: field, label, detail: "average, out of 5", replaces: field, domain: null, tab: "patterns" },
      (r, p) => averageIn(values, r, p ? MIN_POINT_DAYS : MIN_CHECKIN_DAYS),
      scoreText,
    );
  }

  const measured = new Set(Object.keys(INPUT_KIND));
  const sleep = byDate(
    events.filter((e) => e.itemType === "habit" && measured.has(e.item) && e.completed && e.value != null),
    (e) => e.date,
    (e) => e.value,
  );
  if (sleep.size > 0) {
    area(
      { id: "sleep", label: "Sleep", detail: "a night on average", replaces: "sleep", domain: "habit", tab: "habits" },
      (r, p) => averageIn(sleep, r, p ? MIN_POINT_DAYS : MIN_VALUE_DAYS),
      (v) => formatMinutes(Math.round(v)),
    );
  }

  if (periodLogs.length > 0) {
    // As the Cycle tab: today's day of the cycle against the next expected start.
    const runs = groupIntoPeriodRuns(periodLogs);
    const current = currentCycleStatus(runs, today);
    const next = predictUpcomingPeriods(runs, 1, today)[0] ?? null;
    const lastStart = runs[runs.length - 1].startDate;
    const typical = next ? daysBetween(lastStart, next.expectedStart) : null;
    const day = current.onPeriod ? current.periodDay : current.cycleDay;
    out.push({
      id: "cycle",
      label: "Cycle",
      figure: day == null ? null : `Day ${day}`,
      value: day,
      detail: current.onPeriod ? "of your period" : typical != null ? `of about ${typical}` : "of your cycle",
      missing: "Not enough logged",
      trend: null,
      replaces: null,
      domain: "cycle",
      tab: "cycle",
    });
  }

  const steps = byDate(
    workoutLogs.filter((l) => unitByExercise.get(l.exercise) === "steps"),
    (l) => l.date,
    (l) => l.weightKg,
  );
  if (steps.size > 0) {
    area(
      { id: "activity", label: "Activity", detail: "steps a day on average", replaces: "steps", domain: "workout", tab: "workout" },
      (r, p) => averageIn(steps, r, p ? MIN_POINT_DAYS : MIN_VALUE_DAYS),
      (v) => Math.round(v).toLocaleString(),
    );
  }

  for (const [type, label, noun, tab] of [
    ["supplement", "Supplements", "supplement", "supplements"],
    ["habit", "Habits", "habit", "habits"],
  ] as const) {
    const stats = computeItemStatsForFilter(
      events,
      (e) => e.itemType === type && !measured.has(e.item) && !(type === "supplement" && e.category === "Fiber"),
      type === "supplement" ? input.supplementPaper : undefined,
    );
    if (stats.length === 0) continue;
    // Days the section was logged: the only days an item can count as missed.
    const tracked = trackedDatesForType(events, type);
    // Archived items and No schedule / As needed are never scored; every
    // other item counts, as on its own tab, entries or not.
    const scored = stats
      .filter((s) => !s.isArchived && !isUnscheduled(schedules[s.itemIdentity]))
      .map((s) => {
        const done = new Set(events.filter((e) => e.item === s.item && e.completed).map((e) => e.date));
        // A supplement also counts its own days entered from paper, never another's.
        const logged = type === "supplement" ? withPaperDays(tracked, input.supplementPaper?.days.get(s.itemIdentity)) : tracked;
        const since = [...logged].filter((d) => d >= s.firstTrackedDate && d <= today).sort();
        return { s, done, since, schedule: schedules[s.itemIdentity] };
      })
      .filter((x) => adherenceStanding(x.since, x.done, x.schedule, today) === "scored");
    const at = (r: DateRange) => {
      const pcts = scored
        .map((x) => scheduledAdherence(x.since.filter((d) => inRange(d, r)), x.done, x.schedule, today).pct)
        .filter((v): v is number => v != null);
      return pcts.length === 0 ? null : pcts.reduce((n, v) => n + v, 0) / pcts.length;
    };
    const count = scored.length;
    area(
      {
        id: type === "supplement" ? "supplements" : "habits",
        label,
        detail: `of planned days, across ${count} ${count === 1 ? noun : `${noun}s`}`,
        missing: count === 0 ? "No scheduled items" : undefined,
        replaces: null,
        domain: type,
        tab,
      },
      (r) => at(r),
      pctText,
    );
  }

  return out;
}
