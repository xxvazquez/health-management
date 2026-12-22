/** Log's sections — ids, accents, icons, links and the `?tab=` parsing —
 * plus the meal and date-label helpers its screens share. */

import { addDaysToDate } from "@/lib/aggregations/common";
import type { ItemType } from "@/taxonomy/categories";

export const TABS: { type: ItemType; label: string; singular: string; placeholder: string; defaultCategory: string; countable: boolean }[] = [
  { type: "food", label: "Food", singular: "food", placeholder: "Add a food or ingredient…", defaultCategory: "Misc", countable: true },
  { type: "outcome", label: "Symptoms", singular: "symptom", placeholder: "Add a symptom…", defaultCategory: "Other Symptom", countable: false },
  // A supplement row counts doses instead (1 → 2 → 3 → clear, see
  // `cycleDose`), one untagged log per dose.
  { type: "supplement", label: "Supplements", singular: "supplement", placeholder: "Add a supplement…", defaultCategory: "Other", countable: false },
  { type: "habit", label: "Habits", singular: "habit", placeholder: "Add a habit…", defaultCategory: "Daily", countable: false },
];

export type LogTab = ItemType | "stool" | "workout" | "cycle" | "coffee" | "home" | "paper" | "timeline" | "summary";

/** The sections of Log's day screen, in order. The rest open as screens of their own. */
export const DAY_SECTIONS = ["outcome", "supplement", "cycle", "habit"] as const;
export type DaySection = (typeof DAY_SECTIONS)[number];

export function isDaySection(tab: LogTab): tab is DaySection {
  return (DAY_SECTIONS as readonly LogTab[]).includes(tab);
}

/** Each section's Settings section and Trends dashboard. One with a `trendsLabel` shows that link on screen, the others in the ⋯ menu. */
export const SECTION_LINKS: Partial<Record<LogTab, { manage?: string; trends?: string; trendsLabel?: string }>> = {
  food: { manage: "Food", trends: "food" },
  outcome: { manage: "Symptoms", trends: "patterns", trendsLabel: "Symptom trends" },
  supplement: { manage: "Supplements", trends: "supplements", trendsLabel: "Supplement trends" },
  habit: { manage: "Habits", trends: "habits", trendsLabel: "Habit trends" },
  stool: { manage: "Stool options", trends: "digestion" },
  workout: { manage: "Workout", trends: "workout", trendsLabel: "Workout trends" },
  cycle: { trends: "cycle", trendsLabel: "Cycle trends" },
  coffee: { manage: "Coffee" },
  home: { manage: "Home", trends: "home" },
};
export const STOOL_ACCENT = "var(--series-indigo)";
// Distinct from every TYPE_ACCENT and from STOOL_ACCENT so all seven tabs
// stay visually distinguishable at a glance in this one nav row. Matches
// TYPE_ACCENT.workout in taxonomy/categories.ts — kept as its own constant
// here (rather than imported) since this file also needs accents for
// stool/cycle, which aren't real ItemTypes and have no TYPE_ACCENT entry.
export const WORKOUT_ACCENT = "var(--series-activity)";
export const CYCLE_ACCENT = "var(--series-4)";
export const COFFEE_ACCENT = "var(--series-slate)";
export const HOME_ACCENT = "var(--series-magenta)";

/** Each section's and screen's icon, the same glyphs as the matching Settings rows. */
export const SECTION_ICON: Record<string, string> = {
  checkin: "sun",
  summary: "sun",
  food: "fork",
  outcome: "stomach",
  supplement: "pill",
  habit: "sparkle",
  stool: "drop",
  workout: "dumbbell",
  cycle: "heart",
  coffee: "mug",
  home: "home",
  journal: "book",
  paper: "clipboard",
  timeline: "clock",
};

export const MEAL_OPTIONS = ["Breakfast", "Lunch", "Dinner", "Snack"] as const;

/** Guesses which meal is being logged from the current time of day, so the
 * selector starts on something plausible instead of always "Breakfast" —
 * still just a starting point, never locked in. Snack is never auto-picked;
 * it's always a deliberate choice. Before 03:00 it's still the previous
 * day's evening (see `todayLocalISODate`), so Dinner. */
export function defaultMealForTime(now: Date = new Date()): (typeof MEAL_OPTIONS)[number] {
  const h = now.getHours();
  if (h < 3) return "Dinner";
  if (h < 12) return "Breakfast";
  if (h < 18) return "Lunch";
  return "Dinner";
}

export function formatDateLabel(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDaysToDate(today, -1)) return "Yesterday";
  const [y, m, d] = date.split("-").map(Number);
  const sameYear = y === Number(today.slice(0, 4));
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: sameYear ? undefined : "numeric" });
}

/** The day in full: "Sunday 20 December", with the year when
 * it isn't this one; `short` for a phone, "Sun 20 Dec" or "20 Dec 2025". */
export function fullDateLabel(date: string, today: string, short = false): string {
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(y, m - 1, d);
  const weekday = day.toLocaleDateString("en-GB", { weekday: short ? "short" : "long" });
  const month = day.toLocaleDateString("en-GB", { month: short ? "short" : "long" });
  if (y === Number(today.slice(0, 4))) return `${weekday} ${d} ${month}`;
  return short ? `${d} ${month} ${y}` : `${weekday} ${d} ${month} ${y}`;
}

const TAB_ALIASES: Record<string, string> = { symptoms: "outcome", supplements: "supplement", habits: "habit", stool: "summary" };

const ALL_LOG_TABS: readonly string[] = [...TABS.map((t) => t.type), "stool", "workout", "cycle", "coffee", "home", "paper", "timeline", "summary"];

/** A section id from a `?tab=` value or saved preference — the visible
 * names work too (symptoms → outcome). Stool is logged on the day screen. */
function parseLogTab(value: string | null): LogTab | null {
  if (!value) return null;
  const id = TAB_ALIASES[value] ?? value;
  return ALL_LOG_TABS.includes(id) ? (id as LogTab) : null;
}

export function tabFromUrl(): LogTab | null {
  return parseLogTab(new URLSearchParams(window.location.search).get("tab"));
}

