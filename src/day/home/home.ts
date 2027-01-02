import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { times, type Who } from "../../../supabase/functions/_shared/records";
import { after, canRemind, dueAfter, endOf, isDaily, lastOf, REMIND_AT, REPEATS, writeDone as written, writeOften, type Covers, type Repeat } from "../../../supabase/functions/_shared/homeDue";
import type { Fact } from "../parts/Facts";
import { groupsInOrder, inGroupOrder, prefsOf, saveGroupOrder, savePrefs } from "../parts/preferences";
import { inOneSpelling, sameWord, tidy } from "../parts/words";
import { addDays, addMonths, clearYear, clockOf, dayOf, namedDay, offsetAt, WEEKDAYS, weekday, weekStart } from "../time";
import { isOn, KINDS, MOST_EMPTY, type PageChoice, type SheetKind, type SheetPage } from "./sheets";

export { times, type Who } from "../../../supabase/functions/_shared/records";
export { after, canRemind, endOf, isDaily, nextEmail, REMIND_AT, REPEATS, UNITS, type Covers, type Repeat } from "../../../supabase/functions/_shared/homeDue";

/** The lists of tasks: what two people share at home, and what one person does and takes. */
export type ListName = "home" | "routines" | "supplements";
/** Those of one person, as Diary shows them. */
export type OwnList = Exclude<ListName, "home">;
/** All of them, in the order of the screen. */
export const LIST_NAMES: readonly ListName[] = ["supplements", "routines", "home"];
/** The headings of the supplements. Each supplement has one, and the last is for any time of the day. */
export const PARTS_OF_DAY = ["Morning", "Afternoon", "Night", "Daily"] as const;
export const ANY_TIME = PARTS_OF_DAY[3];

/** With more circles a task would be higher than a sheet. */
export const MOST_TIMES = 15;

/** The headings on the card, in Edit and when filling in from paper, how often a task comes that is moved there, and whether each starts open. A task belongs to the first that it fits. */
const GROUPS: { name: string; repeat?: Repeat; open?: true; fits: (task: HomeTask) => boolean }[] = [
  { name: "Daily", repeat: "daily", open: true, fits: (task) => task.repeat === "daily" && (task.every ?? 1) < 2 && [0, 7].includes(task.days?.length ?? 0) },
  { name: "Weekdays", repeat: "weekdays", open: true, fits: ({ repeat, days }) => repeat === "weekdays" && !days?.length },
  { name: "Some days", open: true, fits: isDaily },
  { name: "Weekly", repeat: "weekly", fits: ({ repeat }) => repeat === "weekly" },
  { name: "Monthly", repeat: "monthly", fits: ({ repeat }) => repeat === "monthly" },
  { name: REPEATS.quarterly, repeat: "quarterly", fits: ({ repeat }) => repeat === "quarterly" },
  { name: REPEATS["twice-yearly"], repeat: "twice-yearly", fits: () => true },
];

export interface HomeTask {
  id: string;
  name: string;
  /** Its group, such as a room or a part of the day: the same on the card, in Edit and on paper. */
  category: string;
  shared: boolean;
  /** Whether it is something to take. Its group is then a part of the day. */
  supplement?: boolean;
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
  icon?: string | null;
  /** The first day an email may remind of it. None is no reminder. */
  remindFrom?: string;
  /** The hour it comes at, "09:00". */
  remindAt?: string;
  /** Stands on the printed sheets and is never recorded here. */
  paperOnly?: boolean;
  /** Is recorded in the app, and left off the sheets, also while its list is tracked on paper. */
  appOnly?: boolean;
}

export const WHO: Who[] = ["me", "partner", "both"];

export interface Done {
  id: string;
  taskId: string;
  who: Who;
  /** The first day of what it covers. */
  date: string;
  covers: Covers;
  amount: number;
  /** The moment it was marked, which can be on a later day. */
  at?: string;
  /** How many minutes the clock was ahead of world time where it was marked. None when that isn't known. */
  offset?: number;
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Which list a task is in. */
export const listOf = (row: Row): ListName => (row.is_shared === true ? "home" : row.is_supplement === true ? "supplements" : "routines");

/** Every task of one list in its order, the archived ones included. */
export function tasksFrom(rows: Row[], list: ListName = "home"): HomeTask[] {
  const shared = list === "home";
  const supplement = list === "supplements";
  const tasks = rows
    .filter((row) => listOf(row) === list && !(shared && row.print_only) && text(row.repeat) in REPEATS)
    .map((row) => ({
      id: String(row.id),
      name: String(row.name),
      category: (!shared && text(row.section)) || text(row.page) || text(row.category),
      shared,
      supplement,
      repeat: row.repeat as Repeat,
      every: Number(row.every) || 1,
      starts: text(row.starts_on),
      perPeriod: Number(row.per_period) || 1,
      sortOrder: Number(row.sort_order) || 0,
      archived: row.is_archived === true,
      note: text(row.note),
      noteInApp: row.print_note === false,
      days: Array.isArray(row.days) ? (row.days as number[]) : [],
      icon: text(row.icon) || null,
      remindFrom: text(row.remind_from),
      remindAt: text(row.remind_at).slice(0, 5) || REMIND_AT,
      paperOnly: row.print_only === true,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder || (a.id < b.id ? -1 : 1));
  if (supplement) return tasks.map((task) => ({ ...task, category: PARTS_OF_DAY.find((part) => sameWord(part, task.category)) ?? ANY_TIME }));
  const category = inOneSpelling(tasks.map((task) => task.category));
  return tasks.map((task) => ({ ...task, category: category(task.category) }));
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
    .map((row) => ({ id: String(row.id), taskId: String(row.task_id), who: row.person_id === null ? "both" : row.person_id === me ? "me" : "partner", date: text(row.date), covers: row.covers as Covers, amount: Number(row.amount) || 0, at: text(row.created_at) || undefined, offset: typeof row.utc_offset === "number" ? row.utc_offset : undefined }));
}

/** The heading a task stands below. */
const groupOf = (task: HomeTask) => (task.supplement ? task.category : GROUPS.find((group) => group.fits(task))!.name);
/** The supplements below the parts of the day, as the day goes or in the order of the person. */
const byPartOfDay = (tasks: HomeTask[], preferences: Row | undefined) =>
  inGroupOrder(preferences, "supplements", PARTS_OF_DAY.map((name) => ({ name, open: true, tasks: tasks.filter((task) => task.category === name) })).filter((group) => group.tasks.length > 0), (group) => group.name);
/** The tasks below their headings, from A to Z or in the order of the person. */
export const inGroups = (tasks: HomeTask[], list: ListName, preferences: Row | undefined): { name: string; open?: boolean; tasks: HomeTask[] }[] =>
  list === "supplements" ? byPartOfDay(tasks, preferences) : groupsInOrder(preferences, list, GROUPS.map((group) => ({ ...group, tasks: tasks.filter((task) => groupOf(task) === group.name) })).filter((group) => group.tasks.length > 0), (group) => group.name);

/** What the order of the groups is kept by, beside that of how often a task comes. */
export const ownGroups = (list: ListName) => `${list} own`;
/** What tasks without a group stand under, after the others. */
const OTHER = "Other";
/** The groups of some tasks, in the same order everywhere. */
export function partsOf(tasks: HomeTask[], list: ListName, preferences: Row | undefined): { name: string; tasks: HomeTask[] }[] {
  if (list === "supplements") return byPartOfDay(tasks, preferences);
  const named = [...new Set(tasks.map((task) => task.category).filter(Boolean))].map((name) => ({ name, tasks: tasks.filter((task) => task.category === name) }));
  const alone = tasks.filter((task) => !task.category);
  return [...groupsInOrder(preferences, ownGroups(list), named, (group) => group.name), ...(alone.length ? [{ name: named.length ? OTHER : "", tasks: alone }] : [])];
}

/** Gives a group another name, in all its tasks. One that is there already takes them in. */
export function renameGroup(tasks: HomeTask[], list: ListName, preferences: Row | undefined, from: string, to: string): Change[] {
  const name = tidy(to);
  const names = partsOf(tasks.filter((task) => task.category), list, preferences).map((group) => group.name);
  const there = names.find((other) => other !== from && sameWord(other, name));
  const moved = names.filter((other) => !(there && other === from)).map((other) => (other === from ? name : other));
  const arranged = (prefsOf(preferences).orders as Row | undefined)?.[`${ownGroups(list)} groups`];
  return [
    ...tasks.filter((task) => task.category === from).map((task): Change => ({ table: "home_tasks", edit: { id: task.id, category: there ?? name, ...ALONE } })),
    ...(arranged ? [saveGroupOrder(preferences, ownGroups(list), moved.map((one) => ({ key: one, name: one })))] : []),
  ];
}

const COVERS: Record<Repeat, Covers> = { daily: "day", weekdays: "day", weekly: "week", monthly: "month", quarterly: "quarter", "twice-yearly": "quarter" };
/** What one circle on the sheet of this task stands for. */
export const coversOf = (task: HomeTask) => COVERS[task.repeat];
/** Whether the task is planned on that day. */
export function plannedOn(task: HomeTask, day: string): boolean {
  if (!isOn(task, day)) return false;
  if (task.days?.length && !task.days.includes(weekday(day))) return false;
  return task.repeat !== "weekdays" || weekday(day) < 5;
}

/** Whether one of the daily tasks isn't planned on that day, such as one of weekdays on a Sunday. */
export const isOff = (task: HomeTask, day: string) => isDaily(task) && !plannedOn(task, day);

/** The first day of the so many months around `day`, counted from the month the sheets were `started`, also before it, or else from January. */
function monthsAround(day: string, months: number, started = "2026-01-01"): string {
  const count = (iso: string) => 12 * Number(iso.slice(0, 4)) + Number(iso.slice(5, 7));
  const passed = (count(day) - count(started)) % months;
  return `${addMonths(day.slice(0, 7), -((passed + months) % months))}-01`;
}
/** The first day of the time around `day` that a circle of this kind stands for. */
export function startOf(covers: Covers, day: string, started?: string): string {
  if (covers === "day") return day;
  if (covers === "week") return weekStart(day);
  return monthsAround(day, covers === "month" ? 1 : 3, started);
}
/** Whether a task comes in the time from `start`: of twice a year every other season, as on the printed sheet. */
export const comesIn = (task: HomeTask, start: string, started?: string) => (task.repeat === "twice-yearly" ? monthsAround(start, 6, started) === start : isOn(task, start));
/** Those of a task in the time from `start`, however they were recorded. */
export const within = (done: Done[], task: HomeTask, covers: Covers, start: string) => {
  const end = after(covers, start);
  return done.filter((one) => one.taskId === task.id && one.date >= start && one.date < end);
};

/** The time around `day` in which a task is planned so many times: its day, week, month, season or half year, or several of them. */
function turnOf(task: HomeTask, day: string, started?: string): { start: string; end: string } {
  if (isDaily(task)) return { start: day, end: addDays(day, 1) };
  const covers = coversOf(task);
  const half = task.repeat === "twice-yearly";
  const long = half ? 2 : Math.max(1, task.every ?? 1);
  let start = startOf(covers, day, started);
  for (let i = 1; i < long && !comesIn(task, start, started); i++) start = startOf(covers, addDays(start, -1), started);
  let end = start;
  for (let i = 0; i < long; i++) end = after(covers, end);
  return { start, end };
}
/** How often a task was done in the time it is planned for, of how many times, and how many there is room for on `day`: once always, whatever the other days have. */
export function countOf(done: Done[], task: HomeTask, day: string, started?: string): { n: number; most: number; room: number } {
  const { start, end } = turnOf(task, day, started);
  const all = done.filter((one) => one.taskId === task.id && one.date >= start && one.date < end);
  const others = times(all.filter((one) => one.covers !== "day" || one.date !== day));
  return { n: times(all), most: task.perPeriod, room: Math.max(1, task.perPeriod - others) };
}

/** How many times something was done on a day, whatever its plan. */
export const timesOn = (done: Done[], taskId: string, day: string) => times(done.filter((one) => one.taskId === taskId && one.covers === "day" && one.date === day));

/** What was filled in from a weekly or longer sheet for the time around this day. */
export const onSheet = (done: Done[], task: HomeTask, day: string) => done.find((one) => one.taskId === task.id && one.covers !== "day" && one.date <= day && endOf(one) >= day);

/** What stands for the hour of something marked on a later day. It is only shown, never saved. */
const LATER = "23:59";
/** The hour the last of these was marked, on the clock where that was. */
export function markedAt(done: Done[]): string {
  const last = done.filter((one) => one.covers === "day" && one.at).sort((a, b) => Date.parse(b.at!) - Date.parse(a.at!))[0];
  return last ? (dayOf(new Date(last.at!), last.offset) === last.date ? clockOf(last.at, last.offset) : LATER) : "";
}

/** The day one was done, for a small box: "Tu 22 Dec", with its year once that isn't plain. */
export const writeDone = (one: Done, day: string) => written(one, clearYear(endOf(one), day) ? endOf(one) : day, namedDay);
/** The last time a task was done, up to that day. */
export const lastDone = (done: Done[], task: HomeTask, day: string) => lastOf(done.filter((one) => one.taskId === task.id), day);

/** One of every day is due on the next day it is planned on. */
function dueOf(task: HomeTask, last: string): string {
  if (!isDaily(task) || (task.repeat === "daily" && (task.every ?? 1) > 1)) return dueAfter(task, last);
  const next = Array.from({ length: 7 }, (_, i) => addDays(last, i + 1));
  return next.find((day) => plannedOn(task, day)) ?? next[6];
}
/** A routine has this many days before it is late, also one of every day. */
const ROUTINE_WAITS = 2;
/** Whether a task has waited longer than planned. One from a sheet counts from the end of its time. */
export function isLate(task: HomeTask, last: Done, day: string): boolean {
  const end = endOf(last);
  return day > dueOf(task, end) && (task.shared || day > addDays(end, ROUTINE_WAITS));
}

/** The days the first email of a task never recorded can come: tomorrow, or a week later each time, for as long as it takes to come again. */
export function firstEmails(task: HomeTask, today: string): string[] {
  const days = [addDays(today, 1)];
  for (let next = addDays(days[0], 7); next <= dueAfter(task, days[0]); next = addDays(next, 7)) days.push(next);
  return days;
}

/** Who did these, all taken together. Null when nobody did. */
export const whoOf = (by: Who[]): Who | null => (by.length ? (by.every((one) => one === by[0]) ? by[0] : "both") : null);
export const whoDid = (done: Done[]) => whoOf(done.map((one) => one.who));

function personOf(who: Who, { me, partner }: Us): string | null {
  if (who === "me") return me;
  if (!partner) throw new Error("There is no partner");
  return who === "both" ? null : partner;
}
/** Marked now, unless `earlier` says when it was. Where that was isn't known. */
export function addDone(taskId: string, who: Who, date: string, covers: Covers, amount: number, us: Us, earlier?: { id: string; at: unknown }): Change {
  const now = new Date().toISOString();
  const { id, at } = earlier ?? { id: crypto.randomUUID(), at: now };
  return {
    table: "home_task_entries",
    row: { id, task_id: taskId, person_id: personOf(who, us), month: `${date.slice(0, 7)}-01`, date, covers, amount, added_by: us.me, created_at: at, utc_offset: earlier ? null : offsetAt(now) },
  };
}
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

/** Whether there is no room for this person, because all of it is someone else's. */
export const isOthers = (by: Who[], who: Who, most: number) => who !== "both" && by.length >= most && !by.includes(who);

/** A tap on a task: done once more by that person, until it is done as often as it is planned, by everyone together.
 * The next tap takes away what that person did. One already filled in from paper for that time isn't added again. */
export function tap(done: Done[], task: HomeTask, day: string, who: Who, us: Us, started?: string): Change[] {
  if (onSheet(done, task, day)) return [];
  const all = done.filter((one) => one.taskId === task.id && one.covers === "day" && one.date === day);
  const by = all.flatMap((one) => Array<Who>(one.amount).fill(one.who));
  const { room } = countOf(done, task, day, started);
  // A dose above what is planned was added by itself, so it goes by itself, the latest first.
  if (task.supplement && by.length > room) return [removeDone(all.reduce((a, b) => (Date.parse(b.at ?? "") > Date.parse(a.at ?? "") ? b : a)))];
  const next = give(by, who, room, nextOf(by, who, room));
  if (next.length > by.length) return [addDone(task.id, who, day, "day", 1, us)];
  if (next.length < by.length) return all.filter((one) => one.who === who).map(removeDone);
  return whoOf(next) === whoOf(by) ? [] : together(all, us);
}
/** The same records, for the same days, as done by both. */
export const together = (done: Done[], us: Us): Change[] => done.flatMap((one) => [removeDone(one), addDone(one.taskId, "both", one.date, one.covers, one.amount, us)]);

type Each = { me: number; partner: number };
export type Counts = Map<string, Each>;
/** Who did how much, and in which colour: the full one, and a pale one for whoever did less. */
export const sidesOf = (each: Each, looks: Record<Who, Who>) =>
  (["me", "partner"] as const).flatMap((who) => (each[who] ? [{ who, n: each[who], tone: `c-${looks[who]}${each[who] < Math.max(each.me, each.partner) ? " less" : ""}` }] : []));
/** How many times each did it. Together counts for both. */
export const eachOf = (by: Who[]): Each => ({ me: by.filter((one) => one !== "partner").length, partner: by.filter((one) => one !== "me").length });
/** How many times each did something on each day. Together counts for both. */
export function countsByDay(done: Done[], tasks: HomeTask[]): Counts {
  const known = new Set(tasks.map((task) => task.id));
  const days: Counts = new Map();
  for (const one of done) {
    if (one.covers !== "day" || !known.has(one.taskId)) continue;
    const now = days.get(one.date) ?? { me: 0, partner: 0 };
    if (one.who !== "partner") now.me += one.amount;
    if (one.who !== "me") now.partner += one.amount;
    days.set(one.date, now);
  }
  return days;
}

/** What can be changed about a task. Whether it is only in the app stands in the settings of its list. */
export type TaskWords = Pick<HomeTask, "appOnly" | "name" | "category" | "repeat" | "every" | "starts" | "perPeriod" | "note" | "noteInApp" | "days" | "icon" | "remindFrom" | "remindAt">;
const columns = ({ name, category, repeat, every = 1, starts, perPeriod, note = "", noteInApp = false, days = [], icon = null, remindFrom = "", remindAt = REMIND_AT }: TaskWords): Row => ({
  name: tidy(name),
  category: tidy(category),
  repeat,
  every,
  starts_on: every > 1 ? starts : null,
  per_period: perPeriod,
  note: tidy(note),
  print_note: !noteInApp,
  days: repeat === "daily" && every < 2 && days.length < 7 ? days : [],
  icon,
  remind_from: remindFrom || null,
  remind_at: remindAt,
});
/** A group stands alone: no other page or heading beside it. */
const ALONE = { page: "", section: "" };
/** Only what differs from the task as it was opened, so that what the other person changed meanwhile stays. */
export function changeTask(before: HomeTask, words: TaskWords): Change[] {
  const was = columns(before);
  const now = columns(words);
  const changed = Object.fromEntries(Object.entries(now).filter(([column, value]) => JSON.stringify(value ?? null) !== JSON.stringify(was[column] ?? null)));
  if (!Object.keys(changed).length) return [];
  // The days only mean something for one of every day, so they go along with how often it comes, whatever was stored meanwhile.
  if ("repeat" in changed || "every" in changed) changed.days = now.days;
  // A page or heading of its own would win over the group.
  return [{ table: "home_tasks", edit: { id: before.id, ...changed, ...("category" in changed && ALONE) } }];
}
export const addTask = (tasks: HomeTask[], words: TaskWords, list: ListName, { id = crypto.randomUUID() as string, archived = false } = {}): Change => ({
  table: "home_tasks",
  row: { id, ...columns(words), ...ALONE, is_shared: list === "home", is_supplement: list === "supplements", is_archived: archived, print_only: false, sort_order: Math.max(-1, ...tasks.map((task) => task.sortOrder)) + 1 },
});

/** The new order of one group. The tasks take the places that group had, so the others stay where they are. */
export function orderTasks(tasks: HomeTask[], ids: string[]): Change[] {
  const moved = ids.map((id) => tasks.find((task) => task.id === id)).filter((task) => task !== undefined);
  let next = 0;
  return tasks
    .map((task) => (ids.includes(task.id) ? moved[next++] : task))
    .flatMap((task, place) => (task.sortOrder === place ? [] : [{ table: "home_tasks" as const, edit: { id: task.id, sort_order: place } }]));
}

/** Moves a task below the heading `often`, or into `group` below the one it has, with `ids` as the new order there.
 * Another heading changes only how often it comes, never its group, and of a supplement the part of the day. Null when nothing can be moved there, because the days aren't known. */
export function moveTask(tasks: HomeTask[], id: string, often: string, group: string | undefined, ids: string[]): Change[] | null {
  const task = tasks.find((one) => one.id === id);
  if (!task) return [];
  const same = groupOf(task) === often;
  const repeat = task.supplement ? undefined : GROUPS.find(({ name }) => name === often)?.repeat;
  if (!same && !repeat && !task.supplement) return null;
  const now: HomeTask = { ...task, category: task.supplement ? often : same ? (group ?? task.category) : task.category, ...(!same && repeat && { repeat, every: 1, starts: "", days: [] }) };
  const [change] = changeTask(task, { ...now, remindFrom: canRemind(now) ? now.remindFrom : "" });
  const order = orderTasks(tasks, ids) as { table: "home_tasks"; edit: Row }[];
  const own = order.find(({ edit }) => edit.id === id);
  return [...order.filter((one) => one !== own), ...(change || own ? [{ table: "home_tasks" as const, edit: { id, ...(change && "edit" in change ? change.edit : {}), ...own?.edit } }] : [])];
}

const iconFact = (icon: string | null | undefined): Fact => ({ name: "Icon", value: icon?.replace(/^lucide:/, "") ?? "None" });
/** Everything about a task, in words, to compare two versions of it. */
export function taskFacts(row: Row): Fact[] {
  const [task] = tasksFrom([row], listOf(row));
  if (!task) return [];
  const often = `${writeOften(task)}${(task.every ?? 1) > 1 ? `, from ${task.starts && namedDay(task.starts)}` : ""}`;
  return [
    { name: "How often", value: `${often}${task.perPeriod > 1 ? `, ${task.perPeriod} times` : ""}` },
    { name: "Group", value: task.category || "None" },
    { name: "Days", value: task.days?.length ? task.days.map((day) => WEEKDAYS[day]).join(", ") : "All" },
    { name: "Note", value: `${task.note || "None"}${task.noteInApp ? ", not printed" : ""}` },
    iconFact(task.icon),
    { name: "Email", value: task.remindFrom ? `At ${task.remindAt}, from ${namedDay(task.remindFrom)}` : "None" },
    { name: "Archived", value: task.archived ? "Yes" : "No" },
  ];
}
export const settingsFacts = ({ tracking, started, country, holidaysOff }: ListSettings): Fact[] => [
  { name: "Tracked", value: tracking === "paper" ? "On paper" : "In the app" },
  { name: "Sheets from", value: started ? namedDay(started) : "The first one printed" },
  { name: "Bank holidays", value: country || "None" },
  { name: "Crossed out for", value: holidaysOff?.join(", ") || "None" },
];

/** Whether two are planned alike: as often, and on the same weekdays. */
const samePlan = (a: TaskWords, b: TaskWords) => {
  const [one, other] = [columns(a), columns(b)];
  return one.repeat === other.repeat && one.every === other.every && String(one.days) === String(other.days);
};
/** Under which heading another task of this name and plan stands, or null. An archived one is never in the way,
 * and neither is anything for a task that keeps the name and plan it had `before`. */
export function nameTaken(tasks: HomeTask[], words: TaskWords, before?: HomeTask): string | null {
  const same = (task: HomeTask) => sameWord(task.name, words.name) && samePlan(task, words);
  if (before && same(before)) return null;
  const there = tasks.find((task) => task.id !== before?.id && !task.archived && same(task));
  return there ? groupOf(there) : null;
}

/** How a list is tracked and printed. Those of the home belong to both people, the others to one. */
export interface ListSettings {
  /** Where the tasks are tracked: on paper or in the app, never both at once. */
  tracking?: "paper" | "phone";
  /** The first day the sheets were used. Weekly ones hold 15 weeks from there, yearly ones 12 months. */
  started?: string;
  /** For the bank holidays, such as PL. */
  country?: string;
  /** The categories whose daily sheets have the bank holidays crossed out. */
  holidaysOff?: string[];
  /** The tasks that are only in the app, by their ids. */
  appOnly?: Record<string, boolean>;
}
/** If both ever made one, before seeing the other's, the older counts for both. One not sent yet is the newest. */
const homeRow = (rows: Row[]) => [...rows].sort((a, b) => (`${text(a.created_at) || "9"} ${String(a.owner_id)}` < `${text(b.created_at) || "9"} ${String(b.owner_id)}` ? -1 : 1))[0] as Row | undefined;
export const homeSettings = (rows: Row[]) => prefsOf(homeRow(rows)) as ListSettings;
export function setHome(rows: Row[], { me }: Us, changed: Partial<ListSettings>): Change {
  const row = homeRow(rows);
  return { table: "home_settings", row: { owner_id: row?.owner_id ?? me, prefs: { ...prefsOf(row), ...changed } } };
}

/** Two people who each chose something for a page before seeing the other's have a row each: the newest counts. */
const sharedPage = (rows: Row[], { kind, name }: Pick<SheetPage, "kind" | "name">) =>
  rows.filter((row) => row.kind === kind && sameWord(text(row.name), name)).sort((a, b) => Date.parse(text(b.updated_at)) - Date.parse(text(a.updated_at)))[0] as Row | undefined;
type OwnPages = Record<string, Row | undefined>;
const ownSheets = (preferences: Row | undefined) => (prefsOf(preferences).homeSheets ?? {}) as { pages?: OwnPages };
const ownKey = (pages: OwnPages, key: string) => (key in pages ? key : (Object.keys(pages).find((other) => sameWord(other, key)) ?? key));
const choiceOf = (icon: unknown, empty: unknown): PageChoice => ({ icon: text(icon) || null, empty: Math.min(MOST_EMPTY, Math.max(0, Math.floor(Number(empty)) || 0)) });
/** What was chosen about a printed page. Those of the home have rows that both people share, the others stand in the person's own settings, and neither looks at the other. */
export const homePage = (rows: Row[], page: Pick<SheetPage, "kind" | "name">) => {
  const row = sharedPage(rows, page);
  return choiceOf(row?.icon, row?.write_in);
};
export function routinePage(preferences: Row | undefined, { key }: Pick<SheetPage, "key">) {
  const { pages = {} } = ownSheets(preferences);
  const own = pages[ownKey(pages, key)];
  return choiceOf(own?.icon, own?.writeIn);
}
export function setHomePage(rows: Row[], { me }: Us, page: Pick<SheetPage, "kind" | "name">, { icon, empty }: Partial<PageChoice>): Change {
  const row = sharedPage(rows, page);
  const changed = { ...(icon !== undefined && { icon }), ...(empty !== undefined && { write_in: empty }) };
  if (row) return { table: "home_sheet_pages", edit: { id: row.id, ...changed } };
  return { table: "home_sheet_pages", row: { id: crypto.randomUUID(), owner_id: me, kind: page.kind, name: page.name, icon: null, write_in: 0, ...changed } };
}
export function setRoutinePage(preferences: Row | undefined, page: Pick<SheetPage, "key">, { icon, empty }: Partial<PageChoice>): Change {
  const sheets = ownSheets(preferences);
  const { pages = {} } = sheets;
  const key = ownKey(pages, page.key);
  return savePrefs(preferences, { homeSheets: { ...sheets, pages: { ...pages, [key]: { ...pages[key], ...(icon !== undefined && { icon }), ...(empty !== undefined && { writeIn: empty }) } } } });
}
/** How many empty rows a page has, in words. */
export const writeEmpty = (empty: number) => (empty ? `${empty} empty ${empty === 1 ? "row" : "rows"}` : "");

const choiceFacts = ({ icon, empty }: PageChoice): Fact[] => [
  iconFact(icon),
  { name: "Empty rows", value: empty ? String(empty) : "None" },
];
/** The same for a page of the home, to compare two versions of it. */
export const pageFacts = (row: Row): Fact[] => [{ name: "Printed page", value: `${text(row.name)}, ${KINDS[row.kind as SheetKind].toLowerCase()}` }, ...choiceFacts(choiceOf(row.icon, row.write_in))];
/** And for those of the other lists, which stand in the settings of one person. */
export const ownPageFacts = (preferences: Row | undefined): Fact[] =>
  Object.entries(ownSheets(preferences).pages ?? {}).map(([key, own]) => ({ name: `Printed page ${key.replace("/", " ")}`, value: choiceFacts(choiceOf(own?.icon, own?.writeIn)).map(({ name, value }) => `${name}: ${value}`).join(", ") }));

const ownOf = (preferences: Row | undefined, list: OwnList) => (prefsOf(preferences)[list] ?? {}) as ListSettings;
/** The lists of one person are printed with the sheets of the home, so they count from the same day and have the same country until another is chosen. */
export function ownSettings(preferences: Row | undefined, list: OwnList, homes: Row[]): ListSettings {
  const { started, country } = homeSettings(homes);
  return { started, country, ...ownOf(preferences, list) };
}
export const setOwn = (preferences: Row | undefined, list: OwnList, changed: Partial<ListSettings>): Change => savePrefs(preferences, { [list]: { ...ownOf(preferences, list), ...changed } });

/** Each person has the same colour on both phones: the first pair is of whoever's settings the home has. */
export const looksOf = (rows: Row[], { partner }: Us): Record<Who, Who> => (partner && homeRow(rows)?.owner_id === partner ? { me: "partner", partner: "me", both: "both" } : { me: "me", partner: "partner", both: "both" });

/** Whether each task of a list shows when it was last done, which it does until that is turned off. */
const DATED: Record<ListName, string> = { home: "homeDates", routines: "routineDates", supplements: "supplementDates" };
/** What Settings calls it. */
export const DATES: Record<ListName, string> = { supplements: "Show supplement dates", routines: "Show routine dates", home: "Show home dates" };
export const isDated = (preferences: Row | undefined, list: ListName) => prefsOf(preferences)[DATED[list]] !== false;
export const dateThem = (preferences: Row | undefined, list: ListName, dated: boolean): Change => savePrefs(preferences, { [DATED[list]]: dated });
export const partnerName = (preferences: Row | undefined) => text(((prefsOf(preferences).homeNames ?? {}) as Row).partner) || "Partner";
