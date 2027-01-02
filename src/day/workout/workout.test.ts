import { expect, it } from "vitest";
import { addExercise, changeExercise, editOf, exercisesFrom, heldIn, lastByDay, liftsFrom, linesOf, moreThanBefore, shadesOf, unitFrom, unitsOf, unitTaken, wholeText } from "./workout";

const items = [
  { id: "sq", name: "Squat", unit: "kg", is_archived: false },
  { id: "be", name: "Bench Press", unit: "kg", is_archived: true },
  { id: "st", name: "Steps", unit: "steps", is_archived: false },
];
const log = (id: string, item_id: string, date: string, weight_kg: number, updated_at: string) => ({ id, item_id, date, weight_kg, updated_at });

it("lists the exercises in the person's order and leaves out the phone's steps", () => {
  expect(exercisesFrom(items, undefined).map(({ id }) => id)).toEqual(["be", "sq"]);
  expect(exercisesFrom(items, { prefs: { orders: { workout: ["sq", "be"] } } }).map(({ id }) => id)).toEqual(["sq", "be"]);
});

it("gives each day the last weight of every exercise, those switched off included", () => {
  const exercises = exercisesFrom(items, undefined);
  const logs = [
    log("2", "sq", "2026-12-23", 62.5, "2026-12-23T18:10:00.5+00:00"),
    log("1", "sq", "2026-12-23", 60, "2026-12-23T18:00:00Z"),
    log("3", "be", "2026-12-23", 40, "2026-12-23T17:00:00Z"),
    log("4", "st", "2026-12-23", 9000, "2026-12-23T22:00:00Z"),
    log("5", "sq", "2026-12-21", 70, "2026-12-24T09:00:00Z"),
  ];
  const days = lastByDay(liftsFrom(logs, exercises), exercises);
  expect([...days].map(([day, lifts]) => [day, lifts.map((lift) => lift.weight_kg)])).toEqual([["2026-12-21", [70]], ["2026-12-23", [40, 62.5]]]);
});

it("adds an exercise once, and switches one back on instead of adding it again", () => {
  expect(heldIn(items, " squat ")).toBe("the list");
  expect(heldIn(items, "steps")).toBe("Apple Health");
  expect(heldIn(items, "bench  press")).toBeNull();
  expect(addExercise(items, [], "bench press", "kg", [], "2026-12-24")).toEqual([{ table: "workout_items", edit: { id: "be", is_archived: false } }]);
  const [category, item] = addExercise(items, [], " Hip  thrust ", "kg", [], "2026-12-24");
  expect(category).toMatchObject({ table: "categories", row: { item_type: "workout", name: "Strength Training" } });
  expect(item).toMatchObject({ row: { name: "Hip thrust", unit: "kg", category_id: "row" in category && category.row.id } });
  expect(addExercise(items, [{ id: "c", item_type: "workout", name: "Cardio" }], "Running", "minutes", [], "2026-12-24")).toMatchObject([{ row: { category_id: "c" } }]);
});

it("offers the units the exercises have, and takes a word for one there is already", () => {
  const units = unitsOf(exercisesFrom([...items, { id: "ru", name: "Running", unit: "km", is_archived: false }], undefined));
  expect(units).toEqual(["kg", "minutes", "reps", "km"]);
  expect(["KM", " min ", "h", "laps"].map((word) => unitFrom(word, units))).toEqual(["km", "minutes", "hours", "laps"]);
  expect([unitTaken("Steps"), unitTaken("km")]).toEqual(["Apple Health", null]);
});

it("compares a weight with the last one of the day before it, never with another of its own day", () => {
  const exercises = exercisesFrom(items, undefined);
  const lifts = liftsFrom([log("1", "sq", "2026-12-21", 40, "2026-12-21T18:00:00Z"), log("2", "sq", "2026-12-21", 45, "2026-12-21T18:10:00Z"), log("3", "sq", "2026-12-23", 50, "2026-12-23T18:00:00Z"), log("4", "sq", "2026-12-23", 42, "2026-12-23T18:10:00Z")], exercises);
  expect(lifts.map((lift) => moreThanBefore(lifts, lift))).toEqual([null, null, 5, -3]);
});

it("gives each exercise its line in the order of the card, and an archived one only in a week it was done", () => {
  const exercises = exercisesFrom([...items, { id: "de", name: "Deadlift", unit: "kg", is_archived: false }], undefined);
  const lifts = liftsFrom([log("1", "be", "2026-12-21", 40, "2026-12-21T18:00:00Z"), log("2", "sq", "2026-12-23", 60, "2026-12-23T18:00:00Z")], exercises);
  const lines = (...days: string[]) => linesOf(exercises, lifts, days).map(({ id }) => id);
  expect([lines("2026-12-20", "2026-12-21"), lines("2026-12-23")]).toEqual([["be", "sq"], ["sq"]]);
});

it("shades a weight among those of its own exercise, and one that never changed as the heaviest", () => {
  const lifts = liftsFrom([log("1", "sq", "2026-12-01", 40, "a"), log("2", "sq", "2026-12-08", 50, "b"), log("3", "sq", "2026-12-15", 60, "c"), log("4", "be", "2026-12-15", 20, "d")], exercisesFrom(items, undefined));
  expect(lifts.map(shadesOf(lifts))).toEqual([1, 3, 5, 5]);
});

it("keeps what was recorded beside a number, also when it isn't asked for any more", () => {
  const ride = (extra_units: string[]) => exercisesFrom([{ id: "cy", name: "Cycling", unit: "km", extra_units, is_archived: false }], undefined)[0];
  const [lift] = liftsFrom([{ ...log("1", "cy", "2026-12-21", 5, "2026-12-21T18:00:00Z"), extras: { kcal: 210, minutes: 25 } }], [ride([])]);
  expect([ride(["minutes", "kcal"]), ride(["minutes"]), ride([])].map((exercise) => wholeText(lift, exercise))).toEqual(["5 km, 25 min, 210 kcal", "5 km, 25 min, 210 kcal", "5 km, 210 kcal, 25 min"]);
  expect(ride(["km", "minutes"]).extras).toEqual(["minutes"]);
});

it("changes only the values that were chosen, and takes one out instead of making it 0", () => {
  const row = { id: "1", weight_kg: 5, extras: { kcal: 210, minutes: 25 } };
  expect([editOf(row, "km", { km: 5, minutes: 25 }), editOf(row, "km", { minutes: 30 }), editOf(row, "km", { km: 6, kcal: null }), editOf({ id: "1", weight_kg: 5 }, "km", { minutes: null })]).toEqual([null, { extras: { kcal: 210, minutes: 30 } }, { weight_kg: 6, extras: { minutes: 25 } }, null]);
});

it("sends the extras of an exercise only when they changed", () => {
  const [cycling] = exercisesFrom([{ id: "cy", name: "Cycling", unit: "km", extra_units: ["minutes"], is_archived: true }], undefined);
  expect(changeExercise(cycling, "Bike", "km", ["minutes"])).toEqual([{ table: "workout_items", edit: { id: "cy", name: "Bike" } }]);
  expect(changeExercise(cycling, "Cycling", "km", [])).toEqual([{ table: "workout_items", edit: { id: "cy", extra_units: [] } }]);
  expect(addExercise([{ id: "cy", name: "Cycling", unit: "km", extra_units: ["minutes"], is_archived: true }], [], "cycling", "km", ["kcal"], "2026-12-24")).toMatchObject([{ edit: { extra_units: ["minutes", "kcal"] } }]);
});
