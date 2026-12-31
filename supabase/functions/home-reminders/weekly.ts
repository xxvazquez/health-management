import { addDays, daysAndMonth, noon } from "../_shared/days.ts";
import { isDaily, type Covers, type Repeat } from "../_shared/homeDue.ts";
import { AREAS, barOf, emailPage, linesOf, SITE, type AreaName, type Line, type Part, type Shown } from "../_shared/look.ts";
import { added, amountIn, BANDS, changeIn, kindsOf, rounded, shareFrom, some, times } from "../_shared/records.ts";
import type { Now } from "./due.ts";

const MONDAY = 1;
/** How long after the hour chosen an email can still go out. Each run within it that finds one refused tries again. */
const MINUTES = 60;
const minutesOf = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

/** On Mondays, from the hour chosen on. */
export function isWeekly(at: string, now: Now): boolean {
  const passed = minutesOf(now.clock) - minutesOf(at);
  return noon(now.day).getDay() === MONDAY && passed >= 0 && passed < MINUTES;
}

/** The week that ended the day before that Monday. */
export const weekBefore = (monday: string) => ({ from: addDays(monday, -7), to: addDays(monday, -1) });

/** The areas of Trends that can be hidden, by their name in the app. */
const HIDEABLE = ["stool", "workout", "routines"] as const satisfies AreaName[];
/** Areas by their name, each with whether it is left out. */
export type LeftOut = Partial<Record<AreaName, boolean>> | null;
/** What a person hides in Settings isn't on Trends, so it isn't here either. Our home can't be hidden, but Trends shows it only to two linked people.
 * Of those, only what they chose for this email is in it. */
export const shownTo = (hidden: LeftOut, without: LeftOut, linked: boolean): AreaName[] => [...HIDEABLE.filter((area) => hidden?.[area] !== true), ...(linked ? (["home"] as const) : [])].filter((area) => without?.[area] !== true);

/** What an area says of the week: lines, or the parts of a whole. */
export interface Result {
  area: AreaName;
  /** All of it, in the header. */
  end?: string;
  lines?: Line[];
  parts?: Part[];
}
const isEmpty = (rows: unknown[]) => rows.length === 0;
/** A stool of three kinds is a third of each. */
const short = (n: number) => Math.round(n * 10) / 10;

export function stoolWeek(stools: { bristol_scores: number[] }[]): Result | null {
  if (isEmpty(stools)) return null;
  const kinds = stools.map((stool) => kindsOf(stool.bristol_scores));
  return { area: "stool", end: some(stools.length, "stool"), parts: BANDS.map(({ band, name }) => ({ name, tone: band, n: short(added(kinds.map((kind) => kind[band]))) })) };
}

export interface ExerciseRow {
  id: string;
  name: string;
  unit: string | null;
}
export interface LiftRow {
  item_id: string;
  date: string;
  weight_kg: number;
  updated_at: string;
}
/** The last one of each exercise. Within a day only the time of saving tells which came last. */
export function lastOfEach(lifts: LiftRow[]): LiftRow[] {
  const sorted = [...lifts].sort((a, b) => (a.date === b.date ? Date.parse(a.updated_at) - Date.parse(b.updated_at) : a.date < b.date ? -1 : 1));
  return [...new Map(sorted.map((lift) => [lift.item_id, lift])).values()];
}
/** The last amount of each exercise, in the person's `order`, and how it compares with `before`, the last one of an earlier day. */
export function workoutWeek(exercises: ExerciseRow[], lifts: LiftRow[], before: LiftRow[], order: string[] | null): Result | null {
  const known = lifts.filter(({ item_id }) => exercises.some(({ id }) => id === item_id));
  if (isEmpty(known)) return null;
  const last = lastOfEach(known);
  const place = ({ id }: ExerciseRow) => (order?.includes(id) ? order.indexOf(id) : Infinity);
  const sorted = [...exercises].sort((a, b) => (place(a) === place(b) ? a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true }) : place(a) - place(b)));
  const lines = sorted.flatMap(({ id, name, unit }) => {
    const lift = last.find((one) => one.item_id === id);
    if (!lift) return [];
    const [now, then] = [Number(lift.weight_kg), before.find((one) => one.item_id === id)];
    const by = then && rounded(now - Number(then.weight_kg));
    return [{ name, value: amountIn(now, unit ?? "kg"), ...(by !== undefined && { change: { by, says: changeIn(by, unit ?? "kg") } }) }];
  });
  return { area: "workout", end: some(new Set(known.map(({ date }) => date)).size, "day"), lines };
}

export interface DoneRow {
  task_id: string;
  date: string;
  covers: Covers;
  amount: number;
  /** Nobody when both did it together. */
  person_id: string | null;
}
const amounts = (done: DoneRow[]) => done.map((one) => ({ ...one, amount: Number(one.amount) }));
const timesOf = (n: number) => some(n, "time");

/** On how many days each routine of every day was marked, or how often one that comes less often. One without a mark is unknown, so it isn't there. */
export function routinesWeek(routines: { id: string; name: string; repeat: Repeat }[], done: DoneRow[]): Result | null {
  const lines = routines.flatMap((routine) => {
    const own = amounts(done).filter(({ task_id }) => task_id === routine.id);
    const n = isDaily(routine) ? new Set(own.filter(({ covers }) => covers === "day").map(({ date }) => date)).size : times(own);
    return n ? [{ name: routine.name, value: isDaily(routine) ? some(n, "day") : timesOf(n) }] : [];
  });
  return isEmpty(lines) ? null : { area: "routines", lines };
}

/** How often each of two people did something. Done together, it counts for both and once in all. `first` is whose settings the home has: that one has the first colour on both phones. */
export function homeWeek(done: DoneRow[], me: string, partner: string, first: string | null): Result | null {
  const share = shareFrom(amounts(done).map(({ person_id, amount }) => ({ amount, who: person_id === null ? "both" : person_id === me ? "me" : "partner" })));
  if (!share.all) return null;
  const mine = first !== null && first !== me ? (["partner", "me"] as const) : (["me", "partner"] as const);
  return {
    area: "home",
    end: `${timesOf(share.all)}${share.both ? `, ${share.both} together` : ""}`,
    parts: [
      { name: "You", n: share.me, tone: mine[0] },
      { name: partner, n: share.partner, tone: mine[1] },
    ],
  };
}

const TITLE = "Your week is ready";
const OPEN = "Open Trends";
const WHY = "You get this on Mondays. Change it in Settings.";
const TRENDS = `${SITE}/trends/`;

const inWords = ({ area, end, lines = [], parts = [] }: Result) =>
  [`${AREAS[area].name}${end ? `: ${end}` : ""}`, ...lines.map(({ name, value, change }) => `${name}: ${value}${change?.by ? `, ${change.says}` : ""}`), ...parts.map(({ name, n }) => `${name}: ${n}`)].join("\n");
const cardOf = ({ area, end, lines, parts }: Result): Shown => ({ area: AREAS[area], end, body: `${lines ? linesOf(AREAS[area], lines) : ""}${parts ? barOf(AREAS[area], parts) : ""}` });

/** The results of the week before that Monday, a card for each area. */
export function weeklyEmail(monday: string, results: Result[]): { subject: string; text: string; html: string } {
  const { from, to } = weekBefore(monday);
  const week = daysAndMonth(from, to);
  return {
    subject: TITLE,
    text: [`${TITLE}\n${week}`, ...results.map(inWords), `${OPEN}: ${TRENDS}`, WHY].join("\n\n"),
    html: emailPage({ title: TITLE, titled: true, when: week, cards: results.map(cardOf), open: OPEN, link: TRENDS, why: WHY }),
  };
}

/** The email with a made-up week, to see how it looks in an inbox. */
export function weeklyExample(monday: string) {
  const { from: date } = weekBefore(monday);
  const exercise = (name: string, unit = "kg") => ({ id: name, name, unit });
  const lift = (item_id: string, weight_kg: number, day = date) => ({ item_id, date: day, weight_kg, updated_at: day });
  const done = (task_id: string, amount: number, person_id: string | null = "me") => Array.from({ length: amount }, (_, i) => ({ task_id, date: addDays(date, i % 7), covers: "day" as const, amount: 1, person_id }));
  const routines = { "Balanced breakfast": 6, "15-minute walk": 5, "Dinner by 21:00": 4, "Night routine": 6 };
  const results = [
    stoolWeek([2, 3, 4, 4, 3, 6].map((type) => ({ bristol_scores: [type] }))),
    workoutWeek([exercise("Bench Press"), exercise("Deadlift"), exercise("Row Machine", "minutes"), exercise("Squat")], [lift("Bench Press", 42.5), lift("Deadlift", 77.5, addDays(date, 3)), lift("Row Machine", 15), lift("Squat", 57.5)], [lift("Bench Press", 40), lift("Deadlift", 75), lift("Row Machine", 15), lift("Squat", 60)], null),
    routinesWeek(Object.keys(routines).map((name) => ({ id: name, name, repeat: "daily" })), Object.entries(routines).flatMap(([name, days]) => done(name, days))),
    homeWeek([...done("", 12), ...done("", 9, "partner")], "me", "Partner", null),
  ];
  return weeklyEmail(monday, results.filter((result) => result !== null));
}
