import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { inOrderOf, saveOrder } from "../parts/preferences";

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
const UNIT: Record<string, { short: string; title: string; steps: [number, number] }> = {
  kg: { short: "kg", title: "Weight", steps: [2.5, 1.25] },
  minutes: { short: "min", title: "Time", steps: [5, 1] },
  hours: { short: "h", title: "Time", steps: [1, 0.25] },
  reps: { short: "reps", title: "Repetitions", steps: [5, 1] },
};
export const unitOf = (unit: string) => UNIT[unit] ?? { short: unit, title: "Amount", steps: [5, 1] as [number, number] };
export const amount = (lift: Lift, exercise: Exercise) => `${lift.weight_kg} ${unitOf(exercise.unit).short}`;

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
  const same = (other: string) => other.toLowerCase() === tidy(word).toLowerCase();
  return [...units, ...Object.keys(UNIT)].find((unit) => same(unit) || same(unitOf(unit).short)) ?? tidy(word);
}
/** Where a word is that can't be a unit here. */
export const unitTaken = (word: string) => (tidy(word).toLowerCase() === STEPS ? PHONE : null);
const ORDER = "workout";

const inWords = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
export const sorted = (exercises: Exercise[]) => [...exercises].sort((a, b) => inWords.compare(a.name, b.name));
export const isSorted = (exercises: Exercise[]) => sorted(exercises).every((exercise, i) => exercise === exercises[i]);

/** Every exercise in the person's order, those switched off included. */
export function exercisesFrom(items: Row[], preferences: Row | undefined): Exercise[] {
  const all = items.filter((item) => !isSteps(item)).map((item) => ({ id: String(item.id), name: String(item.name), unit: String(item.unit ?? UNITS[0]), on: !item.is_archived }));
  return inOrderOf(preferences, ORDER, sorted(all), (exercise) => exercise.id);
}
export const saveExerciseOrder = (preferences: Row | undefined, ids: string[]): Change => saveOrder(preferences, ORDER, ids);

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

/** Two decimals, so that 1.25 can be added again and again. */
export const rounded = (value: number) => Math.round(value * 100) / 100;

/** The weight typed, or null when it isn't one. */
export function readAmount(text: string): number | null {
  const plain = text.trim().replace(",", ".");
  const value = Number(plain);
  return /^\d+(\.\d*)?$|^\.\d+$/.test(plain) && value > 0 && value < 10_000 ? rounded(value) : null;
}

const tidy = (name: string) => name.trim().replace(/\s+/g, " ");
const sameName = (item: Row, name: string) => tidy(String(item.name)).toLowerCase() === tidy(name).toLowerCase();

/** Where an exercise of this name already is, or null when it can be added. */
export function heldIn(items: Row[], name: string): string | null {
  const there = items.find((item) => sameName(item, name));
  if (!there || (there.is_archived && !isSteps(there))) return null;
  return isSteps(there) ? PHONE : "the list";
}

/** Where another exercise already has this name. An archived one counts too, because two can't share a name. */
export function nameTaken(items: Row[], id: string, name: string): string | null {
  const others = items.filter((item) => item.id !== id);
  return heldIn(others, name) ?? (others.some((item) => sameName(item, name)) ? "Archived" : null);
}

/** Gives an exercise another name and unit. Its records point to it, not to its name. */
export const changeExercise = (id: string, name: string, unit: string): Change => ({ table: "workout_items", edit: { id, name: tidy(name), unit } });

/** Adds an exercise, or switches one of that name back on. The database wants
 * every exercise in a category, which Day doesn't show. */
export function addExercise(items: Row[], categories: Row[], name: string, unit: string, today: string): Change[] {
  const there = items.find((item) => sameName(item, name));
  if (there) return [{ table: "workout_items", edit: { id: there.id, is_archived: false } }];
  const wanted = unit === "minutes" ? "Cardio" : "Strength Training";
  const mine = categories.filter((category) => category.item_type === "workout");
  const category = mine.find((other) => sameName(other, wanted)) ?? mine[0];
  const category_id = category?.id ?? crypto.randomUUID();
  return [
    ...(category ? [] : [{ table: "categories" as const, row: { id: category_id, item_type: "workout", name: wanted } }]),
    { table: "workout_items", row: { id: crypto.randomUUID(), name: tidy(name), category_id, unit, is_archived: false, created_date: today } },
  ];
}

/** A name in two letters, for an exercise without a drawing. */
export function initials(name: string): string {
  const words = tidy(name).split(" ");
  const letters = words.length > 1 ? words.slice(0, 2).map((word) => [...word][0]) : [...words[0]].slice(0, 2);
  return letters[0].toUpperCase() + letters.slice(1).join("").toLowerCase();
}
