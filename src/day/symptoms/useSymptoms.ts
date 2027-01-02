import { useMemo } from "react";
import { useData } from "@/data/DataProvider";
import { groupsFrom, recordedByDay, symptomsFrom } from "./symptoms";

/** The person's symptoms in their groups, and everything recorded for them. */
export function useSymptoms() {
  const { rows } = useData();
  const [items, categories, logs, preferences] = [rows("symptom_items"), rows("categories"), rows("symptom_logs"), rows("user_preferences")[0]];
  return useMemo(() => ({ symptoms: symptomsFrom(items, preferences), groups: groupsFrom(categories, preferences), logs, byDay: recordedByDay(logs) }), [items, categories, logs, preferences]);
}
