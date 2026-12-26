import { addDays, dayAndMonth } from "../_shared/days.ts";
import { canRemind, lastOf, lateFrom, nextEmail, REMIND_AT, writeDone, writeOften, type Covers, type Repeat, type Span } from "../_shared/homeDue.ts";
import { emailPage, HOME, SITE } from "../_shared/look.ts";

export interface TaskRow {
  id: string;
  owner_id: string;
  name: string;
  repeat: Repeat;
  every: number;
  remind_from: string | null;
  remind_at: string | null;
  /** The last day an email reminded of it. */
  reminded_on: string | null;
}
export interface EntryRow {
  task_id: string;
  date: string;
  covers: Covers;
}
export interface Now {
  day: string;
  clock: string;
}
export interface Due {
  task: TaskRow;
  last?: Span;
}

export function localNow(timeZone: string, now = new Date()): Now {
  const [day, clock] = now.toLocaleString("sv-SE", { timeZone }).split(" ");
  return { day, clock: clock.slice(0, 5) };
}

/** Those an email could go out for now, before looking at when they were done. A late run still sends that day's. */
export const possible = (tasks: TaskRow[], now: Now) => tasks.filter((task) => task.remind_from !== null && task.remind_from <= now.day && canRemind(task) && (task.remind_at || REMIND_AT) <= now.clock && task.reminded_on !== now.day);

export function dueNow(tasks: TaskRow[], entries: EntryRow[], now: Now): Due[] {
  return possible(tasks, now)
    .map((task) => ({ task, last: lastOf(entries.filter((entry) => entry.task_id === task.id), now.day) }))
    .filter(({ task, last }) => nextEmail({ repeat: task.repeat, every: task.every, remindFrom: task.remind_from! }, last, now.day) === now.day);
}

const safe = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);

const OVERDUE = "Overdue";
const TITLE = "Today at home";
const WHY = "You get these reminders for the home you share in Lauva.";
const SHARED = `${SITE}/#shared`;

/** One email for everything due. A task never recorded comes last: nothing says that it is overdue. */
export function emailOf(due: Due[], day: string): { subject: string; text: string; html: string } {
  const tasks = due
    .map(({ task, last }) => {
      const from = last && ({ date: lateFrom(task, last), covers: "day" } as const);
      const words = (name?: typeof dayAndMonth) => ({ state: from ? `${OVERDUE} since ${writeDone(from, day, name)}` : "", last: last ? `Last done ${writeDone(last, day, name)}` : "" });
      // The list is narrow on a phone, so its dates have no weekday.
      return { name: task.name, often: writeOften(task), ...words(), short: words(dayAndMonth) };
    })
    .sort((a, b) => Number(!a.state) - Number(!b.state));
  const sentence = `It’s time for ${tasks.length > 1 ? "these" : "this"}, when you have a moment.`;
  return {
    subject: tasks.length > 1 ? `${tasks[0].name} and ${tasks.length - 1} more` : tasks[0].name,
    text: [`${TITLE}\n${sentence}`, ...tasks.map(({ name, state, often, last }) => [name, state, [often, last].filter(Boolean).join(" · ")].filter(Boolean).join("\n")), `Open Lauva: ${SHARED}`, WHY].join("\n\n"),
    html: emailPage({ title: TITLE, sentence, card: { area: HOME, items: tasks.map(({ name, often, short }) => ({ name: safe(name), often, ...short })) }, link: SHARED, why: WHY }),
  };
}

/** The email with made-up tasks, to see how it looks in an inbox. */
export function exampleOf(day: string) {
  const task = (name: string, repeat: Repeat): TaskRow => ({ id: name, owner_id: "", name, repeat, every: 1, remind_from: day, remind_at: null, reminded_on: null });
  return emailOf([{ task: task("Change the towels", "weekly"), last: { date: addDays(day, -15), covers: "day" } }, { task: task("Rotate the mattress", "quarterly"), last: { date: addDays(day, -122), covers: "day" } }], day);
}
