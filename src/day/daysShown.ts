import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { prefsOf, savePrefs } from "./parts/preferences";

/** How many days the strip at the top can show. */
export const DAYS_SHOWN = [3, 4, 5, 6, 7];
export const WEEK = 7;

/** A whole week, until the person chooses fewer days. */
export function daysShown(preferences: Row | undefined): number {
  const chosen = Number(prefsOf(preferences).daysShown);
  return DAYS_SHOWN.includes(chosen) ? chosen : WEEK;
}

export const showDays = (preferences: Row | undefined, days: number): Change => savePrefs(preferences, { daysShown: days });
