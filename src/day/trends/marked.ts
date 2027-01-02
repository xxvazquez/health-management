import { levelOf } from "../../../supabase/functions/_shared/records";
import { addDays, daysBetween, WEEKDAYS, weekday } from "../time";
import type { Scale } from "../symptoms/feelings";
import type { Symptom } from "../symptoms/symptoms";
import { PHASES, phasesOf, type Phase } from "./stools";
import { shareChanges, type Point } from "./statistics";
import { beforeOf, beginOf, isOver, recordedFrom, type Weeks } from "./weeks";

/** A phase, or the answers of the time before, with fewer days than this say too little. */
export const LEAST_DAYS = 7;
export const PHASES_NOTE = "Phases other than your period are estimated";
export const ALL_CYCLES = "Every finished cycle";

/** So many of so many days. */
export interface Part {
  n: number;
  all: number;
}

/** One symptom or feeling, by the days it was recorded. A day without it is unknown, so there is never more than a number out of all days. */
export interface Marked {
  id: string;
  name: string;
  /** On how many days of each week in which anything of this card was recorded. */
  points: Point[];
  days: string[];
  /** On how many days of the time before, as long as the period. Null with too few earlier records to compare. */
  before: Part | null;
  /** Whether it was clearly recorded more often (1) or less often (-1) than before, or neither (0). Null with too few weeks to say, and when the days beside it went the other way. */
  change: 1 | -1 | 0 | null;
  rhythm: Rhythm | null;
  /** On how many days of each weekday, Monday first, out of so many weeks that are over. */
  weekdays: { days: number[]; weeks: number };
  phases: Part[] | null;
}

/** The usual number, which lies between two of them when they are even, how many there were of each, and the most with its days. */
interface Usual {
  low: number;
  high: number;
  numbers: number[];
  longest: { n: number; from: string; to: string };
}
/** For how many days in a row something is recorded, and how many days pass without a record until it is again. */
export interface Rhythm {
  rows: Usual;
  pauses: Usual;
}
/** The groups of days in a row, and of days until the next, each from its first day on. */
export const ROWS = [1, 2, 3, 4, 5, 6, 7];
export const PAUSES = [1, 2, 3, 4, 8, 15, 31];
/** "4–7", or "31+" for the last one. */
export const nameGroups = (groups: number[]) => groups.map((from, i) => (i === groups.length - 1 ? `${from}+` : groups[i + 1] - from > 1 ? `${from}–${groups[i + 1] - 1}` : `${from}`));
/** Fewer pauses than this say nothing of what is usual. */
const LEAST_PAUSES = 3;

const usualOf = (all: { n: number; from: string; to: string }[], groups: number[]): Usual => {
  const sorted = all.map(({ n }) => n).sort((a, b) => a - b);
  return {
    low: sorted[Math.floor((sorted.length - 1) / 2)],
    high: sorted[Math.floor(sorted.length / 2)],
    numbers: groups.map((from, i) => sorted.filter((n) => n >= from && n < (groups[i + 1] ?? Infinity)).length),
    longest: all.reduce((a, b) => (b.n > a.n ? b : a)),
  };
};

type Row = { n: number; from: string; to: string };
/** Every time something was recorded for days in a row, oldest first. */
function rowsOf(days: string[]): Row[] {
  const rows: Row[] = [];
  for (const day of [...new Set(days)].sort()) {
    const last = rows.at(-1);
    if (last && addDays(last.to, 1) === day) Object.assign(last, { n: last.n + 1, to: day });
    else rows.push({ n: 1, from: day, to: day });
  }
  return rows;
}

/** For how many days in a row something was recorded, also with a single time to tell of. `now` is the one that goes on, which today can still be added to.
 * Null when it never was for two days. A row that began before `from` and ended after it counts whole. */
export function inARow(days: string[], from: string, today: string): (Usual & { now: Row | null }) | null {
  const rows = rowsOf(days).filter(({ to }) => to >= from);
  if (!rows.some(({ n }) => n > 1)) return null;
  const last = rows.at(-1)!;
  return { ...usualOf(rows, PAUSES), now: last.to >= addDays(today, -1) ? last : null };
}

/** How something comes and goes, by what was recorded from the day `from` on. What began before it and ended in it counts whole.
 * The pause up to today isn't over, so it only counts once it is the longest. Today itself can still be recorded. */
export function rhythmOf(days: string[], from: string, today: string): Rhythm | null {
  const rows = rowsOf(days);
  const pauses = rows.slice(1).map((next, i) => ({ n: daysBetween(rows[i].to, next.from) - 1, from: addDays(rows[i].to, 1), to: addDays(next.from, -1) })).filter(({ to }) => to >= from);
  if (pauses.length < LEAST_PAUSES) return null;
  const usual = usualOf(pauses, PAUSES);
  const last = rows.at(-1)!.to;
  const open = { n: daysBetween(last, today) - 1, from: addDays(last, 1), to: addDays(today, -1) };
  return { rows: usualOf(rows.filter(({ to }) => to >= from), ROWS), pauses: open.n > usual.longest.n ? { ...usual, longest: open } : usual };
}

/** The days looked at from the week `start` on: from the first record of this card, up to today. */
export function daysFrom(dates: string[], weeks: Weeks, start: number): { from: string; all: number } {
  const from = beginOf(recordedFrom(weeks, dates), start);
  return { from, all: daysBetween(from, weeks.today) + 1 };
}

/** The days of the time before the week `start`, as long as the period, or null with too few records. */
export function daysBefore(dates: string[], weeks: Weeks, start: number): { from: string; to: string; all: number } | null {
  const own = recordedFrom(weeks, dates);
  const week = beforeOf(own, start);
  if (week === null) return null;
  const [from, to] = [beginOf(own, week), own.end(start - 1)];
  return { from, to, all: daysBetween(from, to) + 1 };
}

/** How many days of each phase these were, out of those of every finished cycle since the first record of this card. */
function partsOf(dates: Set<string>, phases: Map<string, Phase>): Part[] {
  return PHASES.map(({ phase }) => {
    const own = [...phases].filter(([, one]) => one === phase).map(([date]) => date);
    return { n: own.filter((date) => dates.has(date)).length, all: own.length };
  });
}

/** A change is told by the weeks with a record, and beside it stand days out of all days. So it is only told when those went the same way. */
const agreed = (change: Marked["change"], days: number, all: number, before: Part | null) => (change && before && (days / all - before.n / before.all) * change <= 0 ? null : change);

/** Each symptom that was recorded from the week `start` on or in the time before: what clearly changed first, then the one of most days. */
export function markedOf(symptoms: Symptom[], byDay: Map<string, Set<string>>, period: string[], weeks: Weeks, start: number): Marked[] {
  const dates = [...byDay.keys()];
  const own = recordedFrom(weeks, dates);
  const phases = phasesOf(period, own.first);
  const seen = [...new Set(dates.flatMap((date) => own.of(date) ?? []))].sort((a, b) => a - b);
  const earlier = daysBefore(dates, weeks, start);
  const { all } = daysFrom(dates, weeks, start);
  /** The days looked at of a week. The first one can have begun before the first record. */
  const long = (week: number) => daysBetween(beginOf(own, week), own.end(week)) + 1;
  const whole = Array.from({ length: own.count - start }, (_, i) => start + i).filter((week) => isOver(own, week) && long(week) === 7);
  const marked = symptoms
    .filter(({ on }) => on)
    .flatMap(({ id, name }) => {
      const ever = dates.filter((date) => byDay.get(date)!.has(id) && own.of(date) !== null).sort();
      const days = ever.filter((date) => own.of(date)! >= start);
      const before = earlier && { n: ever.filter((date) => date >= earlier.from && date <= earlier.to).length, all: earlier.all };
      if (!days.length && !before?.n) return [];
      const counts = new Map<number, number>();
      for (const date of ever) counts.set(own.of(date)!, (counts.get(own.of(date)!) ?? 0) + 1);
      const points = seen.map((week) => ({ week, value: counts.get(week) ?? 0 }));
      const parts = points.map(({ week, value }) => ({ week, some: value, all: long(week) }));
      const counted = days.filter((date) => whole.includes(own.of(date)!));
      return [
        {
          one: {
            id,
            name,
            days,
            before,
            points: points.filter(({ week }) => week >= start),
            rhythm: rhythmOf(ever, beginOf(own, start), weeks.today),
            weekdays: { days: WEEKDAYS.map((_, day) => counted.filter((date) => weekday(date) === day).length), weeks: whole.length },
            phases: phases && partsOf(new Set(ever), phases),
          },
          now: parts.filter(({ week }) => week >= start && isOver(own, week)),
          before: earlier ? parts.filter(({ week }) => own.begin(week) <= earlier.to && own.end(week) >= earlier.from) : [],
        },
      ];
    });
  const changes = shareChanges(marked);
  return marked.map(({ one }, i) => ({ ...one, change: agreed(changes[i], one.days.length, all, one.before) })).sort((a, b) => Number(!!b.change) - Number(!!a.change) || b.days.length - a.days.length);
}

/** A day's answer as low (1 and 2), middle (3) or high (4 and 5). */
export const LEVELS = [
  { tone: "t-little", name: "low" },
  { tone: "t-some", name: "middle" },
  { tone: "t-much", name: "high" },
] as const;

/** How many days were low, in the middle and high. Only answered days are in it. */
export type Levels = number[];
export const daysIn = (levels: Levels) => levels.reduce((sum, n) => sum + n, 0);

/** The answers on one slider: in all, month by month, and by phase of every finished cycle. */
export interface Felt {
  id: string;
  name: string;
  levels: Levels;
  /** The same of the time before, with its days. Null with too few earlier answers to compare. */
  before: { from: string; to: string; levels: Levels } | null;
  months: { month: string; levels: Levels }[];
  phases: Levels[] | null;
}

/** Everything on a slider that was answered from the week `start` on. What is archived isn't there. */
export function feltOf(scales: Scale[], period: string[], weeks: Weeks, start: number): Felt[] {
  return scales.flatMap(({ id, name, on, byDay }) => {
    const ever = on ? [...byDay].filter(([date]) => date <= weeks.today).map(([date, n]) => ({ date, level: levelOf(n) })) : [];
    const split = (days: { level: number }[]): Levels => LEVELS.map((_, level) => days.filter((day) => day.level === level).length);
    const looked = ever.filter(({ date }) => (weeks.of(date) ?? -1) >= start);
    if (!looked.length) return [];
    const dates = ever.map(({ date }) => date);
    const phases = phasesOf(period, recordedFrom(weeks, dates).first);
    const earlier = daysBefore(dates, weeks, start);
    const before = earlier && { from: earlier.from, to: earlier.to, levels: split(ever.filter(({ date }) => date >= earlier.from && date <= earlier.to)) };
    const months = [...new Set(looked.map(({ date }) => date.slice(0, 7)))].sort().map((month) => ({ month, levels: split(looked.filter(({ date }) => date.startsWith(month))) }));
    return [{ id, name, levels: split(looked), before: before && daysIn(before.levels) >= LEAST_DAYS ? before : null, months, phases: phases && PHASES.map(({ phase }) => split(ever.filter(({ date }) => phases.get(date) === phase))) }];
  });
}
