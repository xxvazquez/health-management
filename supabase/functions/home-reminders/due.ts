import { addDays, wholeDay } from "../_shared/days.ts";
import { canRemind, dueAfter, endOf, lastOf, nextEmail, REMIND_AT, writeDone, writeOften, type Covers, type Repeat, type Span } from "../_shared/homeDue.ts";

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

// An email app reads neither the app's styles nor its colour names, so its colours are repeated here.
const INK = "#1f2b30";
const QUIET = "#5a676c";
const LINE = "1px solid #e8e8e8";
const LATE = { says: "Overdue", back: "#e5cfcd", ink: "#6b3331" };
const TODAY = { says: "Due today", back: "#e3d6e0", ink: "#5f4358" };
const letters = (size: number, line: number, color: string) => `font-size:${size}px;line-height:${line}px;color:${color};`;
const SMALL = letters(12, 17, QUIET);
const DETAIL = letters(14, 20, QUIET);
const TABLE = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"';
const HEADING = "Today at home";
const WHY = "You get these reminders for the home you share in Lauva.";

/** One email for everything due, what is overdue first. */
export function emailOf(due: Due[], day: string): { subject: string; text: string; html: string } {
  const tasks = due
    .map(({ task, last }) => ({
      name: task.name,
      state: (last ? dueAfter(task, endOf(last)) : task.remind_from!) < day ? LATE : TODAY,
      note: `${writeOften(task)}${last ? ` · Last done ${writeDone(last, day)}` : ""}`,
    }))
    .sort((a, b) => Number(b.state === LATE) - Number(a.state === LATE));
  const rows = tasks.map(({ name, state, note }, i) => {
    const cell = `valign="top" style="padding:16px 0;${i < tasks.length - 1 ? `border-bottom:${LINE};` : ""}`;
    return `<tr><td ${cell}"><div style="${letters(16, 22, INK)}font-weight:500;">${safe(name)}</div><div style="${DETAIL}margin-top:2px;">${note.replace(/(?<=· ).*/, '<span style="white-space:nowrap;">$&</span>')}</div></td><td align="right" ${cell}padding-left:12px;white-space:nowrap;"><span style="display:inline-block;padding:3px 8px;border-radius:4px;background:${state.back};${letters(12, 17, state.ink)}">${state.says}</span></td></tr>`;
  });
  const top = `${TABLE} style="border-bottom:${LINE};"><tr><td width="38" style="padding-bottom:16px;"><img src="https://lauva.pl/icons/email-logo.png" width="38" height="28" alt="" style="display:block;"></td><td style="padding:0 0 16px 8px;${letters(16, 22, "#487667")}font-weight:500;">Lauva</td><td align="right" style="padding-bottom:16px;${SMALL}">Home reminders</td></tr></table>`;
  const heading = `<div style="margin-top:20px;${letters(18, 24, INK)}font-weight:500;">${HEADING}</div><div style="margin-top:2px;${DETAIL}">${wholeDay(day)}</div>`;
  const open = `<a href="https://lauva.pl" style="display:block;margin-top:8px;padding:12px 16px;border-radius:10px;background:#b0c1bb;text-align:center;text-decoration:none;${letters(14, 20, INK)}">Open Lauva</a>`;
  const end = `<div style="margin-top:20px;padding-top:16px;border-top:${LINE};text-align:center;${SMALL}">${WHY}</div>`;
  return {
    subject: tasks.length > 1 ? `${tasks[0].name} and ${tasks.length - 1} more` : tasks[0].name,
    text: [`${HEADING}, ${wholeDay(day)}`, ...tasks.map(({ name, state, note }) => `${name}\n${state.says} · ${note}`), "Open Lauva: https://lauva.pl", WHY].join("\n\n"),
    html: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${HEADING}</title></head><body style="margin:0;background:#ffffff;">${TABLE}><tr><td align="center" style="padding:20px;">${TABLE} style="max-width:520px;text-align:left;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;"><tr><td>${top}${heading}${TABLE} style="margin-top:8px;">${rows.join("")}</table>${open}${end}</td></tr></table></td></tr></table></body></html>`,
  };
}

/** The email with made-up tasks, to see how it looks in an inbox. */
export function exampleOf(day: string) {
  const task = (name: string, repeat: Repeat): TaskRow => ({ id: name, owner_id: "", name, repeat, every: 1, remind_from: day, remind_at: null, reminded_on: null });
  return emailOf([{ task: task("Change the towels", "weekly"), last: { date: addDays(day, -15), covers: "day" } }, { task: task("Rotate the mattress", "quarterly") }], day);
}
