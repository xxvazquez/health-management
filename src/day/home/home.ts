import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { after, dueAfter, endOf, isDaily, lastOf, REMIND_AT, writeDone as written, type Covers, type Repeat } from "../../../supabase/functions/_shared/homeDue";
import { prefsOf, savePrefs } from "../parts/preferences";
import { sameWord, tidy } from "../parts/words";
import { addDays, namedDay, shortDay } from "../time";
import { isOn, WEEKDAYS, weekday, weekStart, yearBlock } from "./sheets";

export { after, canRemind, isDaily, nextEmail, REMIND_AT, type Covers, type Repeat } from "../../../supabase/functions/_shared/homeDue";

/** How often a task comes, as stored, and in words. */
export const REPEATS = { daily: "Every day", weekdays: "Working days", weekly: "Every week", monthly: "Every month", quarterly: "Every 3 months", "twice-yearly": "Twice a year" } as const satisfies Record<Repeat, string>;

/** Those that can also come once in so many. The longest that still shows on its sheet. */
export const UNITS: Partial<Record<Repeat, { name: string; most: number }>> = { daily: { name: "days", most: 30 }, weekly: { name: "weeks", most: 12 }, monthly: { name: "months", most: 12 } };
/** With more circles a task would be higher than a sheet. */
export const MOST_TIMES = 15;

/** The headings on the card, in Edit and when filling in from paper. */
export const GROUPS: { name: string; repeats: Repeat[] }[] = [
  { name: "Daily", repeats: ["daily", "weekdays"] },
  { name: "Weekly", repeats: ["weekly"] },
  { name: "Monthly", repeats: ["monthly"] },
  { name: "A few times a year", repeats: ["quarterly", "twice-yearly"] },
];

export interface HomeTask {
  id: string;
  name: string;
  /** Such as a room. Its printed page has this name. */
  category: string;
  shared: boolean;
  repeat: Repeat;
  /** Comes once in so many days, weeks or months. None is every one. */
  every?: number;
  /** A day in the first one it comes in, when that isn't every one. */
  starts?: string;
  /** How many times each period: 2 is twice a day. */
  perPeriod: number;
  sortOrder: number;
  archived: boolean;
  /** The small line under it on paper. */
  note?: string;
  /** Whether the note is only for the app, and left off the paper. */
  noteInApp?: boolean;
  /** The weekdays it is on, 0 is Monday. None means all. */
  days?: number[];
  /** The heading over it on that page. */
  section?: string;
  icon?: string | null;
  /** The first day an email may remind of it. None is no reminder. */
  remindFrom?: string;
  /** The hour it comes at, "09:00". */
  remindAt?: string;
}

/** Who did something: the person here, the other one, or both together. */
export type Who = "me" | "partner" | "both";
export const WHO: Who[] = ["me", "partner", "both"];

export interface Done {
  id: string;
  taskId: string;
  who: Who;
  /** The first day of what it covers. */
  date: string;
  covers: Covers;
  amount: number;
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Every shared task in its order, the archived ones included. */
export function tasksFrom(rows: Row[]): HomeTask[] {
  return rows
    .filter((row) => row.is_shared === true && !row.print_only && text(row.repeat) in REPEATS)
    .map((row) => ({
      id: String(row.id),
      name: String(row.name),
      category: text(row.page) || text(row.category),
      shared: true,
      repeat: row.repeat as Repeat,
      every: Number(row.every) || 1,
      starts: text(row.starts_on),
      perPeriod: Number(row.per_period) || 1,
      sortOrder: Number(row.sort_order) || 0,
      archived: row.is_archived === true,
      note: text(row.note),
      noteInApp: row.print_note === false,
      days: Array.isArray(row.days) ? (row.days as number[]) : [],
      section: text(row.section),
      icon: text(row.icon) || null,
      remindFrom: text(row.remind_from),
      remindAt: text(row.remind_at).slice(0, 5) || REMIND_AT,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder || (a.id < b.id ? -1 : 1));
}

/** The two who share the home, by their accounts. Without a partner there is only one. */
export interface Us {
  me: string;
  partner?: string;
}
export function usFrom(links: Row[], me: string): Us {
  const link = links.find((one) => one.user_a_id === me || one.user_b_id === me);
  return { me, partner: link && String(link.user_a_id === me ? link.user_b_id : link.user_a_id) };
}

/** What was done, without the month totals of earlier: those have no day. */
export function doneFrom(rows: Row[], { me }: Us): Done[] {
  return rows
    .filter((row) => text(row.date) && text(row.covers))
    .map((row) => ({ id: String(row.id), taskId: String(row.task_id), who: row.person_id === null ? "both" : row.person_id === me ? "me" : "partner", date: text(row.date), covers: row.covers as Covers, amount: Number(row.amount) || 0 }));
}

export const groupOf = (task: HomeTask) => GROUPS.find((group) => group.repeats.includes(task.repeat))!;
export const inGroups = (tasks: HomeTask[]) => GROUPS.map((group) => ({ ...group, tasks: tasks.filter((task) => group.repeats.includes(task.repeat)) })).filter((group) => group.tasks.length > 0);

const COVERS: Record<Repeat, Covers> = { daily: "day", weekdays: "day", weekly: "week", monthly: "month", quarterly: "quarter", "twice-yearly": "quarter" };
/** What one circle on the sheet of this task stands for. */
export const coversOf = (task: HomeTask) => COVERS[task.repeat];
/** Several times on one day only makes sense for a task of every day. */
export const mostADay = (task: HomeTask) => (isDaily(task) ? task.perPeriod : 1);

/** Whether the task is planned on that day. */
export function plannedOn(task: HomeTask, day: string): boolean {
  if (!isOn(task, day)) return false;
  if (task.days?.length && !task.days.includes(weekday(day))) return false;
  return task.repeat !== "weekdays" || weekday(day) < 5;
}

/** The first day of the time around `day` that a circle of this kind stands for. */
export function startOf(covers: Covers, day: string, started: string): string {
  if (covers === "day") return day;
  if (covers === "week") return weekStart(day);
  if (covers === "month") return `${day.slice(0, 7)}-01`;
  let start = yearBlock(day, started);
  for (let next = after("quarter", start); next <= day; next = after("quarter", start)) start = next;
  return start;
}
/** Those of a task in the time from `start`, however they were recorded. */
export const within = (done: Done[], task: HomeTask, covers: Covers, start: string) => {
  const end = after(covers, start);
  return done.filter((one) => one.taskId === task.id && one.date >= start && one.date < end);
};

/** What was filled in from a weekly or longer sheet for the time around this day. */
export const onSheet = (done: Done[], task: HomeTask, day: string) => done.find((one) => one.taskId === task.id && one.covers !== "day" && one.date <= day && endOf(one) >= day);

/** The day one was done, for a small box: "Tu 22 Dec". */
export const writeDone = (one: Done, day: string) => written(one, day, shortDay);
/** The last time a task was done, up to that day. */
export const lastDone = (done: Done[], task: HomeTask, day: string) => lastOf(done.filter((one) => one.taskId === task.id), day);

/** One of every day is due on the next day it is planned on. */
function dueOf(task: HomeTask, last: string): string {
  if (!isDaily(task) || (task.repeat === "daily" && (task.every ?? 1) > 1)) return dueAfter(task, last);
  const next = Array.from({ length: 7 }, (_, i) => addDays(last, i + 1));
  return next.find((day) => plannedOn(task, day)) ?? next[6];
}
/** Whether a task has waited longer than planned. One from a sheet counts from the end of its time. */
export const isLate = (task: HomeTask, last: Done, day: string) => day > dueOf(task, endOf(last));

/** The days the first email of a task never recorded can come: tomorrow, or a week later each time, for as long as it takes to come again. */
export function firstEmails(task: HomeTask, today: string): string[] {
  const days = [addDays(today, 1)];
  for (let next = addDays(days[0], 7); next <= dueAfter(task, days[0]); next = addDays(next, 7)) days.push(next);
  return days;
}

/** Who did these, all taken together. Null when nobody did. */
export const whoOf = (by: Who[]): Who | null => (by.length ? (by.every((one) => one === by[0]) ? by[0] : "both") : null);
export const whoDid = (done: Done[]) => whoOf(done.map((one) => one.who));
export const times = (done: Done[]) => done.reduce((sum, one) => sum + one.amount, 0);

function personOf(who: Who, { me, partner }: Us): string | null {
  if (who === "me") return me;
  if (!partner) throw new Error("There is no partner");
  return who === "both" ? null : partner;
}
export const addDone = (taskId: string, who: Who, date: string, covers: Covers, amount: number, us: Us): Change => ({
  table: "home_task_entries",
  row: { id: crypto.randomUUID(), task_id: taskId, person_id: personOf(who, us), month: `${date.slice(0, 7)}-01`, date, covers, amount, added_by: us.me, created_at: new Date().toISOString() },
});
export const removeDone = (one: Done): Change => ({ table: "home_task_entries", remove: { id: one.id } });

/** Who did something, with one for each time, after `who` is given so many of them. There is only room for `most`.
 * One person never changes what another did. Both together take the place of one. */
export function give(by: Who[], who: Who, most: number, amount: number): Who[] {
  const others = by.filter((one) => one !== who);
  if (who !== "both") return [...others, ...Array<Who>(Math.max(0, Math.min(amount, most - others.length))).fill(who)];
  if (whoOf(by) === "both" && others.length) return by;
  return Array<Who>(others.length || amount).fill(who);
}
/** How many the next tap gives them: one more while there is room, and then none. */
export function nextOf(by: Who[], who: Who, most: number): number {
  const others = by.filter((one) => one !== who).length;
  const own = by.length - others;
  return own < (who === "both" ? most : most - others) ? own + 1 : 0;
}

/** A tap on a task: done once more by that person, until it is done as often as it is planned, by everyone together.
 * The next tap takes away what that person did. One already filled in from paper for that time isn't added again. */
export function tap(done: Done[], task: HomeTask, day: string, who: Who, us: Us): Change[] {
  if (onSheet(done, task, day)) return [];
  const all = done.filter((one) => one.taskId === task.id && one.covers === "day" && one.date === day);
  const by = all.flatMap((one) => Array<Who>(one.amount).fill(one.who));
  const next = give(by, who, mostADay(task), nextOf(by, who, mostADay(task)));
  if (next.length > by.length) return [addDone(task.id, who, day, "day", 1, us)];
  if (next.length < by.length) return all.filter((one) => one.who === who).map(removeDone);
  return whoOf(next) === whoOf(by) ? [] : together(all, us);
}
/** The same records, for the same days, as done by both. */
export const together = (done: Done[], us: Us): Change[] => done.flatMap((one) => [removeDone(one), addDone(one.taskId, "both", one.date, one.covers, one.amount, us)]);

/** How many times each did something on each day. Together counts for both. */
export function countsByDay(done: Done[], tasks: HomeTask[]): Map<string, { me: number; partner: number }> {
  const known = new Set(tasks.map((task) => task.id));
  const days = new Map<string, { me: number; partner: number }>();
  for (const one of done) {
    if (one.covers !== "day" || !known.has(one.taskId)) continue;
    const now = days.get(one.date) ?? { me: 0, partner: 0 };
    if (one.who !== "partner") now.me += one.amount;
    if (one.who !== "me") now.partner += one.amount;
    days.set(one.date, now);
  }
  return days;
}

/** What can be changed about a task. */
export type TaskWords = Pick<HomeTask, "name" | "category" | "repeat" | "every" | "starts" | "perPeriod" | "note" | "noteInApp" | "days" | "section" | "icon" | "remindFrom" | "remindAt">;
const columns = ({ name, category, repeat, every = 1, starts, perPeriod, note = "", noteInApp = false, days = [], section = "", icon = null, remindFrom = "", remindAt = REMIND_AT }: TaskWords): Row => ({
  name: tidy(name),
  category: tidy(category),
  // A page of its own would win over the category.
  page: "",
  repeat,
  every,
  starts_on: every > 1 ? starts : null,
  per_period: perPeriod,
  note: tidy(note),
  print_note: !noteInApp,
  days: days.length < 7 ? days : [],
  section: tidy(section),
  icon,
  remind_from: remindFrom || null,
  remind_at: remindAt,
});
export const changeTask = (id: string, words: TaskWords): Change => ({ table: "home_tasks", edit: { id, ...columns(words) } });
export const addTask = (tasks: HomeTask[], words: TaskWords): Change => ({
  table: "home_tasks",
  row: { id: crypto.randomUUID(), ...columns(words), is_shared: true, is_archived: false, print_only: false, sort_order: Math.max(-1, ...tasks.map((task) => task.sortOrder)) + 1 },
});

/** The new order of one group. The tasks take the places that group had, so the others stay where they are. */
export function orderTasks(tasks: HomeTask[], ids: string[]): Change[] {
  const moved = ids.map((id) => tasks.find((task) => task.id === id)).filter((task) => task !== undefined);
  let next = 0;
  return tasks
    .map((task) => (ids.includes(task.id) ? moved[next++] : task))
    .flatMap((task, place) => (task.sortOrder === place ? [] : [{ table: "home_tasks" as const, edit: { id: task.id, sort_order: place } }]));
}

/** Everything about a task, in words, to compare two versions of it. */
export function taskInWords(row: Row): string[] {
  const [task] = tasksFrom([row]);
  if (!task) return [];
  const often = (task.every ?? 1) > 1 ? `Every ${task.every} ${UNITS[task.repeat]?.name}, from ${task.starts && namedDay(task.starts)}` : REPEATS[task.repeat];
  return [
    `${often}${task.perPeriod > 1 ? `, ${task.perPeriod} times` : ""}`,
    `Category: ${task.category || "none"}`,
    `Days: ${task.days?.length ? task.days.map((day) => WEEKDAYS[day]).join(", ") : "all"}`,
    `Heading: ${task.section || "none"}`,
    `Note: ${task.note || "none"}${task.noteInApp ? ", not printed" : ""}`,
    `Icon: ${task.icon?.replace(/^lucide:/, "") ?? "none"}`,
    task.remindFrom ? `Email reminder at ${task.remindAt}, from ${namedDay(task.remindFrom)}` : "No email reminder",
    task.archived ? "Archived" : "In use",
  ];
}
export const settingsInWords = (row: Row | null): string[] => {
  const { tracking, started, country, holidaysOff } = homeSettings(row ? [row] : []);
  return [tracking === "paper" ? "Tracked on paper" : "Tracked in the app", `Sheets from ${started ? namedDay(started) : "the first one printed"}`, `Bank holidays: ${country || "none"}`, `Crossed out for ${holidaysOff?.join(", ") || "none"}`];
};

/** Where a task of this name already is, or null. The same name may stand once for each frequency. */
export function nameTaken(tasks: HomeTask[], name: string, repeat: Repeat, id?: string): string | null {
  const there = tasks.find((task) => task.id !== id && task.repeat === repeat && sameWord(task.name, name));
  return there ? (there.archived ? "Archived" : groupOf(there).name) : null;
}

/** What belongs to the home and not to one person. */
interface HomeSettings {
  /** Where the tasks are tracked: on paper or in the app, never both at once. */
  tracking?: "paper" | "phone";
  /** The first day the sheets were used. Weekly ones hold 15 weeks from there, yearly ones 12 months. */
  started?: string;
  /** For the bank holidays, such as PL. */
  country?: string;
  /** The categories whose daily sheets have the bank holidays crossed out. */
  holidaysOff?: string[];
}
/** If both ever made one, before seeing the other's, the older counts for both. One not sent yet is the newest. */
const homeRow = (rows: Row[]) => [...rows].sort((a, b) => (`${text(a.created_at) || "9"} ${String(a.owner_id)}` < `${text(b.created_at) || "9"} ${String(b.owner_id)}` ? -1 : 1))[0] as Row | undefined;
export const homeSettings = (rows: Row[]) => prefsOf(homeRow(rows)) as HomeSettings;
export function setHome(rows: Row[], { me }: Us, changed: Partial<HomeSettings>): Change {
  const row = homeRow(rows);
  return { table: "home_settings", row: { owner_id: row?.owner_id ?? me, prefs: { ...prefsOf(row), ...changed } } };
}

/** Each person has the same animal and colour on both phones: the first pair is of whoever's settings the home has. */
export const looksOf = (rows: Row[], { partner }: Us): Record<Who, Who> => (partner && homeRow(rows)?.owner_id === partner ? { me: "partner", partner: "me", both: "both" } : { me: "me", partner: "partner", both: "both" });

/** Whether each task shows when it was last done. */
export const isDated = (preferences: Row | undefined) => prefsOf(preferences).homeDates === true;
export const dateThem = (preferences: Row | undefined, dated: boolean): Change => savePrefs(preferences, { homeDates: dated });
export const partnerName = (preferences: Row | undefined) => text(((prefsOf(preferences).homeNames ?? {}) as Row).partner) || "Partner";
