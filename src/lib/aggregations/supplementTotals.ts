import { isoWeekStart, listDatesBetween, round1 } from "./common";
import { isScheduledDay, isUnscheduled, type ItemSchedule } from "./schedule";
import type { SupplementMonthTotal } from "@/lib/supabase/supplementTotals";

function monthEnd(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
}

/** Doses the schedule expects in `month` (`YYYY-MM`), up to `today` in the
 * current month; null for As needed / No schedule. Every day and specific
 * weekdays count scheduled days; N× a week counts N per week, scaled down
 * for a week the month only partly covers (as daily adherence does). */
export function expectedInMonth(schedule: ItemSchedule | undefined, month: string, today: string): number | null {
  if (isUnscheduled(schedule)) return null;
  const end = monthEnd(month) < today ? monthEnd(month) : today;
  if (end < `${month}-01`) return 0;
  const dates = listDatesBetween(`${month}-01`, end);
  if (!schedule || schedule.kind === "days") return dates.filter((d) => isScheduledDay(schedule, d)).length;
  const weeks = new Map<string, number>();
  for (const d of dates) weeks.set(isoWeekStart(d), (weeks.get(isoWeekStart(d)) ?? 0) + 1);
  let expected = 0;
  for (const days of weeks.values()) expected += Math.min(schedule.times, Math.round((schedule.times * days) / 7));
  return expected;
}

/** A paper month's consistency: its total against what the schedule
 * expected, capped at 100%. Null when nothing was expected. */
export function paperPct(doses: number, schedule: ItemSchedule | undefined, month: string, today: string): number | null {
  const expected = expectedInMonth(schedule, month, today);
  if (!expected) return null;
  return round1((Math.min(doses, expected) / expected) * 100);
}

/** item id → month → doses. */
export function totalsByItem(totals: SupplementMonthTotal[]): Map<string, Map<string, number>> {
  const m = new Map<string, Map<string, number>>();
  for (const t of totals) {
    const months = m.get(t.itemId) ?? new Map<string, number>();
    months.set(t.month, t.doses);
    m.set(t.itemId, months);
  }
  return m;
}

/** Days in `month` each supplement was logged daily, by item id — kept
 * apart from the monthly total, never added to it. */
export function dailyDaysInMonth(logs: { itemIdentity: string; itemType: string; date: string }[], month: string): Map<string, number> {
  const days = new Map<string, Set<string>>();
  for (const l of logs) {
    if (l.itemType !== "supplement" || !l.date.startsWith(month)) continue;
    const set = days.get(l.itemIdentity) ?? new Set<string>();
    set.add(l.date);
    days.set(l.itemIdentity, set);
  }
  return new Map([...days].map(([id, set]) => [id, set.size]));
}

/** Supplements kept on paper: `active` while the Paper log method is on,
 * and the `YYYY-MM` months that hold a monthly total. */
export interface SupplementPaper {
  active: boolean;
  months: Set<string>;
}

/** True for a day supplements were tracked on paper, so no daily entry
 * means nothing: a month with a monthly total, or, while Paper log is on,
 * any day after the last daily supplement entry. Daily analytics leave these
 * days out instead of reading them as missed. */
export function paperDayTest(paper: SupplementPaper | undefined, events: { itemType: string; date: string; completed?: boolean }[]): (date: string) => boolean {
  if (!paper || (!paper.active && paper.months.size === 0)) return () => false;
  let lastDaily = "";
  if (paper.active) for (const e of events) if (e.itemType === "supplement" && e.completed !== false && e.date > lastDaily) lastDaily = e.date;
  return (date) => paper.months.has(date.slice(0, 7)) || (paper.active && date > lastDaily);
}
