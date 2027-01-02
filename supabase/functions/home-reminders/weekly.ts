import { addDays, daysAndMonth, noon } from "../_shared/days.ts";
import { isDaily, type Covers, type Repeat } from "../_shared/homeDue.ts";
import { daysWithFood, eatenByDay, likedMeals, MEALS, recordedFoods } from "../_shared/meals.ts";
import { AREAS, bandOf, barOf, emailPage, linesOf, partsIn, placesOf, SITE, splitsOf, type AreaName, type Line, type Part, type Places, type Shown, type Split } from "../_shared/look.ts";
import { added, amountIn, BANDS, changeIn, extrasText, FEELINGS, kindsOf, levelOf, rounded, shareFrom, some, times } from "../_shared/records.ts";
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

/** The areas that can be hidden, by their name and in the order of the app. */
const HIDEABLE = ["stool", "symptoms", "feelings", "workout", "meals", "supplements", "routines"] as const satisfies AreaName[];
/** Areas by their name, each with whether it is left out. */
export type LeftOut = Partial<Record<AreaName, boolean>> | null;
/** What a person hides in Settings isn't here either. Our home can't be hidden, but Trends shows it only to two linked people.
 * Of those, only what they chose for this email is in it. */
export const shownTo = (hidden: LeftOut, without: LeftOut, linked: boolean): AreaName[] => [...HIDEABLE.filter((area) => hidden?.[area] !== true), ...(linked ? (["home"] as const) : [])].filter((area) => without?.[area] !== true);

/** What is said of the week: lines, the parts of a whole, at which meal something was, or how often each answer from 1 to 5 was low, in the middle and high. */
interface Told {
  /** All of it, in the header. */
  end?: string;
  lines?: Line[];
  parts?: Part[];
  levels?: Split[];
  places?: Places[];
}
/** An area says it at once, or below headings. */
export interface Result extends Told {
  area: AreaName;
  sections?: (Told & { heading: string })[];
}
const isEmpty = (rows: unknown[]) => rows.length === 0;
/** A stool of three kinds is a third of each. */
const short = (n: number) => Math.round(n * 10) / 10;

export function stoolWeek(stools: { bristol_scores: number[] }[]): Result | null {
  if (isEmpty(stools)) return null;
  const kinds = stools.map((stool) => kindsOf(stool.bristol_scores));
  return { area: "stool", end: some(stools.length, "stool"), parts: BANDS.map(({ band, name }) => ({ name, tone: band, n: short(added(kinds.map((kind) => kind[band]))) })) };
}

export interface ItemRow {
  id: string;
  name: string;
  category_id: string;
}
export interface LogRow {
  item_id: string;
  date: string;
  /** The answer on a slider. Of anything else it says nothing. */
  value: number | null;
  updated_at: string;
}
export type CheckinRow = { date: string } & Record<(typeof FEELINGS)[number]["id"], number | null>;
/** The groups on How you feel: `true`, or "scale" for the sliders. All others are symptoms. */
export type FeelingGroups = Record<string, true | "scale" | undefined> | null;

const LEVELS = [
  { tone: "little", name: "low", range: "1–2" },
  { tone: "some", name: "middle", range: "3" },
  { tone: "much", name: "high", range: "4–5" },
] as const;
const MEANS = LEVELS.map(({ tone, name, range }) => ({ tone, name: `${name} ${range}` }));

/** Sorted in the person's order. What it doesn't name follows from A to Z. */
function inOrder<T extends { id: string; name: string }>(items: T[], order: string[] | null): T[] {
  const place = ({ id }: T) => (order?.includes(id) ? order.indexOf(id) : Infinity);
  return [...items].sort((a, b) => (place(a) === place(b) ? a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true }) : place(a) - place(b)));
}

const outOfWeek = (days: number) => `${days} of 7 days`;
/** On how many days each was recorded, the one of most days first, and on how many any of them was. A day without a record is unknown. */
function markedIn(items: ItemRow[], logs: LogRow[]): Told | null {
  const daysOf = (some: ItemRow[]) => new Set(logs.filter(({ item_id }) => some.some(({ id }) => id === item_id)).map(({ date }) => date)).size;
  const marked = items.map((item) => ({ name: item.name, days: daysOf([item]) })).filter(({ days }) => days > 0);
  if (isEmpty(marked)) return null;
  return { end: outOfWeek(daysOf(items)), lines: marked.sort((a, b) => b.days - a.days).map(({ name, days }) => ({ name, value: outOfWeek(days) })) };
}

export function symptomsWeek(items: ItemRow[], logs: LogRow[], groups: FeelingGroups, order: string[] | null): Result | null {
  const told = markedIn(inOrder(items, order).filter((item) => !groups?.[item.category_id]), logs);
  return told && { area: "symptoms", ...told };
}

/** How many of the answered days were low, in the middle and high, never an average, and the feelings that were marked. */
export function feelingsWeek(checkins: CheckinRow[], items: ItemRow[], logs: LogRow[], groups: FeelingGroups, order: string[] | null): Result | null {
  const sorted = inOrder(items, order);
  const byTime = [...logs].sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
  const answers = [
    ...FEELINGS.map(({ id, name }) => ({ name, numbers: checkins.map((row) => row[id]) })),
    // Of two answers on one day the last changed counts.
    ...sorted.filter((item) => groups?.[item.category_id] === "scale").map(({ id, name }) => ({ name, numbers: [...new Map(byTime.filter((log) => log.item_id === id && isAnswer(log.value)).map(({ date, value }) => [date, Number(value)])).values()] })),
  ];
  const levels = answers.flatMap(({ name, numbers }) => {
    const given = numbers.filter(isAnswer).map(Number);
    return given.length ? [{ name, value: some(given.length, "day"), parts: LEVELS.map(({ tone, name: level }, i) => ({ tone, name: level, n: given.filter((n) => levelOf(n) === i).length })) }] : [];
  });
  const marked = markedIn(sorted.filter((item) => groups?.[item.category_id] === true), logs);
  const sections = [...(isEmpty(levels) ? [] : [{ heading: "From 1 to 5", levels }]), ...(marked ? [{ heading: "Days with feelings", ...marked }] : [])];
  return isEmpty(sections) ? null : { area: "feelings", sections };
}
const isAnswer = (value: number | null) => [1, 2, 3, 4, 5].includes(Number(value));

export interface ExerciseRow {
  id: string;
  name: string;
  unit: string | null;
  extra_units: string[] | null;
}
export interface LiftRow {
  item_id: string;
  date: string;
  weight_kg: number;
  extras: Record<string, number> | null;
  updated_at: string;
}
/** The last one of each exercise. Within a day only the time of saving tells which came last. */
export function lastOfEach(lifts: LiftRow[]): LiftRow[] {
  const sorted = [...lifts].sort((a, b) => (a.date === b.date ? Date.parse(a.updated_at) - Date.parse(b.updated_at) : a.date < b.date ? -1 : 1));
  return [...new Map(sorted.map((lift) => [lift.item_id, lift])).values()];
}
/** The last amount of each exercise with what else was recorded, in the person's `order`, and how it compares with `before`, the last one of an earlier day. */
export function workoutWeek(exercises: ExerciseRow[], lifts: LiftRow[], before: LiftRow[], order: string[] | null): Result | null {
  const known = lifts.filter(({ item_id }) => exercises.some(({ id }) => id === item_id));
  if (isEmpty(known)) return null;
  const last = lastOfEach(known);
  const lines = inOrder(exercises, order).flatMap(({ id, name, unit, extra_units }) => {
    const lift = last.find((one) => one.item_id === id);
    if (!lift) return [];
    const [now, then] = [Number(lift.weight_kg), before.find((one) => one.item_id === id)];
    const by = then && rounded(now - Number(then.weight_kg));
    const also = extrasText(extra_units ?? [], lift.extras ?? {});
    return [{ name, value: amountIn(now, unit ?? "kg"), ...(also && { also }), ...(by !== undefined && { change: { by, says: changeIn(by, unit ?? "kg") } }) }];
  });
  return { area: "workout", end: some(new Set(known.map(({ date }) => date)).size, "day"), lines };
}

export interface MealRows {
  foods: { id: string; name: string; is_archived: boolean }[];
  /** Each ingredient of a meal, and what was said of the meal. */
  logs: { item_id: string; date: string; meal_tag: string | null }[];
  about: { date: string; meal_tag: string; rating: number | null }[];
}
/** As many of a long list as Trends shows at first. */
const FEW = 5;
const first = (n: number, all: number) => (all > n ? `${n} of ${all}` : undefined);
/** On how many days each ingredient was recorded, at which meal, and what was liked most, as in Trends. A day without a record is unknown. */
export function mealsWeek({ foods, logs, about }: MealRows): Result | null {
  const named = inOrder(foods, null).map(({ id, name, is_archived }) => ({ id, name, on: !is_archived }));
  const days = daysWithFood(eatenByDay(logs, about));
  const recorded = recordedFoods(days, named);
  if (isEmpty(recorded)) return null;
  const placed = recorded.filter(({ at }) => at.some((n) => n > 0));
  const most = Math.max(1, ...placed.flatMap(({ at }) => at));
  const liked = likedMeals(days, named);
  return {
    area: "meals",
    sections: [
      { heading: "Days recorded", end: first(FEW, recorded.length), lines: recorded.slice(0, FEW).map(({ food, dates }) => ({ name: food.name, value: some(dates.length, "day") })) },
      ...(isEmpty(placed) ? [] : [{ heading: "At which meal", end: first(FEW, placed.length), places: placed.slice(0, FEW).map(({ food, at }) => ({ name: food.name, parts: at.map((n, i) => ({ share: n / most, says: `${MEALS[i].name} ${timesOf(n)}` })) })) }]),
      ...(isEmpty(liked) ? [] : [{ heading: "Liked most", end: first(FEW, liked.length), lines: liked.slice(0, FEW).map(({ name, meal, times, liked }) => ({ name, value: `${liked} of 5`, also: `${meal}, ${timesOf(times)}` })) }]),
    ],
  };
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

/** On how many days each supplement was recorded, however many doses, the one of most days first. One filled in from a sheet by the week or month doesn't say on which day, so it says how often. */
export function supplementsWeek(supplements: { id: string; name: string }[], done: DoneRow[]): Result | null {
  const taken = supplements.map(({ id, name }) => {
    const own = amounts(done).filter(({ task_id, amount }) => task_id === id && amount > 0);
    return { name, days: new Set(own.filter(({ covers }) => covers === "day").map(({ date }) => date)).size, undated: times(own.filter(({ covers }) => covers !== "day")) };
  });
  const lines = taken
    .filter(({ days, undated }) => days || undated)
    .sort((a, b) => b.days - a.days || b.undated - a.undated)
    .map(({ name, days, undated }) => ({ name, value: [days && some(days, "day"), undated && `${timesOf(undated)} on paper`].filter(Boolean).join(", ") }));
  return isEmpty(lines) ? null : { area: "supplements", lines };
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

const inWords = ({ lines = [], parts = [], levels = [], places = [] }: Told) => [
  ...lines.map(({ name, value, also, change }) => `${name}: ${value}${also ? `, ${also}` : ""}${change?.by ? `, ${change.says}` : ""}`),
  ...parts.map(({ name, n }) => `${name}: ${n}`),
  ...levels.map(({ name, value, parts: own }) => `${name}: ${value}, ${partsIn(own)}`),
  ...places.map(({ name, parts: own }) => `${name}: ${own.filter(({ share }) => share > 0).map(({ says }) => says.toLowerCase()).join(", ")}`),
];
const headed = (heading: string, told: Told) => [`${heading}${told.end ? `: ${told.end}` : ""}`, ...inWords(told)];
const areaInWords = ({ sections = [], ...told }: Result) => [...headed(AREAS[told.area].name, told), ...sections.flatMap(({ heading, ...own }) => headed(heading, own))].join("\n");
const bodyOf = (area: AreaName, { lines, parts, levels, places }: Told) => `${lines ? linesOf(AREAS[area], lines) : ""}${parts ? barOf(AREAS[area], parts) : ""}${levels ? splitsOf(AREAS[area], levels, MEANS) : ""}${places ? placesOf(AREAS[area], MEALS.map(({ name }) => name[0]), places) : ""}`;
const cardOf = ({ area, end, sections = [], ...told }: Result): Shown => ({ area: AREAS[area], end, body: bodyOf(area, told) + sections.map(({ heading, ...own }) => bandOf(AREAS[area], heading, own.end) + bodyOf(area, own)).join("") });

/** The results of the week before that Monday, a card for each area. */
export function weeklyEmail(monday: string, results: Result[]): { subject: string; text: string; html: string } {
  const { from, to } = weekBefore(monday);
  const week = daysAndMonth(from, to);
  return {
    subject: TITLE,
    text: [`${TITLE}\n${week}`, ...results.map(areaInWords), `${OPEN}: ${TRENDS}`, WHY].join("\n\n"),
    html: emailPage({ title: TITLE, titled: true, when: week, cards: results.map(cardOf), open: OPEN, link: TRENDS, why: WHY }),
  };
}

/** The email with a made-up week, to see how it looks in an inbox. */
export function weeklyExample(monday: string) {
  const { from: date } = weekBefore(monday);
  const exercise = (name: string, unit = "kg", extra_units: string[] = []) => ({ id: name, name, unit, extra_units });
  const lift = (item_id: string, weight_kg: number, day = date, extras = {}) => ({ item_id, date: day, weight_kg, extras, updated_at: day });
  const done = (task_id: string, amount: number, person_id: string | null = "me") => Array.from({ length: amount }, (_, i) => ({ task_id, date: addDays(date, i % 7), covers: "day" as const, amount: 1, person_id }));
  const routines = { "Balanced breakfast": 6, "15-minute walk": 5, "Dinner by 21:00": 4, "Night routine": 6 };
  const supplements = { Magnesium: 7, "Vitamin D": 6, Iron: 3 };
  const symptoms = { Headache: 2, Bloating: 4, "Back pain": 1 };
  const feelings = { Calm: 5, Irritable: 2 };
  const item = (category_id: string) => (name: string) => ({ id: name, name, category_id });
  const items = [...Object.keys(symptoms).map(item("symptoms")), ...Object.keys(feelings).map(item("feelings")), item("sliders")("Stress")];
  const logs = [
    ...Object.entries({ ...symptoms, ...feelings }).flatMap(([item_id, days]) => Array.from({ length: days }, (_, i) => ({ item_id, date: addDays(date, i), value: null, updated_at: date }))),
    ...[2, 1, 3, 4, 2].map((value, i) => ({ item_id: "Stress", date: addDays(date, i), value, updated_at: date })),
  ];
  const checkins = [4, 4, 3, 5, 2, 4].map((mood, i) => ({ date: addDays(date, i), mood, energy: [3, 2, 3, 4, null, 2][i], overwhelm: [1, 2, 2, 3, 4, 1][i] }));
  const groups = { feelings: true, sliders: "scale" } as const;
  const eaten: [string, number, string[], number | null][] = [
    ["Breakfast", 0, ["Oats", "Blueberries", "Yoghurt"], 5],
    ["Breakfast", 1, ["Oats", "Blueberries", "Yoghurt"], null],
    ["Breakfast", 3, ["Bread", "Eggs"], 4],
    ["Breakfast", 5, ["Oats", "Banana"], null],
    ["Lunch", 0, ["Bread", "Hummus", "Carrot"], null],
    ["Lunch", 2, ["Lentils", "Carrot", "Rice"], 4],
    ["Dinner", 1, ["Salmon", "Rice", "Broccoli"], 5],
    ["Dinner", 4, ["Pasta", "Tomato", "Olive oil"], null],
    ["Morning snack", 2, ["Banana"], null],
    ["Afternoon snack", 2, ["Yoghurt"], null],
  ];
  const meals: MealRows = {
    foods: [...new Set(eaten.flatMap(([, , foods]) => foods))].map((name) => ({ id: name, name, is_archived: false })),
    logs: eaten.flatMap(([meal_tag, day, foods]) => foods.map((item_id) => ({ item_id, date: addDays(date, day), meal_tag }))),
    about: eaten.map(([meal_tag, day, , rating]) => ({ date: addDays(date, day), meal_tag, rating })),
  };
  const results = [
    stoolWeek([2, 3, 4, 4, 3, 6].map((type) => ({ bristol_scores: [type] }))),
    symptomsWeek(items, logs, groups, null),
    feelingsWeek(checkins, items, logs, groups, null),
    workoutWeek([exercise("Bench Press"), exercise("Cycling", "km", ["minutes"]), exercise("Deadlift"), exercise("Row Machine", "minutes"), exercise("Squat")], [lift("Bench Press", 42.5), lift("Cycling", 12, addDays(date, 2), { minutes: 44 }), lift("Deadlift", 77.5, addDays(date, 3)), lift("Row Machine", 15), lift("Squat", 57.5)], [lift("Bench Press", 40), lift("Deadlift", 75), lift("Row Machine", 15), lift("Squat", 60)], null),
    mealsWeek(meals),
    supplementsWeek(Object.keys(supplements).map((name) => ({ id: name, name })), Object.entries(supplements).flatMap(([name, days]) => done(name, days))),
    routinesWeek(Object.keys(routines).map((name) => ({ id: name, name, repeat: "daily" })), Object.entries(routines).flatMap(([name, days]) => done(name, days))),
    homeWeek([...done("", 12), ...done("", 9, "partner")], "me", "Partner", null),
  ];
  return weeklyEmail(monday, results.filter((result) => result !== null));
}
