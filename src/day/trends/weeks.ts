import type { Period } from "../parts/period";
import { weekStart } from "../home/sheets";
import { band, BANDS, face, type Stool } from "../stool/stool";
import { addDays, daysBetween } from "../time";
import type { Lift } from "../workout/workout";
import type { Point } from "./statistics";

/** Records from before were kept too irregularly to compare. */
const RECORDS_FROM = "2026-01-01";
/** Stool compares this many last weeks, which hold every weekday equally often, with those before. */
export const RECENT = 4;

/** The weeks looked at. They are numbered up to the `last`, the one that ended most recently. */
export interface Weeks {
  first: string;
  count: number;
  /** The Monday and the Sunday of the week with this number. */
  monday: (week: number) => string;
  sunday: (week: number) => string;
  /** The number of the week of a day, or null outside them. */
  of: (day: string) => number | null;
}

/** Every whole week from the first record on. One that isn't over yet is left out. */
export function weeksOf(days: string[], today: string): Weeks {
  const end = weekStart(today);
  const first = days.filter((day) => day >= RECORDS_FROM && day < end).reduce((a, b) => (a < b ? a : b), addDays(end, -7));
  const start = weekStart(first);
  const count = daysBetween(start, end) / 7;
  const monday = (week: number) => addDays(start, week * 7);
  return { first, count, monday, sunday: (week) => addDays(monday(week), 6), of: (day) => (day >= first && day < end ? Math.floor(daysBetween(start, day) / 7) : null) };
}

/** The most of each week, for the weeks that have a record, with the day it was on. */
export function mostOfWeeks(lifts: Lift[], weeks: Weeks): (Point & { day: string })[] {
  const most = new Map<number, Point & { day: string }>();
  for (const { date, weight_kg } of lifts) {
    const week = weeks.of(date);
    if (week !== null && weight_kg > (most.get(week)?.value ?? -Infinity)) most.set(week, { week, value: weight_kg, day: date });
  }
  return [...most.values()].sort((a, b) => a.week - b.week);
}

/** How many stools were hard, usual and loose, and the first and last week of them. */
export interface Counts {
  from: number;
  to: number;
  bands: number[];
  all: number;
}

/** The stools of the last weeks, and of those before them in the period. */
export function countStools(stools: Stool[], weeks: Weeks, period: number): { was: Counts; now: Counts } {
  const found = stools.flatMap((stool) => {
    const week = weeks.of(stool.date);
    return week === null ? [] : [{ week, band: band(face(stool)) }];
  });
  const count = (from: number, to: number): Counts => {
    const inside = found.filter(({ week }) => week >= from && week <= to);
    return { from, to, bands: BANDS.map((one) => inside.filter((stool) => stool.band === one.band).length), all: inside.length };
  };
  const recent = Math.max(0, weeks.count - RECENT);
  const started = Math.min(...found.map(({ week }) => week));
  // Not earlier than the first stool, which can be later than the first weight.
  const start = Math.max(weeks.count - period, Number.isFinite(started) ? started : 0);
  return { was: count(Math.min(start, Math.max(0, recent - 1)), recent - 1), now: count(recent, weeks.count - 1) };
}

/** "in 6 months", for what happened over a period. */
export const within = (period: Period, words: string) => (period ? `in ${words}` : "in total");
