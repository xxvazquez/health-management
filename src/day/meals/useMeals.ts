import { useMemo } from "react";
import { useData } from "@/data/DataProvider";
import { eatenByDay } from "../../../supabase/functions/_shared/meals";
import { foodGroupsFrom, foodsFrom } from "./meals";

/** The person's ingredients in their groups, and what was eaten on each day. */
export function useMeals() {
  const { rows } = useData();
  const [items, categories, logs, about, preferences] = [rows("food_items"), rows("categories"), rows("food_logs"), rows("meals"), rows("user_preferences")[0]];
  const foods = useMemo(() => foodsFrom(items), [items]);
  const groups = useMemo(() => foodGroupsFrom(categories, preferences), [categories, preferences]);
  const days = useMemo(() => eatenByDay(logs, about), [logs, about]);
  return { foods, groups, logs, days };
}
