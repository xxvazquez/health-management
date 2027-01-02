import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { MEALS, type EatenDay, type MealName, type Tag } from "../../../supabase/functions/_shared/meals";
import { groupsInOrder } from "../parts/preferences";
import { sameWord, sortedBy, tidy } from "../parts/words";

/** A group of ingredients. */
export interface FoodGroup {
  id: string;
  name: string;
}
/** One ingredient, with the id of its group. */
export interface Food extends FoodGroup {
  group: string;
  on: boolean;
}

const partsOf = (meal: MealName): readonly { tag: Tag; name: string }[] => MEALS.find(({ name }) => name === meal)!.parts;

/** The parts that were recorded of a meal on one day. */
export const recordedParts = (day: EatenDay | undefined, meal: MealName) => partsOf(meal).flatMap((part) => (day?.meals.has(part.tag) ? [{ ...part, eaten: day.meals.get(part.tag)! }] : []));
/** The parts there are to choose from. Only a snack has several, and the unknown one only where it was recorded. */
export const offeredParts = (day: EatenDay | undefined, meal: MealName) => partsOf(meal).filter(({ tag }) => tag !== "Snack" || day?.meals.has(tag));
/** The part a meal opens on: of a saved one the first there is, and of a new one that of this hour. */
export const firstPart = (day: EatenDay | undefined, meal: MealName, hour: number): Tag => recordedParts(day, meal)[0]?.tag ?? (meal === "Snack" && hour >= 12 ? "Afternoon snack" : partsOf(meal)[0].tag);

/** Every ingredient from A to Z, the archived ones included. */
export const foodsFrom = (items: Row[]): Food[] => sortedBy(items.map(({ id, name, category_id, is_archived }) => ({ id: String(id), name: String(name), group: String(category_id), on: !is_archived })), ({ name }) => name);
/** The person's groups, from A to Z or as they were arranged. */
export const foodGroupsFrom = (categories: Row[], preferences: Row | undefined): FoodGroup[] => groupsInOrder(preferences, "meals", categories.filter(({ item_type }) => item_type === "food").map(({ id, name }) => ({ id: String(id), name: String(name) })), ({ id }) => id);

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Whether each word that was typed begins a word of this name, whatever its accents. */
export function isFound(name: string, typed: string): boolean {
  const words = plain(name).split(/[^\p{L}\p{N}]+/u);
  return plain(typed).split(/\s+/).filter(Boolean).every((part) => words.some((word) => word.startsWith(part)));
}

/** Something eaten before, as it was: the same ingredients, and how many times. */
export interface Before {
  /** Its ingredients, the same whatever order they were recorded in. */
  key: string;
  foods: string[];
  times: number;
  last: string;
}
/** What was eaten at this meal on other days, or at another part of this one: most often first, and then the latest. */
export function eatenBefore(days: Map<string, EatenDay>, meal: MealName, day: string, tag: Tag): Before[] {
  const found = new Map<string, Before>();
  for (const [date, eaten] of days)
    for (const part of recordedParts(eaten, meal)) {
      if (!part.eaten.foods.length || (date === day && part.tag === tag)) continue;
      const foods = [...part.eaten.foods].sort();
      const key = foods.join(" ");
      const one = found.get(key) ?? { key, foods, times: 0, last: date };
      found.set(key, { ...one, times: one.times + 1, last: date > one.last ? date : one.last });
    }
  return [...found.values()].sort((a, b) => b.times - a.times || (a.last < b.last ? 1 : -1));
}

const logsAt = (logs: Row[], day: string, tag: Tag) => logs.filter(({ date, meal_tag }) => date === day && meal_tag === tag);

/** What a tap on one ingredient, or on all of an earlier meal, changes: it adds those that aren't there, or takes all of them away when every one is. The value is how many times it was eaten, never an amount. */
export function tapFoods(logs: Row[], day: string, tag: Tag, foods: string[]): Change[] {
  const there = logsAt(logs, day, tag).filter(({ item_id }) => foods.includes(String(item_id)));
  const missing = foods.filter((food) => !there.some(({ item_id }) => item_id === food));
  if (!missing.length) return there.map(({ id }) => ({ table: "food_logs", remove: { id } }));
  return missing.map((item_id) => ({ table: "food_logs", row: { id: crypto.randomUUID(), item_id, date: day, meal_tag: tag, value: 1, product_id: null } }));
}

/** Keeps how much a meal was liked, or its note. */
export const sayOf = (day: string, tag: Tag, said: { rating?: number | null; note?: string }): Change => ({ table: "meals", row: { date: day, meal_tag: tag, ...said, ...("note" in said && { note: said.note?.trim() ? said.note : null }) } });

/** Takes a meal away: its ingredients, and what was said of it. */
export const removeMeal = (logs: Row[], about: Row[], day: string, tag: Tag): Change[] => [
  ...logsAt(logs, day, tag).map(({ id }): Change => ({ table: "food_logs", remove: { id } })),
  ...logsAt(about, day, tag).map((): Change => ({ table: "meals", remove: { date: day, meal_tag: tag } })),
];

/** Where another ingredient already has this name, or null. A new one may have that of an archived one, which then comes back. */
export function foodTaken(foods: Food[], name: string, id?: string): string | null {
  const other = foods.find((food) => food.id !== id && sameWord(food.name, name));
  if (!other || (!id && !other.on)) return null;
  return other.on ? "the list" : "Archived";
}

/** Adds an ingredient, brings back the archived one of that name, or with an `id` changes that one. Its group is made when there is none of that name. `food` is the id it has. */
export function keepFood(foods: Food[], groups: FoodGroup[], words: { name: string; group: string }, today: string, id?: string): { food: string; changes: Change[] } {
  const known = groups.find(({ name }) => sameWord(name, words.group));
  const category_id = known?.id ?? crypto.randomUUID();
  const made: Change[] = known ? [] : [{ table: "categories", row: { id: category_id, item_type: "food", name: tidy(words.group) } }];
  const name = tidy(words.name);
  const there = id ?? foods.find((food) => sameWord(food.name, name))?.id;
  const food = there ?? crypto.randomUUID();
  return { food, changes: [...made, there ? { table: "food_items", edit: { id: food, category_id, is_archived: false, ...(id && { name }) } } : { table: "food_items", row: { id: food, name, category_id, is_archived: false, created_date: today } }] };
}

/** Gives a group another name. Another group that has it already takes its ingredients in. */
export function nameFoodGroup(foods: Food[], groups: FoodGroup[], id: string, name: string): Change[] {
  const other = groups.find((group) => group.id !== id && sameWord(group.name, name));
  return other ? foods.filter(({ group }) => group === id).map((food) => ({ table: "food_items", edit: { id: food.id, category_id: other.id } })) : [{ table: "categories", edit: { id, name: tidy(name) } }];
}
