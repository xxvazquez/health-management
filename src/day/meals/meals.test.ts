import { expect, it } from "vitest";
import type { Row } from "@/data/tables";
import { eatenByDay, inWords } from "../../../supabase/functions/_shared/meals";
import { eatenBefore, firstPart, foodTaken, isFound, keepFood, offeredParts, recordedParts, removeMeal, tapFoods, type Food } from "./meals";

const DAY = "2026-12-20";
const log = (id: string, item_id: string, meal_tag: string | null, date = DAY): Row => ({ id, item_id, date, meal_tag });
const food = (name: string, on = true): Food => ({ id: name, name, group: "g", on });

it("shows an ingredient that two phones added to one meal once, and never guesses a meal", () => {
  const day = eatenByDay([log("1", "rice", "Lunch"), log("2", "rice", "Lunch"), log("3", "rice", "Dinner"), log("4", "nuts", null)], []).get(DAY)!;
  expect(day.meals.get("Lunch")!.foods).toEqual(["rice"]);
  expect([...day.meals.keys()]).toEqual(["Lunch", "Dinner"]);
  expect(day.loose).toEqual(["nuts"]);
});

it("keeps a meal with only a note, and leaves one with nothing in it out", () => {
  const days = eatenByDay([], [{ date: DAY, meal_tag: "Dinner", rating: null, note: "At a friend’s" }, { date: DAY, meal_tag: "Lunch", rating: null, note: null }]);
  expect([...days.get(DAY)!.meals]).toEqual([["Dinner", { foods: [], liked: null, note: "At a friend’s" }]]);
});

it("keeps the snacks of the morning and the afternoon apart, and an older one as it was", () => {
  const today = eatenByDay([log("1", "apple", "Afternoon snack")], []).get(DAY);
  expect(recordedParts(today, "Snack").map(({ name }) => name)).toEqual(["Afternoon"]);
  expect(offeredParts(today, "Snack").map(({ name }) => name)).toEqual(["Morning", "Afternoon"]);
  const older = eatenByDay([log("1", "apple", "Snack")], []).get(DAY);
  expect(offeredParts(older, "Snack").map(({ name }) => name)).toEqual(["Morning", "Afternoon", "Unknown"]);
  expect([firstPart(undefined, "Snack", 11), firstPart(undefined, "Snack", 12), firstPart(today, "Snack", 9), firstPart(older, "Snack", 9)]).toEqual(["Morning snack", "Afternoon snack", "Afternoon snack", "Snack"]);
});

it("adds what is missing of an earlier meal, and takes it away once all of it is there", () => {
  const logs = [log("1", "rice", "Lunch"), log("2", "rice", "Lunch"), log("3", "egg", "Dinner")];
  expect(tapFoods(logs, DAY, "Lunch", ["rice", "egg"])).toMatchObject([{ table: "food_logs", row: { item_id: "egg", date: DAY, meal_tag: "Lunch", value: 1 } }]);
  expect(tapFoods(logs, DAY, "Lunch", ["rice"])).toEqual(["1", "2"].map((id) => ({ table: "food_logs", remove: { id } })));
});

it("deletes one meal with what was said of it, and no other", () => {
  const about = [{ date: DAY, meal_tag: "Lunch", rating: 4 }, { date: DAY, meal_tag: "Dinner", rating: 2 }];
  expect(removeMeal([log("1", "rice", "Lunch"), log("2", "rice", "Dinner")], about, DAY, "Lunch")).toEqual([
    { table: "food_logs", remove: { id: "1" } },
    { table: "meals", remove: { date: DAY, meal_tag: "Lunch" } },
  ]);
});

it("offers what was eaten most often first, whatever the order it was recorded in", () => {
  const days = eatenByDay([log("1", "a", "Lunch", "2026-12-01"), log("2", "b", "Lunch", "2026-12-01"), log("3", "b", "Lunch", "2026-12-03"), log("4", "a", "Lunch", "2026-12-03"), log("5", "c", "Lunch", "2026-12-10"), log("6", "d", "Lunch"), log("7", "e", "Dinner")], []);
  expect(eatenBefore(days, "Lunch", DAY, "Lunch").map(({ foods, times }) => [foods.join(), times])).toEqual([["a,b", 2], ["c", 1]]);
});

it("finds a name by the beginning of any of its words", () => {
  const found = (typed: string) => ["Olive oil", "Crème fraîche", "Tomato"].filter((name) => isFound(name, typed));
  expect([found("oi"), found("creme"), found("oil ol"), found("mato")]).toEqual([["Olive oil"], ["Crème fraîche"], ["Olive oil"], []]);
});

it("writes ingredients in one line", () => {
  expect(inWords(["Olive oil", "Apple", "MCT oil"], [food("Apple"), food("MCT oil"), food("Olive oil")])).toBe("Apple, MCT oil, olive oil");
});

it("brings back an archived ingredient of that name, and makes a group only when it is new", () => {
  const foods = [food("Kiwi", false), food("Pear")];
  const groups = [{ id: "g", name: "Fruit" }];
  expect([foodTaken(foods, "pear"), foodTaken(foods, "kiwi"), foodTaken(foods, "kiwi", "Pear")]).toEqual(["the list", null, "Archived"]);
  expect(keepFood(foods, groups, { name: " kiwi", group: "fruit" }, DAY)).toEqual({ food: "Kiwi", changes: [{ table: "food_items", edit: { id: "Kiwi", category_id: "g", is_archived: false } }] });
  const { changes } = keepFood(foods, groups, { name: "Salmon", group: "Fish" }, DAY);
  expect(changes).toMatchObject([{ table: "categories", row: { item_type: "food", name: "Fish" } }, { table: "food_items", row: { name: "Salmon" } }]);
});
