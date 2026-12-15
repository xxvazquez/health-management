/** Mirrors ItemSchedule in src/lib/aggregations/schedule.ts (Edge Functions
 * can't import from src/): no entry means every day; `days` are Monday-based
 * weekday indexes; "none" (No schedule) and "as-needed" are set in Settings. */
export type ItemSchedule =
  | { kind: "weekly"; times: number }
  | { kind: "days"; days: number[] }
  | { kind: "none" }
  | { kind: "as-needed" };

export function weekdayIndex(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** Whether an item still wants its reminder today: every day with no
 * entry, never on a day off a "specific days" schedule, not once an
 * "N× a week" item has been logged N days this week, and never for No
 * schedule or As needed. */
export function wantsReminderToday(schedule: ItemSchedule | undefined, today: string, daysLoggedThisWeek: number): boolean {
  if (!schedule) return true;
  switch (schedule.kind) {
    case "days":
      return schedule.days.includes(weekdayIndex(today));
    case "weekly":
      return daysLoggedThisWeek < schedule.times;
    default:
      return false;
  }
}
