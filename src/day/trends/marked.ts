import type { Row } from "@/data/tables";
import { daysBetween } from "../time";
import { FEELINGS, feltOn, type Feeling } from "../symptoms/feelings";
import type { Symptom } from "../symptoms/symptoms";
import { PHASES, phasesOf, type Phase } from "./stools";
import type { Point } from "./statistics";
import { beginOf, recordedFrom, weekWithNow, type Weeks } from "./weeks";

/** A phase with fewer days than this says too little. */
export const LEAST_DAYS = 7;
export const PHASES_NOTE = "Every finished cycle. Phases other than your period are estimated";

/** So many of so many days. */
export interface Part {
  n: number;
  all: number;
}

/** One symptom or feeling, by the days it was recorded. A day without it is unknown, so there is never more than a number out of all days. */
export interface Marked {
  id: string;
  name: string;
  /** On how many days of each week in which anything of this card was recorded, also of the one that isn't over. */
  points: Point[];
  days: string[];
  phases: Part[] | null;
}

/** The days looked at from the week `start` on: from the first record of this card, up to today once this week has one, else up to the last Sunday. */
export function daysFrom(dates: string[], weeks: Weeks, start: number): { from: string; to: string; all: number } {
  const from = beginOf(recordedFrom(weeks, dates), start);
  const to = dates.some((date) => date >= weeks.monday(weeks.count) && date <= weeks.today) ? weeks.today : weeks.sunday(weeks.count - 1);
  return { from, to, all: Math.max(0, daysBetween(from, to) + 1) };
}

/** How many days of each phase these were, out of those of every finished cycle since the first record of this card. */
function partsOf(dates: Set<string>, phases: Map<string, Phase>): Part[] {
  return PHASES.map(({ phase }) => {
    const own = [...phases].filter(([, one]) => one === phase).map(([date]) => date);
    return { n: own.filter((date) => dates.has(date)).length, all: own.length };
  });
}

/** Each symptom that was recorded from the week `start` on, the one of most days first. */
export function markedOf(symptoms: Symptom[], byDay: Map<string, Set<string>>, period: string[], weeks: Weeks, start: number): Marked[] {
  const { first } = recordedFrom(weeks, [...byDay.keys()]);
  const phases = phasesOf(period, first);
  const seen = [...new Set([...byDay.keys()].flatMap((date) => weekWithNow(weeks, date) ?? []))].filter((week) => week >= start).sort((a, b) => a - b);
  return symptoms
    .filter(({ on }) => on)
    .flatMap(({ id, name }) => {
      const ever = [...byDay].filter(([, ids]) => ids.has(id)).map(([date]) => date);
      const days = ever.filter((date) => (weekWithNow(weeks, date) ?? -1) >= start).sort();
      if (!days.length) return [];
      const counts = new Map<number, number>();
      for (const date of days) counts.set(weekWithNow(weeks, date)!, (counts.get(weekWithNow(weeks, date)!) ?? 0) + 1);
      return [{ id, name, days, points: seen.map((week) => ({ week, value: counts.get(week) ?? 0 })), phases: phases && partsOf(new Set(ever), phases) }];
    })
    .sort((a, b) => b.days.length - a.days.length);
}

/** A day's answer as low (1 and 2), middle (3) or high (4 and 5). */
export const LEVELS = [
  { tone: "t-little", name: "low" },
  { tone: "t-some", name: "middle" },
  { tone: "t-much", name: "high" },
] as const;
const levelOf = (n: number) => (n < 3 ? 0 : n > 3 ? 2 : 1);

/** How many days were low, in the middle and high. Only answered days are in it. */
export type Levels = number[];
export const daysIn = (levels: Levels) => levels.reduce((sum, n) => sum + n, 0);

/** The answers to one question: in all, month by month, and by phase of every finished cycle. */
export interface Felt {
  id: Feeling;
  name: string;
  levels: Levels;
  /** Whether the week that isn't over is in them. */
  now: boolean;
  months: { month: string; levels: Levels }[];
  phases: Levels[] | null;
}

/** Every question that was answered from the week `start` on. */
export function feltOf(checkins: Row[], period: string[], weeks: Weeks, start: number): Felt[] {
  return FEELINGS.flatMap(({ id, name }) => {
    const ever = checkins.flatMap((row) => {
      const date = String(row.date);
      const n = feltOn(checkins, date, id);
      return n === null || date > weeks.today ? [] : [{ date, level: levelOf(n) }];
    });
    const split = (days: { level: number }[]): Levels => LEVELS.map((_, level) => days.filter((day) => day.level === level).length);
    const looked = ever.filter(({ date }) => (weekWithNow(weeks, date) ?? -1) >= start);
    if (!looked.length) return [];
    const phases = phasesOf(period, recordedFrom(weeks, ever.map(({ date }) => date)).first);
    const months = [...new Set(looked.map(({ date }) => date.slice(0, 7)))].sort().map((month) => ({ month, levels: split(looked.filter(({ date }) => date.startsWith(month))) }));
    return [{ id, name, levels: split(looked), now: looked.some(({ date }) => weekWithNow(weeks, date) === weeks.count), months, phases: phases && PHASES.map(({ phase }) => split(ever.filter(({ date }) => phases.get(date) === phase))) }];
  });
}
