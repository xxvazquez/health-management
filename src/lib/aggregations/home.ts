import { BOTH, type HomeCount, type HomeEntry, type HomeTask } from "@/lib/supabase/homeTasks";

/** `YYYY-MM` shifted by whole months. */
export function addMonths(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function daysInMonth(ym: string): number {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

/** The days of `month` that have happened by `today`: all of a past month,
 * today's date in the current one, none in a future one. */
export function daysSoFar(month: string, today: string): number {
  const current = today.slice(0, 7);
  if (month < current) return daysInMonth(month);
  if (month > current) return 0;
  return Number(today.slice(8, 10));
}

function weekdaysSoFar(month: string, days: number): number {
  const [y, m] = month.split("-").map(Number);
  let n = 0;
  for (let d = 1; d <= days; d++) {
    const dow = new Date(y, m - 1, d).getDay();
    if (dow !== 0 && dow !== 6) n++;
  }
  return n;
}

/** How many times a task could have been done in `month` up to `today`, or
 * null for tasks done less than monthly, where a month says nothing. */
export function possibleInMonth(task: Pick<HomeTask, "repeat" | "perPeriod">, month: string, today: string): number | null {
  const days = daysSoFar(month, today);
  switch (task.repeat) {
    case "daily":
      return days * task.perPeriod;
    case "weekdays":
      return weekdaysSoFar(month, days) * task.perPeriod;
    case "weekly":
      return Math.max(1, Math.round(days / 7)) * task.perPeriod;
    case "monthly":
      return task.perPeriod;
    default:
      return null;
  }
}

export interface PersonSplit {
  mine: number;
  theirs: number;
}

export interface TaskSplit extends PersonSplit {
  task: HomeTask;
  /** Times you did it together; already counted in both `mine` and
   * `theirs`, so the times it was done at all is mine + theirs − both. */
  both: number;
}

function countsFor(counts: HomeCount[], month: string) {
  const byTask = new Map<string, HomeCount[]>();
  for (const c of counts) {
    if (c.month !== month) continue;
    byTask.set(c.taskId, [...(byTask.get(c.taskId) ?? []), c]);
  }
  return byTask;
}

/** Each shared task counted in `month`, with what each of you did. A task
 * nobody counted is left out — that's "not counted", not zero. */
export function sharedSplitByTask(tasks: HomeTask[], counts: HomeCount[], month: string, meId: string): TaskSplit[] {
  const byTask = countsFor(counts, month);
  const out: TaskSplit[] = [];
  for (const task of tasks) {
    if (!task.shared) continue;
    const rows = byTask.get(task.id);
    if (!rows) continue;
    let mine = 0;
    let theirs = 0;
    let both = 0;
    for (const r of rows) {
      if (r.personId === BOTH) both += r.count;
      else if (r.personId === meId) mine += r.count;
      else theirs += r.count;
    }
    out.push({ task, mine: mine + both, theirs: theirs + both, both });
  }
  return out;
}

export function totalSplit(splits: PersonSplit[]): PersonSplit {
  return splits.reduce((acc, s) => ({ mine: acc.mine + s.mine, theirs: acc.theirs + s.theirs }), { mine: 0, theirs: 0 });
}

/** The month's shared counts summed per category, in first-seen order. */
export function splitByCategory(splits: TaskSplit[]): { category: string; mine: number; theirs: number }[] {
  const map = new Map<string, PersonSplit>();
  for (const s of splits) {
    const key = s.task.category || "Other";
    const acc = map.get(key) ?? { mine: 0, theirs: 0 };
    map.set(key, { mine: acc.mine + s.mine, theirs: acc.theirs + s.theirs });
  }
  return [...map].map(([category, v]) => ({ category, ...v }));
}

/** Every month with any shared count, oldest first, up to `month`. */
export function sharedHistory(tasks: HomeTask[], counts: HomeCount[], month: string, meId: string): ({ month: string } & PersonSplit)[] {
  const shared = new Set(tasks.filter((t) => t.shared).map((t) => t.id));
  const map = new Map<string, PersonSplit>();
  for (const c of counts) {
    if (!shared.has(c.taskId) || c.month > month) continue;
    const acc = map.get(c.month) ?? { mine: 0, theirs: 0 };
    if (c.personId === BOTH) {
      acc.mine += c.count;
      acc.theirs += c.count;
    } else if (c.personId === meId) acc.mine += c.count;
    else acc.theirs += c.count;
    map.set(c.month, acc);
  }
  return [...map].sort(([a], [b]) => a.localeCompare(b)).map(([m, v]) => ({ month: m, ...v }));
}

/** Your personal tasks counted in `month`, most done first, with how many
 * times each could have been done so far. */
export function personalCounts(tasks: HomeTask[], counts: HomeCount[], month: string, today: string, meId: string) {
  const byTask = countsFor(counts, month);
  const out: { task: HomeTask; count: number; possible: number | null }[] = [];
  for (const task of tasks) {
    if (task.shared) continue;
    const row = byTask.get(task.id)?.find((c) => c.personId === meId);
    if (!row) continue;
    out.push({ task, count: row.count, possible: possibleInMonth(task, month, today) });
  }
  return out.sort((a, b) => b.count - a.count || a.task.sortOrder - b.task.sortOrder);
}

export interface PersonalRow {
  task: HomeTask;
  count: number;
  /** Times it could have been done so far; null for tasks rarer than monthly. */
  possible: number | null;
  /** count ÷ possible, capped at 1; null without a possible. */
  rate: number | null;
}

export interface RateTotal {
  done: number;
  possible: number;
  rate: number;
}

function rateTotal(rows: PersonalRow[]): RateTotal | null {
  let done = 0;
  let possible = 0;
  for (const r of rows) {
    if (!r.possible) continue;
    done += Math.min(r.count, r.possible);
    possible += r.possible;
  }
  return possible > 0 ? { done, possible, rate: done / possible } : null;
}

/** Your personal tasks for `month` as rates against what was possible so
 * far, the overall rate, and the rate per routine (category) in task order.
 * Only tasks counted that month take part: not counted is not a miss. */
export function personalStats(tasks: HomeTask[], counts: HomeCount[], month: string, today: string, meId: string) {
  const rows: PersonalRow[] = personalCounts(tasks, counts, month, today, meId).map((r) => ({
    ...r,
    rate: r.possible ? Math.min(1, r.count / r.possible) : null,
  }));
  const routines = new Map<string, PersonalRow[]>();
  for (const r of [...rows].sort((a, b) => a.task.sortOrder - b.task.sortOrder)) {
    const key = r.task.category || "Other";
    routines.set(key, [...(routines.get(key) ?? []), r]);
  }
  const byRoutine = [...routines].map(([category, list]) => ({
    category,
    rows: [...list].sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || a.task.sortOrder - b.task.sortOrder),
    total: rateTotal(list),
  }));
  return { rows, overall: rateTotal(rows), byRoutine };
}

/** The overall personal rate for each month up to `month` that has any
 * personal count, oldest first. */
export function personalHistory(tasks: HomeTask[], counts: HomeCount[], month: string, today: string, meId: string): ({ month: string } & RateTotal)[] {
  const personal = new Set(tasks.filter((t) => !t.shared).map((t) => t.id));
  const months = [...new Set(counts.filter((c) => personal.has(c.taskId) && c.personId === meId && c.month <= month).map((c) => c.month))].sort();
  return months.flatMap((m) => {
    const total = personalStats(tasks, counts, m, today, meId).overall;
    return total ? [{ month: m, ...total }] : [];
  });
}

/** "65%" for a share of a total; empty when there's nothing to share. */
export function sharePct(part: number, total: number): string {
  return total > 0 ? `${Math.round((part / total) * 100)}%` : "";
}

/** A count as typed: whole numbers plain, halves with one decimal. */
export function formatCount(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** "December 2026", or "December" with `short` in the current year. */
export function monthLabel(ym: string, today?: string): string {
  const [y, m] = ym.split("-").map(Number);
  const sameYear = today !== undefined && today.startsWith(`${y}-`);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, sameYear ? { month: "long" } : { month: "long", year: "numeric" });
}

const REPEAT_LABEL: Record<HomeTask["repeat"], [once: string, many: (n: number) => string]> = {
  daily: ["Every day", (n) => (n === 2 ? "Twice a day" : `${n}× a day`)],
  weekdays: ["Weekdays", (n) => (n === 2 ? "Twice each weekday" : `${n}× each weekday`)],
  weekly: ["Every week", (n) => (n === 2 ? "Twice a week" : `${n}× a week`)],
  monthly: ["Every month", (n) => (n === 2 ? "Twice a month" : `${n}× a month`)],
  quarterly: ["Every three months", (n) => `${n}× a quarter`],
  "twice-yearly": ["Twice a year", (n) => `${n * 2}× a year`],
};

export function repeatLabel(task: Pick<HomeTask, "repeat" | "perPeriod">): string {
  const [once, many] = REPEAT_LABEL[task.repeat];
  return task.perPeriod > 1 ? many(task.perPeriod) : once;
}

/** Each person's monthly count per task: the sum of their entries. A month
 * with no entries has no count at all, so it reads as not counted. */
export function countsFromEntries(entries: HomeEntry[]): HomeCount[] {
  const byKey = new Map<string, HomeCount>();
  for (const e of entries) {
    const key = `${e.taskId}|${e.personId}|${e.month}`;
    const hit = byKey.get(key);
    if (hit) hit.count += e.amount;
    else byKey.set(key, { taskId: e.taskId, personId: e.personId, month: e.month, count: e.amount });
  }
  return [...byKey.values()];
}
