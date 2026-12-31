import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { inOrderOf, savePrefs, withOrder } from "../parts/preferences";
import { sameWord, sortedBy, tidy } from "../parts/words";

export interface Exercise {
  id: string;
  name: string;
  /** What its numbers count, as stored. */
  unit: string;
  on: boolean;
}

/** One weight of one exercise. For an exercise that isn't counted in kg,
 * `weight_kg` holds its minutes or repetitions. */
export interface Lift extends Row {
  id: string;
  item_id: string;
  date: string;
  weight_kg: number;
}

/** Stands for the box that adds one. No id or unit is empty. */
export const ANOTHER = "";

/** The units always on offer. The first is the usual one. */
export const UNITS = ["kg", "minutes", "reps"];
/** Its short name, what is counted in it, how far its arrows go, and the words for a higher, a lower and the highest one. */
interface Counted {
  short: string;
  title: string;
  step: number;
  up: string;
  down: string;
  best: string;
}
const UNIT: Record<string, Counted> = {
  kg: { short: "kg", title: "Weight", step: 1.25, up: "heavier", down: "lighter", best: "heaviest" },
  minutes: { short: "min", title: "Time", step: 1, up: "longer", down: "shorter", best: "longest" },
  hours: { short: "h", title: "Time", step: 0.25, up: "longer", down: "shorter", best: "longest" },
  reps: { short: "reps", title: "Repetitions", step: 1, up: "more", down: "fewer", best: "most" },
};
export const unitOf = (unit: string): Counted => UNIT[unit] ?? { short: unit, title: "Amount", step: 1, up: "more", down: "less", best: "most" };
export const amount = (lift: Lift, exercise: Exercise) => `${lift.weight_kg} ${lift.weight_kg === 1 && exercise.unit === "reps" ? "rep" : unitOf(exercise.unit).short}`;

/** The amounts on the wheel: all that less and more can reach from this one, and far beyond it. */
export const amountsFrom = (value: number, step: number) => {
  const below = Math.ceil(rounded(value / step)) - 1;
  return Array.from({ length: Math.max(200, below + 60) }, (_, i) => rounded(value + (i - below) * step));
};

/** Counted by the phone, not lifted. */
const STEPS = "steps";
const isSteps = (item: Row) => item.unit === STEPS;
const PHONE = "Apple Health";

/** As much as fits in a box. */
export const LONGEST_UNIT = 6;
/** Those always on offer and every other one the person's exercises have. */
export const unitsOf = (exercises: Exercise[]) => [...new Set([...UNITS, ...exercises.map((exercise) => exercise.unit)])];
/** The unit meant by a word: one there is already, in either of its names, or the word itself. */
export function unitFrom(word: string, units: string[]): string {
  return [...units, ...Object.keys(UNIT)].find((unit) => sameWord(unit, word) || sameWord(unitOf(unit).short, word)) ?? tidy(word);
}
/** Where a word is that can't be a unit here. */
export const unitTaken = (word: string) => (sameWord(word, STEPS) ? PHONE : null);
const ORDER = "workout";

/** Every exercise in the person's order, the archived ones included. */
export function exercisesFrom(items: Row[], preferences: Row | undefined): Exercise[] {
  const all = items.filter((item) => !isSteps(item)).map((item) => ({ id: String(item.id), name: String(item.name), unit: String(item.unit ?? UNITS[0]), on: !item.is_archived }));
  return inOrderOf(preferences, ORDER, sortedBy(all, (exercise) => exercise.name), (exercise) => exercise.id);
}
export const saveExerciseOrder = (preferences: Row | undefined, ids: string[]): Change => savePrefs(preferences, withOrder(preferences, ORDER, ids));

const savedAt = (lift: Lift) => Date.parse(String(lift.updated_at)) || 0;

/** Every weight of these exercises, oldest first. Within a day only the time of saving tells which came last. */
export function liftsFrom(logs: Row[], exercises: Exercise[]): Lift[] {
  const known = new Set(exercises.map((exercise) => exercise.id));
  return (logs as Lift[])
    .filter((lift) => known.has(lift.item_id))
    .map((lift) => ({ ...lift, weight_kg: Number(lift.weight_kg) }))
    .sort((a, b) => (a.date === b.date ? savedAt(a) - savedAt(b) : a.date < b.date ? -1 : 1));
}

/** The last weight of each exercise on each day, in the order of the exercises. */
export function lastByDay(lifts: Lift[], exercises: Exercise[]): Map<string, Lift[]> {
  const place = new Map(exercises.map((exercise, i) => [exercise.id, i]));
  const days = new Map<string, Map<string, Lift>>();
  for (const lift of lifts) days.set(lift.date, (days.get(lift.date) ?? new Map<string, Lift>()).set(lift.item_id, lift));
  return new Map([...days].map(([day, last]) => [day, [...last.values()].sort((a, b) => place.get(a.item_id)! - place.get(b.item_id)!)]));
}

/** The exercises that have a line of their own in the week, in the order of the card, so that each has the same one every day: those with a record, and an archived one only when it was done on one of the `days`. */
export function linesOf(exercises: Exercise[], lifts: Lift[], days: string[]): Exercise[] {
  const of = (some: Lift[]) => new Set(some.map((lift) => lift.item_id));
  const [ever, now] = [of(lifts), of(lifts.filter((lift) => days.includes(lift.date)))];
  return exercises.filter((exercise) => (exercise.on ? ever : now).has(exercise.id));
}

/** The last weight of an exercise before a day. */
export const lastBefore = (lifts: Lift[], id: string, day: string) => lifts.filter((one) => one.item_id === id && one.date < day).at(-1);

/** How much more this weight is than the last one of the day before it on which the exercise was done. Null for the first. */
export function moreThanBefore(lifts: Lift[], lift: Lift): number | null {
  const before = lastBefore(lifts, lift.item_id, lift.date);
  return before ? rounded(lift.weight_kg - before.weight_kg) : null;
}
/** "2.5 kg heavier than the time before". */
export function changeText(change: number, exercise: Exercise): string {
  const { short, up, down } = unitOf(exercise.unit);
  return change === 0 ? "the same as the time before" : `${Math.abs(change)} ${short} ${change > 0 ? up : down} than the time before`;
}

/** Two decimals, so that 1.25 can be added again and again. */
export const rounded = (value: number) => Math.round(value * 100) / 100;

const sameName = (item: Row, name: string) => sameWord(String(item.name), name);

/** Where an exercise of this name already is, or null when it can be added. */
export function heldIn(items: Row[], name: string): string | null {
  const there = items.find((item) => sameName(item, name));
  if (!there || (there.is_archived && !isSteps(there))) return null;
  return isSteps(there) ? PHONE : "the list";
}

/** Where an archived exercise of this name is, when it can't come back in this
 * unit: numbers recorded in one unit would mean something else in another. */
export function heldInUnit(exercises: Exercise[], lifts: Lift[], name: string, unit: string): string | null {
  const there = exercises.find((exercise) => sameWord(exercise.name, name));
  if (!there || there.unit === unit || !lifts.some((lift) => lift.item_id === there.id)) return null;
  return `Archived, in ${unitOf(there.unit).short}`;
}

/** Where another exercise already has this name. An archived one counts too, because two can't share a name. */
export function nameTaken(items: Row[], id: string, name: string): string | null {
  const others = items.filter((item) => item.id !== id);
  return heldIn(others, name) ?? (others.some((item) => sameName(item, name)) ? "Archived" : null);
}

/** Gives an exercise another name and unit. Its records point to it, not to its name. */
export const changeExercise = (id: string, name: string, unit: string): Change => ({ table: "workout_items", edit: { id, name: tidy(name), unit } });

/** Adds an exercise, or brings back one of that name in the unit asked for. The database wants
 * every exercise in a category, which Day doesn't show. */
export function addExercise(items: Row[], categories: Row[], name: string, unit: string, today: string): Change[] {
  const there = items.find((item) => sameName(item, name));
  if (there) return [{ table: "workout_items", edit: { id: there.id, is_archived: false, ...(unit !== (there.unit ?? UNITS[0]) && { unit }) } }];
  const wanted = unit === "minutes" ? "Cardio" : "Strength Training";
  const mine = categories.filter((category) => category.item_type === "workout");
  const category = mine.find((other) => sameName(other, wanted)) ?? mine[0];
  const category_id = category?.id ?? crypto.randomUUID();
  return [
    ...(category ? [] : [{ table: "categories" as const, row: { id: category_id, item_type: "workout", name: wanted } }]),
    { table: "workout_items", row: { id: crypto.randomUUID(), name: tidy(name), category_id, unit, is_archived: false, created_date: today } },
  ];
}
