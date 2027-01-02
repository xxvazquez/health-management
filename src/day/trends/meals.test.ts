import { expect, it } from "vitest";
import { eatenByDay } from "../../../supabase/functions/_shared/meals";
import type { Food } from "../meals/meals";
import { eatenIn, mealWeeks } from "./meals";
import { weeksOf } from "./weeks";

// A Sunday, so every week begins on a Monday.
const today = "2026-12-20";
const food = (id: string, on = true): Food => ({ id, name: id, group: "g", on });
const foods = [food("Apple"), food("Bread"), food("Old", false)];
const log = (item_id: string, date: string, meal_tag: string | null) => ({ item_id, date, meal_tag });
const read = (logs: object[], about: object[] = [], last = 4) => {
  const weeks = weeksOf(["2026-11-02"], today);
  const days = eatenByDay(logs, about);
  return { weeks: mealWeeks(days, weeks), count: weeks.count, ...eatenIn(days, foods, weeks, weeks.count - last) };
};

it("counts an ingredient once a day however often it was eaten, and leaves a week without any meal unknown", () => {
  const { recorded, count, weeks } = read([log("Apple", "2026-11-10", "Breakfast"), log("Apple", "2026-12-01", "Breakfast"), log("Apple", "2026-12-01", "Afternoon snack"), log("Apple", "2026-12-02", null), log("Bread", "2026-12-15", "Lunch"), log("Old", "2026-12-15", "Lunch")]);
  expect(recorded).toMatchObject([
    { food: { id: "Apple" }, dates: ["2026-12-01", "2026-12-02"], at: [1, 0, 0, 1], first: "2026-11-10", last: "2026-12-02", points: [{ week: count - 3, value: 2 }, { week: count - 1, value: 0 }] },
    { food: { id: "Bread" }, dates: ["2026-12-15"], at: [0, 1, 0, 0] },
  ]);
  expect(weeks.first).toBe("2026-11-10");
});

it("shows what was liked by the last time that was said, the same ingredients at the same meal as one", () => {
  const meal = (date: string, rating: number | null, tag = "Lunch") => ({ logs: [log("Bread", date, tag), log("Apple", date, tag)], about: { date, meal_tag: tag, rating } });
  const all = [meal("2026-12-10", 2), meal("2026-12-12", 5), meal("2026-12-14", null), meal("2026-12-14", 3, "Dinner")];
  expect(read(all.flatMap(({ logs }) => logs), all.map(({ about }) => about)).liked).toMatchObject([{ name: "Apple, bread", meal: "Lunch", liked: 5, times: 3 }]);
});
