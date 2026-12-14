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

/** The days of `month` that are over by `today`: all of a past month, the
 * days before today in the current one, none in a future one. Today isn't
 * counted until it ends, so it never reads as a miss. */
export function daysSoFar(month: string, today: string): number {
  const current = today.slice(0, 7);
  if (month < current) return daysInMonth(month);
  if (month > current) return 0;
  return Number(today.slice(8, 10)) - 1;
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

/** Months in one period of a task done less than monthly. */
const RARE_PERIOD_MONTHS: Partial<Record<HomeTask["repeat"], number>> = { quarterly: 3, "twice-yearly": 6 };

/** The calendar period (quarter or half-year) a month falls in, for a task
 * done less than monthly. */
function rarePeriodOf(month: string, length: number): string {
  const [y, m] = month.split("-").map(Number);
  return `${y}-${Math.floor((m - 1) / length)}`;
}

/** How many times a task could have been done in `month` before `today`. A
 * task done monthly or less often counts its whole period's times in any
 * month that has started. */
export function possibleInMonth(task: Pick<HomeTask, "repeat" | "perPeriod">, month: string, today: string): number {
  if (month > today.slice(0, 7)) return 0;
  const days = daysSoFar(month, today);
  switch (task.repeat) {
    case "daily":
      return days * task.perPeriod;
    case "weekdays":
      return weekdaysSoFar(month, days) * task.perPeriod;
    case "weekly":
      return days === 0 ? 0 : Math.max(1, Math.round(days / 7)) * task.perPeriod;
    default:
      return task.perPeriod;
  }
}

/** An inclusive span of months, `YYYY-MM`. */
export interface MonthRange {
  start: string;
  end: string;
}

/** Every month in the range, oldest first. */
export function monthsIn(range: MonthRange): string[] {
  const out: string[] = [];
  for (let m = range.start; m <= range.end; m = addMonths(m, 1)) out.push(m);
  return out;
}

/** The same number of months straight before the range. */
export function previousRange(range: MonthRange): MonthRange {
  const n = monthsIn(range).length;
  return { start: addMonths(range.start, -n), end: addMonths(range.start, -1) };
}

/** The months a chart walks through: the range itself, or for a single
 * month the six up to it, so there's something to compare against. */
export function historyRange(range: MonthRange): MonthRange {
  return range.start === range.end ? { start: addMonths(range.end, -5), end: range.end } : range;
}

const inRange = (month: string, range: MonthRange) => month >= range.start && month <= range.end;

/** What a task could have been done across the given months. A task done
 * less than monthly counts each quarter or half-year they touch once. */
export function possibleInMonths(task: Pick<HomeTask, "repeat" | "perPeriod">, months: string[], today: string): number {
  const length = RARE_PERIOD_MONTHS[task.repeat];
  if (length) {
    const periods = new Set(months.filter((m) => m <= today.slice(0, 7)).map((m) => rarePeriodOf(m, length)));
    return periods.size * task.perPeriod;
  }
  return months.reduce((sum, m) => sum + possibleInMonth(task, m, today), 0);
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
  /** The months it was counted in, which are the only ones its possible
   * covers: a month nobody counted is not a miss. */
  months: string[];
}

function countsFor(counts: HomeCount[], range: MonthRange) {
  const byTask = new Map<string, HomeCount[]>();
  for (const c of counts) {
    if (!inRange(c.month, range)) continue;
    byTask.set(c.taskId, [...(byTask.get(c.taskId) ?? []), c]);
  }
  return byTask;
}

/** Each shared task counted in the range, with what each of you did. A task
 * nobody counted is left out — that's "not counted", not zero. */
export function sharedSplitByTask(tasks: HomeTask[], counts: HomeCount[], range: MonthRange, meId: string): TaskSplit[] {
  const byTask = countsFor(counts, range);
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
    const months = [...new Set(rows.map((r) => r.month))].sort();
    out.push({ task, mine: mine + both, theirs: theirs + both, both, months });
  }
  return out;
}

export function totalSplit(splits: PersonSplit[]): PersonSplit {
  return splits.reduce((acc, s) => ({ mine: acc.mine + s.mine, theirs: acc.theirs + s.theirs }), { mine: 0, theirs: 0 });
}

/** The shared counts summed per category, in first-seen order. */
export function splitByCategory(splits: TaskSplit[]): { category: string; mine: number; theirs: number }[] {
  const map = new Map<string, PersonSplit>();
  for (const s of splits) {
    const key = s.task.category || "Other";
    const acc = map.get(key) ?? { mine: 0, theirs: 0 };
    map.set(key, { mine: acc.mine + s.mine, theirs: acc.theirs + s.theirs });
  }
  return [...map].map(([category, v]) => ({ category, ...v }));
}

export interface SharedTotals extends PersonSplit {
  both: number;
  /** Times the tasks got done at all: a together entry counts once. */
  done: number;
  /** Done against what was possible, over the tasks that have a possible. */
  rate: RateTotal | null;
}

/** The splits added up, with the done-of-possible rate across them. */
export function sharedTotals(splits: TaskSplit[], today: string): SharedTotals {
  let mine = 0;
  let theirs = 0;
  let both = 0;
  let rateDone = 0;
  let possible = 0;
  for (const s of splits) {
    mine += s.mine;
    theirs += s.theirs;
    both += s.both;
    const p = possibleInMonths(s.task, s.months, today);
    if (!p) continue;
    rateDone += Math.min(p, s.mine + s.theirs - s.both);
    possible += p;
  }
  return { mine, theirs, both, done: mine + theirs - both, rate: possible > 0 ? { done: rateDone, possible, rate: rateDone / possible } : null };
}

/** Every month in the range with any shared count, oldest first. */
export function sharedHistory(tasks: HomeTask[], counts: HomeCount[], range: MonthRange, meId: string, today: string): ({ month: string } & SharedTotals)[] {
  const shared = new Set(tasks.filter((t) => t.shared).map((t) => t.id));
  const months = [...new Set(counts.filter((c) => shared.has(c.taskId) && inRange(c.month, range)).map((c) => c.month))].sort();
  return months.map((m) => ({ month: m, ...sharedTotals(sharedSplitByTask(tasks, counts, { start: m, end: m }, meId), today) }));
}

/** Your personal tasks counted in the range, most done first, with how many
 * times each could have been done in the months you counted it. */
export function personalCounts(tasks: HomeTask[], counts: HomeCount[], range: MonthRange, today: string, meId: string) {
  const byTask = countsFor(counts, range);
  const out: { task: HomeTask; count: number; possible: number }[] = [];
  for (const task of tasks) {
    if (task.shared) continue;
    const rows = byTask.get(task.id)?.filter((c) => c.personId === meId);
    if (!rows?.length) continue;
    const count = rows.reduce((sum, r) => sum + r.count, 0);
    out.push({ task, count, possible: possibleInMonths(task, [...new Set(rows.map((r) => r.month))], today) });
  }
  return out.sort((a, b) => b.count - a.count || a.task.sortOrder - b.task.sortOrder);
}

export interface PersonalRow {
  task: HomeTask;
  count: number;
  /** Times it could have been done so far. */
  possible: number;
  /** count ÷ possible, capped at 1; null when nothing was possible yet. */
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

/** Your personal tasks for the range as rates against what was possible,
 * the overall rate, and the rate per routine (category) in task order.
 * Only months a task was counted take part: not counted is not a miss. */
export function personalStats(tasks: HomeTask[], counts: HomeCount[], range: MonthRange, today: string, meId: string) {
  const rows: PersonalRow[] = personalCounts(tasks, counts, range, today, meId).map((r) => ({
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

/** Each month in the range with any personal count, oldest first: the
 * overall rate, the rate per routine, and each task's row. */
export function personalHistory(tasks: HomeTask[], counts: HomeCount[], range: MonthRange, today: string, meId: string) {
  const personal = new Set(tasks.filter((t) => !t.shared).map((t) => t.id));
  const months = [...new Set(counts.filter((c) => personal.has(c.taskId) && c.personId === meId && inRange(c.month, range)).map((c) => c.month))].sort();
  return months.flatMap((m) => {
    const stats = personalStats(tasks, counts, { start: m, end: m }, today, meId);
    return stats.overall ? [{ month: m, ...stats.overall, stats }] : [];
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
