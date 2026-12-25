import { canRemind, lastOf, nextEmail, REMIND_AT, writeDone, type Covers, type Repeat, type Span } from "../_shared/homeDue.ts";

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

/** One email for everything due. */
export function emailOf(due: Due[], day: string): { subject: string; text: string; html: string } {
  const lines = due.map(({ task, last }) => ({ name: task.name, note: last ? `Last done ${writeDone(last, day)}` : "" }));
  const rows = lines.map(
    ({ name, note }, i) =>
      `<tr><td style="padding:12px 14px;${i < lines.length - 1 ? "border-bottom:1px solid #e4e4e4;" : ""}"><div style="font-size:15px;line-height:20px;">${safe(name)}</div>${note && `<div style="font-size:12px;line-height:17px;color:#5a676c;">${note}</div>`}</td></tr>`,
  );
  return {
    subject: "Today at home",
    text: lines.map(({ name, note }) => (note ? `${name}\n${note}` : name)).join("\n\n"),
    html: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Today at home</title></head><body style="margin:0;background:#ececec;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 12px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:400px;text-align:left;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#374449;background:#fff;border-radius:12px;overflow:hidden;"><tr><td style="background:#e2d6df;padding:10px 14px;font-size:15px;font-weight:500;color:#54404f;">Today at home</td></tr>${rows.join("")}</table></td></tr></table></body></html>`,
  };
}
