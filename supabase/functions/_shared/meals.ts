// What the app and the weekly email both say about meals.

/** The meals of a day, in the order of the card. A record keeps the word of its part, so a snack says whether it was in the morning. */
export const MEALS = [
  { name: "Breakfast", parts: [{ tag: "Breakfast", name: "" }] },
  { name: "Lunch", parts: [{ tag: "Lunch", name: "" }] },
  { name: "Dinner", parts: [{ tag: "Dinner", name: "" }] },
  {
    name: "Snack",
    parts: [
      { tag: "Morning snack", name: "Morning" },
      { tag: "Afternoon snack", name: "Afternoon" },
      // One recorded without a part of the day. It stays as it is, and no new one is made.
      { tag: "Snack", name: "Unknown" },
    ],
  },
] as const;
export type MealName = (typeof MEALS)[number]["name"];
export type Tag = (typeof MEALS)[number]["parts"][number]["tag"];

export const mealOf = (tag: Tag): MealName => MEALS.find(({ parts }) => parts.some((part) => part.tag === tag))!.name;
const isTag = (tag: unknown): tag is Tag => MEALS.some(({ parts }) => parts.some((part) => part.tag === tag));

/** What was eaten at one meal. Nothing else is known of it: an ingredient that isn't there wasn't recorded. */
export interface Eaten {
  /** The ingredients by their ids, each once. */
  foods: string[];
  /** How much it was liked, from 1 to 5. */
  liked: number | null;
  note: string;
}
export interface EatenDay {
  meals: Map<Tag, Eaten>;
  /** What was recorded for the day without saying at which meal. */
  loose: string[];
}

/** What was eaten on each day. A day that isn't there is unknown, never one without food. */
export function eatenByDay(logs: { date?: unknown; meal_tag?: unknown; item_id?: unknown }[], about: { date?: unknown; meal_tag?: unknown; rating?: unknown; note?: unknown }[]): Map<string, EatenDay> {
  const days = new Map<string, EatenDay>();
  const dayOf = (date: string) => {
    const day = days.get(date) ?? { meals: new Map<Tag, Eaten>(), loose: [] };
    days.set(date, day);
    return day;
  };
  const mealAt = ({ meals }: EatenDay, tag: Tag) => {
    const meal = meals.get(tag) ?? { foods: [], liked: null, note: "" };
    meals.set(tag, meal);
    return meal;
  };
  for (const { date, meal_tag, item_id } of logs) {
    const day = dayOf(String(date));
    const foods = isTag(meal_tag) ? mealAt(day, meal_tag).foods : day.loose;
    if (!foods.includes(String(item_id))) foods.push(String(item_id));
  }
  for (const { date, meal_tag, rating, note } of about) {
    if (!isTag(meal_tag) || (!rating && !note)) continue;
    Object.assign(mealAt(dayOf(String(date)), meal_tag), { liked: rating ? Number(rating) : null, note: String(note ?? "") });
  }
  return days;
}

/** An ingredient, as much as is needed to name it. They come from A to Z, the archived ones included. */
interface Named {
  id: string;
  name: string;
  on: boolean;
}
/** A name inside a line. Only a word that is written with a single capital loses it, so "MCT oil" stays. */
const inSentence = (name: string) => (/^\p{Lu}[^\p{Lu}]*$/u.test(name) ? name[0].toLowerCase() + name.slice(1) : name);
/** The names of some ingredients in one line, from A to Z: "Apple, olive oil". `after` something in the same line the first has no capital either. */
export function inWords(ids: string[], foods: Pick<Named, "id" | "name">[], after = false): string {
  const names = foods.filter(({ id }) => ids.includes(id)).map(({ name }) => name);
  return names.map((name, i) => (i || after ? inSentence(name) : name)).join(", ");
}

/** Everything that was recorded on a day, each ingredient once. */
const foodsOn = ({ meals, loose }: EatenDay) => new Set([...[...meals.values()].flatMap(({ foods }) => foods), ...loose]);
/** The days on which any ingredient was recorded, the earliest first. */
export const daysWithFood = (days: Map<string, EatenDay>) => [...days].filter(([, day]) => foodsOn(day).size > 0).sort(([a], [b]) => (a < b ? -1 : 1));

/** On which of these days each ingredient was recorded and at how many of each meal, the one of most days first. Archived ones aren't there. */
export const recordedFoods = <Food extends Named>(days: [string, EatenDay][], foods: Food[]) =>
  foods
    .filter(({ on }) => on)
    .map((food) => ({
      food,
      dates: days.filter(([, day]) => foodsOn(day).has(food.id)).map(([date]) => date),
      at: MEALS.map(({ parts }) => days.reduce((sum, [, { meals }]) => sum + parts.filter(({ tag }) => meals.get(tag)?.foods.includes(food.id)).length, 0)),
    }))
    .filter(({ dates }) => dates.length > 0)
    .sort((a, b) => b.dates.length - a.dates.length);

/** The same ingredients together at one meal, with how much they were liked the last time that was said. */
export interface Liked {
  key: string;
  name: string;
  meal: MealName;
  liked: number;
  times: number;
}
/** From this on something is liked. */
const LEAST_LIKED = 4;
/** What was liked on these days, the most first, and then what was eaten most often. */
export function likedMeals(days: [string, EatenDay][], foods: Named[]): Liked[] {
  const found = new Map<string, Liked>();
  for (const [, { meals }] of days)
    for (const [tag, eaten] of meals) {
      if (!eaten.foods.length) continue;
      const meal = mealOf(tag);
      const key = [meal, ...[...eaten.foods].sort()].join(" ");
      const before = found.get(key);
      // Nothing said yet is less than anything that can be said.
      found.set(key, { key, meal, name: inWords(eaten.foods, foods), liked: eaten.liked ?? before?.liked ?? 0, times: (before?.times ?? 0) + 1 });
    }
  return [...found.values()].filter(({ liked }) => liked >= LEAST_LIKED).sort((a, b) => b.liked - a.liked || b.times - a.times);
}
