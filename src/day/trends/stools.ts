import { band, clockIn, TYPES, type Stool } from "../stool/stool";
import { addDays, dayAndMonth, daysBetween, pastDay, weekStart, write } from "../time";
import type { Part } from "./statistics";
import type { Weeks } from "./weeks";

/** The kinds told apart here, from hard to loose. Types 1 and 2 are both hard, but one can turn into the other. */
export const KINDS = [
  { band: "one", name: "Hard", types: "1" },
  { band: "two", name: "Hard", types: "2" },
  { band: "usual", name: "Usual", types: "3–5" },
  { band: "loose", name: "Loose", types: "6–7" },
] as const;
export type Kind = (typeof KINDS)[number]["band"];
const kindOf = (type: number): Kind => (type === 1 ? "one" : type === 2 ? "two" : (band(type) as Kind));

/** A stool with the number of its week, and how much of it was of each kind: one of types 2 and 5 is half hard and half usual. Together they make one. */
export interface Seen {
  stool: Stool;
  week: number;
  parts: Record<Kind, number>;
}

const seen = (stool: Stool, week: number): Seen => ({ stool, week, parts: Object.fromEntries(KINDS.map(({ band }) => [band, stool.bristol_scores.filter((type) => kindOf(type) === band).length / stool.bristol_scores.length])) as Record<Kind, number> });

/** Thirds that make a whole do so exactly. */
const added = (parts: number[]) => Math.round(parts.reduce((sum, part) => sum + part, 0) * 1e6) / 1e6;
/** How many of these are of one kind. */
export const amountOf = (all: Seen[], kind: Kind) => added(all.map(({ parts }) => parts[kind]));
/** How many of these are of one type. A stool of two types is half of each. */
export const amountOfType = (all: Seen[], type: number) => added(all.map(({ stool: { bristol_scores: types } }) => types.filter((one) => one === type).length / types.length));

/** Every stool of these weeks, the earliest first. */
export function stoolsOfWeeks(stools: Stool[], weeks: Weeks): Seen[] {
  return stools
    .flatMap((stool) => {
      const week = weeks.of(stool.date);
      return week === null ? [] : [seen(stool, week)];
    })
    .sort((a, b) => (a.stool.logged_at < b.stool.logged_at ? -1 : 1));
}

/** The types with colour in the graph over time. */
export const NORMAL: [number, number] = [3, 4];

/** Between which types the middle half of these lies, a quarter being below and a quarter above. Each type reaches half a step to both sides, and what is of it is spread evenly over that. */
export function middleHalf(all: Seen[]): [number, number] | null {
  if (!all.length) return null;
  const at = (part: number) => {
    let left = part * all.length;
    for (const type of TYPES) {
      const n = amountOfType(all, type);
      if (n > 0 && left <= n + 1e-6) return type - 0.5 + left / n;
      left -= n;
    }
    return TYPES.length + 0.5;
  };
  return [at(0.25), at(0.75)];
}

/** How many stools of each recorded week are of one kind. */
export function partsOf(all: Seen[], kind: Kind): Part[] {
  const weeks = new Map<number, Part>();
  for (const one of all) {
    const part = weeks.get(one.week) ?? { week: one.week, some: 0, all: 0 };
    weeks.set(one.week, { ...part, some: part.some + one.parts[kind], all: part.all + 1 });
  }
  return [...weeks.values()];
}

/** One day, week or month and its stools. */
export interface Stretch {
  /** On the axis. */
  name: string;
  first: string;
  last: string;
  stools: Seen[];
}

/** Longer than three months the months count, not the weeks. */
const QUARTER = 13;

/** The time from the week `start` on, the earliest first: day by day for up to two weeks, week by week for up to three months, and month by month beyond.
 * A month of which only a few days are in it goes together with the one beside it, or it would look as if there was little in it. */
export function stretchesOf(all: Seen[], weeks: Weeks, start: number): Stretch[] {
  const count = weeks.count - start;
  const partOf = (day: string) => (count <= 2 ? day : count <= QUARTER ? weekStart(day) : day.slice(0, 7));
  const parts = new Map<string, string[]>();
  for (let i = 0; i < count * 7; i++) {
    const day = addDays(weeks.monday(start), i);
    if (count > QUARTER && day < weeks.first) continue;
    parts.set(partOf(day), [...(parts.get(partOf(day)) ?? []), day]);
  }
  const days = [...parts].map(([part, days]) => ({ part, days }));
  if (count > QUARTER && days.length > 2) {
    if (days[0].days.length < 7) days[1].days.unshift(...days.shift()!.days);
    if (days.at(-1)!.days.length < 7) days.at(-2)!.days.push(...days.pop()!.days);
  }
  return days.map(({ part, days }) => {
    const weekday = count <= 2 && write(part, { weekday: "short" });
    const name = weekday ? (count === 1 ? weekday : weekday[0]) : count <= QUARTER ? dayAndMonth(part) : pastDay(`${part}-01`, weeks.today).replace(/^\d+ /, "");
    const [first, last] = [days[0], days.at(-1)!];
    return { name, first, last, stools: all.filter(({ stool: { date } }) => date >= first && date <= last) };
  });
}

/** From how many days on the last group of them counts. */
const LONG = 7;
export const WAITS = Array.from({ length: LONG }, (_, i) => (i === LONG - 1 ? `${LONG}+` : `${i + 1}`));
/** How many days there were from one day with a stool to the next, for those that ended in the week `start` or later: the middle one, the longest with its days, and how often each.
 * The middle of an even number lies between two, which can differ. */
export function waitsOf(all: Seen[], start: number) {
  const days = [...new Map(all.map(({ stool, week }) => [stool.date, week]))].sort(([a], [b]) => (a < b ? -1 : 1));
  const waits = days.slice(1).flatMap(([to, week], i) => (week >= start ? [{ from: days[i][0], to, n: daysBetween(days[i][0], to) }] : []));
  if (waits.length < 2) return null;
  const sorted = waits.map(({ n }) => n).sort((a, b) => a - b);
  return { middle: [sorted[Math.floor((sorted.length - 1) / 2)], sorted[Math.floor(sorted.length / 2)]], longest: waits.reduce((a, b) => (b.n > a.n ? b : a)), numbers: WAITS.map((_, i) => sorted.filter((n) => Math.min(LONG, n) === i + 1).length) };
}

/** Parts of a day of three hours, from its start on. The night is one. */
export const HOURS = ["3–6", "6–9", "9–12", "12–15", "15–18", "18–21", "21–3"];
/** How many there were in each part of the day. */
export function hoursOf(all: Seen[]): number[] {
  const parts = all.flatMap(({ stool }) => {
    const clock = clockIn(stool);
    return clock ? [Math.min(HOURS.length - 1, Math.floor(((Number(clock.slice(0, 2)) + 21) % 24) / 3))] : [];
  });
  return HOURS.map((_, i) => parts.filter((part) => part === i).length);
}

/** Only as many names as have room, up to the last one. */
export function namesOf(stretches: Stretch[]) {
  const longest = Math.max(...stretches.map(({ name }) => name.length));
  const room = longest === 1 ? 14 : longest > 4 ? 5 : 7;
  const every = Math.ceil(stretches.length / room);
  return stretches.map(({ name }, at) => ({ at, text: name })).filter(({ at }) => (stretches.length - 1 - at) % every === 0);
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
/** A stool as one number on the scale of types. One of two types lies between them. */
const typeOf = ({ bristol_scores: types }: Stool) => average(types);

/** A cycle outside these lengths most likely has a period that wasn't recorded. */
const CYCLE = [18, 45];
/** The first day of each period. Bleeding within ten days of the last one still belongs to it. */
export function periodsOf(days: string[]): string[] {
  return [...new Set(days)].sort().filter((day, i, all) => i === 0 || daysBetween(all[i - 1], day) > 10);
}

/** The parts of a cycle. Only the period is recorded; the others are counted back from the next one, ovulation being the 13th to 15th day before it. */
export const PHASES = [
  { phase: "period", name: "Period" },
  { phase: "follicular", name: "Follicular, after it" },
  { phase: "ovulation", name: "Ovulation" },
  { phase: "luteal", name: "Luteal, before the next" },
] as const;
type Phase = (typeof PHASES)[number]["phase"];
type ByPhase = Record<Phase, Seen[]>;
const byPhase = (): ByPhase => ({ period: [], follicular: [], ovulation: [], luteal: [] });
const phaseBefore = (days: number): Phase => (days > 15 ? "follicular" : days > 12 ? "ovulation" : "luteal");

/** The stools of all finished cycles by phase, and for each cycle how much softer or harder they were in its luteal phase than in its follicular one. `first` and `last` are the days these cycles began and ended. */
export function cyclesOf(all: Seen[], days: string[]) {
  const bleeding = new Set(days);
  const phases = byPhase();
  const differences: number[] = [];
  let [first, last] = ["", ""];
  const starts = periodsOf(days);
  starts.slice(1).forEach((next, i) => {
    const long = daysBetween(starts[i], next);
    if (long < CYCLE[0] || long > CYCLE[1]) return;
    const own = byPhase();
    for (const one of all) {
      const { date } = one.stool;
      if (date >= starts[i] && date < next) own[bleeding.has(date) ? "period" : phaseBefore(daysBetween(date, next))].push(one);
    }
    for (const { phase } of PHASES) phases[phase].push(...own[phase]);
    const [follicular, luteal] = [own.follicular, own.luteal].map((some) => some.map(({ stool }) => typeOf(stool)));
    if (!follicular.length || !luteal.length) return;
    differences.push(average(luteal) - average(follicular));
    first ||= starts[i];
    last = addDays(next, -1);
  });
  return { phases, differences, first, last };
}

/** What was marked with these stools, the most often first. One without a mark is unknown, so there is only a number out of all, never "more" or "less". */
export function marksOf(all: Seen[]) {
  const marks = new Map<string, { section: "symptom" | "how"; word: string; days: string[] }>();
  for (const { stool } of all) {
    const words = [...(stool.symptoms ?? []).map((word) => ({ section: "symptom" as const, word })), ...(stool.characteristics ?? []).filter((word) => word === "Straining").map((word) => ({ section: "how" as const, word }))];
    for (const { section, word } of words) {
      const mark = marks.get(word) ?? { section, word, days: [] };
      mark.days.push(stool.date);
      marks.set(word, mark);
    }
  }
  return [...marks.values()].sort((a, b) => b.days.length - a.days.length);
}

/** Up to so many minutes, the last one and more. */
export const MINUTES = [5, 10, 15, 20, 25, 30];
/** How long they took: how many of each length, and the one in the middle. Null when none says. */
export function minutesOf(all: Seen[]) {
  const minutes = all.flatMap(({ stool }) => (stool.time_on_toilet_minutes ? [stool.time_on_toilet_minutes] : [])).sort((a, b) => a - b);
  if (!minutes.length) return null;
  const last = MINUTES.length - 1;
  const numbers = MINUTES.map((_, i) => minutes.filter((one) => Math.min(last, Math.ceil(one / 5) - 1) === i).length);
  return { all: minutes.length, middle: minutes[Math.floor((minutes.length - 1) / 2)], long: minutes.filter((one) => one > 10).length, numbers };
}
