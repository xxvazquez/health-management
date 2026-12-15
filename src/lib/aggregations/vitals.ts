/** Blood-pressure classification and small vitals helpers — pure, shared
 * by the Health → Vitals tab, the Results tab's overview and Highlights. */

import { addDaysToDate } from "./common";

type BpCategory = "low" | "normal" | "elevated" | "stage1" | "stage2" | "crisis";

interface BpCategoryInfo {
  id: BpCategory;
  label: string;
  /** CSS colour token for the dot / zone. */
  color: string;
}

/** Low blood pressure: systolic under 90 or diastolic under 60 mmHg. */
export const BP_LOW_SYSTOLIC = 90;
export const BP_LOW_DIASTOLIC = 60;

const CATEGORY_INFO: Record<BpCategory, BpCategoryInfo> = {
  low: { id: "low", label: "Low", color: "var(--series-2)" },
  normal: { id: "normal", label: "Normal", color: "var(--status-good)" },
  elevated: { id: "elevated", label: "Elevated", color: "var(--series-3)" },
  stage1: { id: "stage1", label: "Stage 1", color: "var(--status-warning)" },
  stage2: { id: "stage2", label: "Stage 2", color: "var(--status-critical)" },
  crisis: { id: "crisis", label: "Crisis", color: "var(--status-serious)" },
};

/** ACC/AHA 2017 categories, plus "Low" (under 90/60). A reading takes the
 * higher of what its systolic and diastolic each imply; a low reading that
 * isn't Stage 1 or worse counts as Low rather than Elevated. Shown for
 * reference, not as a diagnosis. */
export function bpCategory(systolic: number, diastolic: number): BpCategoryInfo {
  if (systolic > 180 || diastolic > 120) return CATEGORY_INFO.crisis;
  if (systolic >= 140 || diastolic >= 90) return CATEGORY_INFO.stage2;
  if (systolic >= 130 || diastolic >= 80) return CATEGORY_INFO.stage1;
  if (systolic < BP_LOW_SYSTOLIC || diastolic < BP_LOW_DIASTOLIC) return CATEGORY_INFO.low;
  if (systolic >= 120) return CATEGORY_INFO.elevated;
  return CATEGORY_INFO.normal;
}

/** How far back the Highlights vitals look, and the fewest blood-pressure
 * readings an average needs there. */
export const VITALS_RECENT_DAYS = 30;
export const MIN_BP_READINGS = 3;

const FLAGGED_BP: ReadonlySet<BpCategory> = new Set(["low", "stage1", "stage2", "crisis"]);

const recentStart = (today: string) => addDaysToDate(today, -(VITALS_RECENT_DAYS - 1));

/** The last 30 days' average blood pressure when it reads Low or Stage 1
 * or worse by `bpCategory`, from at least three readings. `date` is each
 * reading's local day. */
export function recentBpFlag(
  readings: { date: string; systolic: number; diastolic: number }[],
  today: string,
): { systolic: number; diastolic: number; count: number; first: string; last: string; category: BpCategoryInfo } | null {
  const start = recentStart(today);
  const recent = readings.filter((r) => r.date >= start && r.date <= today);
  if (recent.length < MIN_BP_READINGS) return null;
  const systolic = Math.round(recent.reduce((n, r) => n + r.systolic, 0) / recent.length);
  const diastolic = Math.round(recent.reduce((n, r) => n + r.diastolic, 0) / recent.length);
  const category = bpCategory(systolic, diastolic);
  if (!FLAGGED_BP.has(category.id)) return null;
  const dates = recent.map((r) => r.date).sort();
  return { systolic, diastolic, count: recent.length, first: dates[0], last: dates[dates.length - 1], category };
}

/** The latest weight in the last 30 days when it's outside the user's own
 * goal — a personal target, not a clinical range. Readings on the same day
 * keep their given order, newest first as `useVitals` returns them. */
export function weightGoalFlag(
  readings: { date: string; kg: number }[],
  goal: { lowKg: number; highKg: number } | null,
  today: string,
): { kg: number; date: string; direction: "below" | "above"; goal: { lowKg: number; highKg: number } } | null {
  if (!goal) return null;
  const start = recentStart(today);
  const latest = readings.filter((r) => r.date >= start && r.date <= today).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!latest) return null;
  if (latest.kg < goal.lowKg) return { kg: latest.kg, date: latest.date, direction: "below", goal };
  if (latest.kg > goal.highKg) return { kg: latest.kg, date: latest.date, direction: "above", goal };
  return null;
}
