import { added, kindsOf, type Kind } from "../../../supabase/functions/_shared/records";
import { BANDS, clockIn, type Stool } from "../stool/stool";
import { addDays, dayAndMonth, daysBetween, pastDay, write } from "../time";
import { LEAST_WEEKS, shareChange, shareOf, type Part } from "./statistics";
import { fitting, QUARTER, RECORDS_FROM, type Weeks } from "./weeks";

/** The kinds of stool, from hard to loose, each with its types. */
export const KINDS = BANDS.map(({ band, name, types }) => ({ band, name, types: `${types[0]}–${types.at(-1)}` }));
/** With the types each kind has, so that the colours need no explaining. */
export const COLOURS = KINDS.map(({ band, name, types }) => ({ band, name: `${name} ${types}` }));
export type { Kind };

/** A stool with the number of its week, and how much of it was of each kind: one of types 2 and 5 is half hard and half loose. Together they make one. */
export interface Seen {
  stool: Stool;
  week: number;
  parts: Record<Kind, number>;
}

const seen = (stool: Stool, week: number): Seen => ({ stool, week, parts: kindsOf(stool.bristol_scores) });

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

/** How many stools of each recorded week are of one kind. */
export function partsOf(all: Seen[], kind: Kind): Part[] {
  const weeks = new Map<number, Part>();
  for (const one of all) {
    const part = weeks.get(one.week) ?? { week: one.week, some: 0, all: 0 };
    weeks.set(one.week, { ...part, some: part.some + one.parts[kind], all: part.all + 1 });
  }
  return [...weeks.values()];
}

/** How the kinds of stool changed from the time before, in a few words. With as many normal ones as before, hard ones can still have become loose: that is told only when both clearly changed. */
export function changeOf(now: Seen[], before: Seen[]) {
  const changed = (kind: Kind) => shareChange(partsOf(now, kind), partsOf(before, kind));
  const by = (kind: Kind) => shareOf(partsOf(now, kind)) - shareOf(partsOf(before, kind));
  const [looser, harder] = ["Looser than before", "Harder than before"];
  const change = changed("usual");
  if (change === null) return undefined;
  if (change > 0) return "More normal now";
  if (change < 0) return by("loose") > -by("usual") / 2 ? looser : harder;
  const turned = changed("loose");
  return turned && changed("hard") === -turned ? (turned > 0 ? looser : harder) : "No clear difference";
}

/** One day, week or month and its stools. */
export interface Stretch {
  /** On the axis. */
  name: string;
  first: string;
  last: string;
  stools: Seen[];
}

/** The time from the week `start` on, but not from before the first record, the earliest first: day by day for up to two weeks, week by week for up to three months, and month by month beyond.
 * A month of which only a few days are in it goes together with the one beside it, or it would look as if there was little in it. */
export function stretchesOf(all: Seen[], weeks: Weeks, start: number): Stretch[] {
  const count = weeks.count - start;
  const partOf = (day: string) => (count <= 2 ? day : count <= QUARTER ? weeks.begin(weeks.of(day)!) : day.slice(0, 7));
  const parts = new Map<string, string[]>();
  for (let i = 0; i < count * 7; i++) {
    const day = addDays(weeks.begin(start), i);
    if (day < weeks.first) continue;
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

/** Every month, or only as many other names as have room, up to the last one. */
export function namesOf(stretches: Stretch[]) {
  // Days and weeks are never so many without a number in their name.
  if (stretches.length > 7 && stretches.length <= 24 && stretches.every(({ name }) => /^\p{L}{3}/u.test(name))) return fitting(stretches.map(({ name }) => name)).map((text, at) => ({ at, text }));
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
function periodsOf(days: string[]): string[] {
  return [...new Set(days)].sort().filter((day, i, all) => i === 0 || daysBetween(all[i - 1], day) > 10);
}

/** The parts of a cycle. Only the period is recorded; the others are counted back from the next one, ovulation being the 13th to 15th day before it. */
export const PHASES = [
  { phase: "period", name: "Period" },
  { phase: "follicular", name: "Follicular, after it" },
  { phase: "ovulation", name: "Ovulation" },
  { phase: "luteal", name: "Luteal, before the next" },
] as const;
export type Phase = (typeof PHASES)[number]["phase"];
type ByPhase = Record<Phase, Seen[]>;
const byPhase = (): ByPhase => ({ period: [], follicular: [], ovulation: [], luteal: [] });
const phaseBefore = (days: number): Phase => (days > 15 ? "follicular" : days > 12 ? "ovulation" : "luteal");

/** Every finished cycle, from the first day of its period to that of the next one. */
function finishedCycles(days: string[]): { from: string; next: string }[] {
  const starts = periodsOf(days);
  return starts.slice(1).flatMap((next, i) => {
    const long = daysBetween(starts[i], next);
    return long < CYCLE[0] || long > CYCLE[1] ? [] : [{ from: starts[i], next }];
  });
}

/** The phase of every day from `first` on that lies in a finished cycle. Null with too few cycles to say anything. */
export function phasesOf(days: string[], first: string): Map<string, Phase> | null {
  const bleeding = new Set(days);
  const cycles = finishedCycles(days).filter(({ next }) => next > first);
  if (cycles.length < LEAST_WEEKS) return null;
  const phases = new Map<string, Phase>();
  for (const { from, next } of cycles)
    for (let date = from < first ? first : from; date < next; date = addDays(date, 1)) phases.set(date, bleeding.has(date) ? "period" : phaseBefore(daysBetween(date, next)));
  return phases;
}

/** The stools of all finished cycles by phase, and for each cycle how much softer or harder they were in its luteal phase than in its follicular one. `first` and `last` are the days these cycles began and ended, but never from before the records looked at. */
export function cyclesOf(all: Seen[], days: string[]) {
  const bleeding = new Set(days);
  const phases = byPhase();
  const differences: number[] = [];
  let [first, last] = ["", ""];
  for (const { from, next } of finishedCycles(days)) {
    const own = byPhase();
    for (const one of all) {
      const { date } = one.stool;
      if (date >= from && date < next) own[bleeding.has(date) ? "period" : phaseBefore(daysBetween(date, next))].push(one);
    }
    for (const { phase } of PHASES) phases[phase].push(...own[phase]);
    const [follicular, luteal] = [own.follicular, own.luteal].map((some) => some.map(({ stool }) => typeOf(stool)));
    if (!follicular.length || !luteal.length) continue;
    differences.push(average(luteal) - average(follicular));
    first ||= from > RECORDS_FROM ? from : RECORDS_FROM;
    last = addDays(next, -1);
  }
  return { phases, differences, first, last };
}

/** What was marked with these stools, the most often first. One without a mark is unknown, so there is only a number out of all, never "more" or "less". */
export function marksOf(all: Seen[]) {
  const marks = new Map<string, { section: "symptom" | "how"; word: string; days: string[] }>();
  for (const { stool } of all) {
    const words = [...(stool.symptoms ?? []).map((word) => ({ section: "symptom" as const, word })), ...(stool.characteristics ?? []).filter((word) => word === "Straining").map((word) => ({ section: "how" as const, word }))];
    for (const { section, word } of words) {
      const mark = marks.get(`${section} ${word}`) ?? { section, word, days: [] };
      mark.days.push(stool.date);
      marks.set(`${section} ${word}`, mark);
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
