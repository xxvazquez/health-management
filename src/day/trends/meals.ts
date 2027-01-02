import { daysWithFood, likedMeals, recordedFoods, type EatenDay } from "../../../supabase/functions/_shared/meals";
import type { Food } from "../meals/meals";
import { recordedFrom, type Weeks } from "./weeks";

const upTo = (days: Map<string, EatenDay>, { today }: Weeks) => daysWithFood(days).filter(([date]) => date <= today);

/** The weeks from the first day on which any ingredient was recorded. */
export const mealWeeks = (days: Map<string, EatenDay>, weeks: Weeks): Weeks => recordedFrom(weeks, upTo(days, weeks).map(([date]) => date));

/** From the week `start` on: every ingredient with its days, on how many of them in each week in which any was recorded, and its first and last day outside these weeks too, and what was liked. */
export function eatenIn(days: Map<string, EatenDay>, foods: Food[], weeks: Weeks, start: number) {
  const ever = upTo(days, weeks);
  const looked = ever.filter(([date]) => (weeks.of(date) ?? -1) >= start);
  const seen = [...new Set(looked.map(([date]) => weeks.of(date)!))];
  const always = new Map(recordedFoods(ever, foods).map(({ food, dates }) => [food.id, dates]));
  return {
    recorded: recordedFoods(looked, foods).map((one) => {
      const all = always.get(one.food.id)!;
      return { ...one, points: seen.map((week) => ({ week, value: one.dates.filter((date) => weeks.of(date) === week).length })), first: all[0], last: all.at(-1)! };
    }),
    liked: likedMeals(looked, foods),
  };
}
export type Recorded = ReturnType<typeof eatenIn>["recorded"][number];
