import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { amountIn, changeIn, rounded, STEPS, UNIT, unitOf as counted } from "../../../supabase/functions/_shared/records";
import { inOrderOf, savePrefs, withOrder } from "../parts/preferences";
import { shadeOf } from "../parts/shade";
import { sameWord, sortedBy, tidy } from "../parts/words";

export { rounded } from "../../../supabase/functions/_shared/records";

export interface Exercise {
  id: string;
  name: string;
  /** What its numbers count, as stored. */
  unit: string;
  /** What else is asked for, beside that. */
  extras: string[];
  on: boolean;
}

/** One weight of one exercise. For an exercise that isn't counted in kg,
 * `weight_kg` holds its minutes or repetitions. `extras` holds whatever else was recorded with it, by unit. */
export interface Lift extends Row {
  id: string;
  item_id: string;
  date: string;
  weight_kg: number;
  extras: Record<string, number>;
}

/** Stands for the box that adds one. No id or unit is empty. */
export const ANOTHER = "";

/** The units always on offer. The first is the usual one. */
export const UNITS = ["kg", "minutes", "reps"];
/** What only the app has to know of a unit, whose words are those of any other. */
const ALSO: Record<string, { title: string; step?: number }> = { km: { title: "Distance" }, kcal: { title: "Energy", step: 10 } };
export const unitOf = (unit: string) => ({ ...counted(unit), ...ALSO[unit] });
/** What a unit counts, such as "Time", or the unit itself where that isn't known. */
export const unitTitle = (unit: string) => (unit in UNIT || unit in ALSO ? unitOf(unit).title : unit);
export const amount = (lift: Pick<Lift, "weight_kg">, exercise: Exercise) => amountIn(lift.weight_kg, exercise.unit);
/** What else was recorded with it: "25 min, 210 kcal". Empty without any. */
export const extraText = ({ extras }: Lift, exercise: Exercise) => extrasOf(exercise, [{ extras }]).map((unit) => amountIn(extras[unit], unit)).join(", ");
/** All of it: "5 km, 25 min". */
export const wholeText = (lift: Lift, exercise: Exercise) => [amount(lift, exercise), extraText(lift, exercise)].filter(Boolean).join(", ");
/** The extra units these records have, in the order of the exercise. One that isn't asked for any more comes last. */
export const extrasOf = (exercise: Exercise, lifts: Pick<Lift, "extras">[]) => {
  const there = new Set(lifts.flatMap(({ extras }) => Object.keys(extras)));
  return [...exercise.extras.filter((unit) => there.has(unit)), ...[...there].filter((unit) => !exercise.extras.includes(unit)).sort()];
};
/** The records that have this extra, with it in the place of the main number. */
export const liftsIn = (lifts: Lift[], unit: string): Lift[] => lifts.flatMap((lift) => (unit in lift.extras ? [{ ...lift, weight_kg: lift.extras[unit] }] : []));

/** The amounts on the wheel: all that less and more can reach from this one, and far beyond it. */
export const amountsFrom = (value: number, step: number) => {
  const below = Math.ceil(rounded(value / step)) - 1;
  return Array.from({ length: Math.max(200, below + 60) }, (_, i) => rounded(value + (i - below) * step));
};

const extraUnitsIn = (item: Row) => (item.extra_units ?? []) as string[];
const isSteps = (item: Row) => item.unit === STEPS;
const PHONE = "Apple Health";

/** As much as fits in a box. */
export const LONGEST_UNIT = 6;
/** Those always on offer and every other one the person's exercises have. */
export const unitsOf = (exercises: Exercise[]) => [...new Set([...UNITS, ...exercises.flatMap(({ unit, extras }) => [unit, ...extras])])];
/** What can be recorded beside another unit. */
export const extraUnitsOf = (units: string[], unit: string) => [...new Set([...units, "kcal"])].filter((other) => other !== unit);
/** The unit meant by a word: one there is already, in either of its names, or the word itself. */
export function unitFrom(word: string, units: string[]): string {
  return [...units, ...Object.keys(UNIT)].find((unit) => sameWord(unit, word) || sameWord(unitOf(unit).short, word)) ?? tidy(word);
}
/** Where a word is that can't be a unit here. */
export const unitTaken = (word: string) => (sameWord(word, STEPS) ? PHONE : null);
const ORDER = "workout";

/** Every exercise in the person's order, the archived ones included. */
export function exercisesFrom(items: Row[], preferences: Row | undefined): Exercise[] {
  const all = items.filter((item) => !isSteps(item)).map((item) => {
    const unit = String(item.unit ?? UNITS[0]);
    return { id: String(item.id), name: String(item.name), unit, extras: extraUnitsIn(item).filter((other) => other !== unit), on: !item.is_archived };
  });
  return inOrderOf(preferences, ORDER, sortedBy(all, (exercise) => exercise.name), (exercise) => exercise.id);
}
export const saveExerciseOrder = (preferences: Row | undefined, ids: string[]): Change => savePrefs(preferences, withOrder(preferences, ORDER, ids));

const savedAt = (lift: Lift) => Date.parse(String(lift.updated_at)) || 0;

/** Every weight of these exercises, oldest first. Within a day only the time of saving tells which came last. */
export function liftsFrom(logs: Row[], exercises: Exercise[]): Lift[] {
  const known = new Set(exercises.map((exercise) => exercise.id));
  return (logs as Lift[])
    .filter((lift) => known.has(lift.item_id))
    .map((lift) => ({ ...lift, weight_kg: Number(lift.weight_kg), extras: lift.extras ?? {} }))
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

/** How dark the box of a weight is, among all those of its exercise: the heaviest is the darkest. */
export function shadesOf(lifts: Lift[]): (lift: Lift) => number {
  const ends = new Map<string, [number, number]>();
  for (const { item_id, weight_kg } of lifts) {
    const [low, high] = ends.get(item_id) ?? [weight_kg, weight_kg];
    ends.set(item_id, [Math.min(low, weight_kg), Math.max(high, weight_kg)]);
  }
  return ({ item_id, weight_kg }) => shadeOf(weight_kg, ...(ends.get(item_id) ?? ([weight_kg, weight_kg] as const)));
}

/** The last weight of an exercise before a day. */
export const lastBefore = (lifts: Lift[], id: string, day: string) => lifts.filter((one) => one.item_id === id && one.date < day).at(-1);

/** How much more this weight is than the last one of the day before it on which the exercise was done. Null for the first. */
export function moreThanBefore(lifts: Lift[], lift: Lift): number | null {
  const before = lastBefore(lifts, lift.item_id, lift.date);
  return before ? rounded(lift.weight_kg - before.weight_kg) : null;
}
export const changeText = (change: number, exercise: Exercise) => changeIn(change, exercise.unit);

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

const sameUnits = (a: string[], b: string[]) => a.length === b.length && a.every((unit) => b.includes(unit));
/** Gives an exercise another name, unit and extras. Its records point to it, not to its name, and keep what they have. */
export const changeExercise = ({ id, extras: before }: Exercise, name: string, unit: string, extras: string[]): Change => ({ table: "workout_items", edit: { id, name: tidy(name), unit, ...(!sameUnits(extras, before) && { extra_units: extras }) } });

/** What changes in a record when these units get another amount, or none with null. Null when nothing does. */
export function editOf(row: Row, unit: string, chosen: Record<string, number | null>): Row | null {
  const before = (row.extras ?? {}) as Record<string, number>;
  const { [unit]: main = null, ...others } = chosen;
  const changed = Object.entries(others).filter(([other, value]) => value !== (before[other] ?? null));
  const extras = Object.fromEntries(Object.entries({ ...before, ...Object.fromEntries(changed) }).filter(([, value]) => value !== null));
  const edit = { ...(main !== null && main !== Number(row.weight_kg) && { weight_kg: main }), ...(changed.length > 0 && { extras }) };
  return Object.keys(edit).length ? edit : null;
}

/** Adds an exercise, or brings back one of that name in the unit asked for. The database wants
 * every exercise in a category, which Day doesn't show. */
export function addExercise(items: Row[], categories: Row[], name: string, unit: string, extras: string[], today: string): Change[] {
  const there = items.find((item) => sameName(item, name));
  if (there) {
    const all = [...new Set([...extraUnitsIn(there), ...extras])];
    return [{ table: "workout_items", edit: { id: there.id, is_archived: false, ...(unit !== (there.unit ?? UNITS[0]) && { unit }), ...(!sameUnits(all, extraUnitsIn(there)) && { extra_units: all }) } }];
  }
  const wanted = unit === "minutes" ? "Cardio" : "Strength Training";
  const mine = categories.filter((category) => category.item_type === "workout");
  const category = mine.find((other) => sameName(other, wanted)) ?? mine[0];
  const category_id = category?.id ?? crypto.randomUUID();
  return [
    ...(category ? [] : [{ table: "categories" as const, row: { id: category_id, item_type: "workout", name: wanted } }]),
    { table: "workout_items", row: { id: crypto.randomUUID(), name: tidy(name), category_id, unit, ...(extras.length > 0 && { extra_units: extras }), is_archived: false, created_date: today } },
  ];
}
