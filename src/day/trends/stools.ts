import { band, face, type Stool } from "../stool/stool";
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

/** A stool with the number of its week, the kind it counts as, and every kind that was in it. */
export interface Seen {
  stool: Stool;
  week: number;
  kind: Kind;
  kinds: Kind[];
}

const seen = (stool: Stool, week: number): Seen => ({ stool, week, kind: kindOf(face(stool)), kinds: KINDS.map(({ band }) => band).filter((kind) => stool.bristol_scores.some((type) => kindOf(type) === kind)) });

/** Every stool of these weeks, the earliest first. */
export function stoolsOfWeeks(stools: Stool[], weeks: Weeks): Seen[] {
  return stools
    .flatMap((stool) => {
      const week = weeks.of(stool.date);
      return week === null ? [] : [seen(stool, week)];
    })
    .sort((a, b) => (a.stool.logged_at < b.stool.logged_at ? -1 : 1));
}

/** How many stools of each recorded week are of one kind. */
export function partsOf(all: Seen[], kind: Kind): Part[] {
  const weeks = new Map<number, Part>();
  for (const one of all) {
    const part = weeks.get(one.week) ?? { week: one.week, some: 0, all: 0 };
    weeks.set(one.week, { ...part, some: part.some + (one.kind === kind ? 1 : 0), all: part.all + 1 });
  }
  return [...weeks.values()];
}

/** One day, week or month and its stools. */
export interface Stretch {
  /** On the axis. */
  name: string;
  stools: Seen[];
}

/** Longer than three months the months count, not the weeks. */
const QUARTER = 13;
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
/** A stool as one number on the scale of types. One of two types lies between them. */
const typeOf = ({ bristol_scores: types }: Stool) => average(types);

/** So that each kind lies together. */
const order = ({ kind }: Seen) => KINDS.findIndex(({ band }) => band === kind);

/** The time from the week `start` on: day by day for up to two weeks, week by week for up to three months, and month by month beyond. The hardest stool of each comes first. */
export function stretchesOf(all: Seen[], weeks: Weeks, start: number): Stretch[] {
  const count = weeks.count - start;
  const partOf = (day: string) => (count <= 2 ? day : count <= QUARTER ? weekStart(day) : day.slice(0, 7));
  const parts = new Map<string, Seen[]>();
  for (let i = 0; i < count * 7; i++) {
    const day = addDays(weeks.monday(start), i);
    if (count <= QUARTER || day >= weeks.first) parts.set(partOf(day), []);
  }
  for (const one of all) parts.get(partOf(one.stool.date))?.push(one);
  return [...parts].map(([part, stools]) => {
    const weekday = count <= 2 && write(part, { weekday: "short" });
    const name = weekday ? (count === 1 ? weekday : weekday[0]) : count <= QUARTER ? dayAndMonth(part) : pastDay(`${part}-01`, weeks.today).replace(/^\d+ /, "");
    return { name, stools: stools.sort((a, b) => order(a) - order(b) || typeOf(a.stool) - typeOf(b.stool)) };
  });
}

/** Only as many names as have room, up to the last one. */
export function namesOf(stretches: Stretch[]) {
  const longest = Math.max(...stretches.map(({ name }) => name.length));
  const room = longest === 1 ? 14 : longest > 4 ? 5 : 7;
  const every = Math.ceil(stretches.length / room);
  return stretches.map(({ name }, at) => ({ at, text: name })).filter(({ at }) => (stretches.length - 1 - at) % every === 0);
}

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

/** Fewer stools than this say too little for a share of them. */
const LEAST = 10;
/** Rome IV, by which doctors tell constipation, asks for hard stools in more than a quarter of all, over the last three months. */
const QUARTER_HARD = 0.25;
/** What a doctor would want to know, from the last three months, and from the last year for what counts even once. */
export function forDoctor(stools: Stool[], weeks: Weeks) {
  const start = Math.max(0, weeks.count - QUARTER);
  const lately = stoolsOfWeeks(stools, weeks).filter(({ week }) => week >= start);
  const hard = lately.filter(({ kind }) => kind === "one" || kind === "two").length;
  const year = stools.filter(({ date }) => date > addDays(weeks.today, -365) && date <= weeks.today).map((stool) => seen(stool, 0));
  const daysOf = (some: Seen[]) => some.map(({ stool }) => stool.date).sort().reverse();
  return {
    start,
    hard: lately.length >= LEAST && hard / lately.length > QUARTER_HARD ? { some: hard, all: lately.length } : null,
    blood: daysOf(year.filter(({ stool }) => stool.symptoms?.includes("Bleeding"))),
    both: daysOf(year.filter(({ kinds }) => kinds.includes("loose") && (kinds.includes("one") || kinds.includes("two")))),
  };
}
