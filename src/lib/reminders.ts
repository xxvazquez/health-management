/** A checkable sub-task nested under a reminder — "Clean bathroom" with
 * "Sink" / "Faucet" / … underneath, same idea as iOS Reminders' subtasks.
 * `order` is display order within the parent, not a timestamp. */
export interface TaskSubitem {
  id: string;
  title: string;
  done: boolean;
  order: number;
}

/** Shared shape between Personal Reminders (`personal_tasks`) and Home
 * (`household_tasks`) — one table covers both a one-off deadline and a
 * recurring chore (see schema.sql's own comment on personal_tasks).
 * `lastCompletedBy` is always null for a personal task (there's only ever
 * one possible completer); Home tasks set it to show "who completed it".
 * `assignedTo` is the same story — always null for a personal task, and
 * optional for a Home task (blank means either of you). `isArchived`
 * retires a task from the active list without deleting its history —
 * mainly for a recurring chore you've stopped. */
export interface TaskItem {
  id: string;
  title: string;
  notes: string | null;
  dueAt: string | null;
  recurrenceDays: number | null;
  lastCompletedAt: string | null;
  lastCompletedBy: string | null;
  assignedTo: string | null;
  isArchived: boolean;
  /** Personal reminders only — which `reminder_lists` row this belongs to
   * (null = the default "Reminders" list). Always null for Home tasks. */
  listId: string | null;
  /** Always sorted by `order`. */
  subitems: TaskSubitem[];
}

export function isRecurringTask(task: Pick<TaskItem, "recurrenceDays">): boolean {
  return task.recurrenceDays != null;
}

/** Whether two timestamps name the same minute, the finest a picker sets —
 * the same moment can be stored with different seconds or offset spelling. */
export function sameMinute(a: string | null, b: string | null): boolean {
  if (!a || !b) return !a && !b;
  return Math.floor(new Date(a).getTime() / 60_000) === Math.floor(new Date(b).getTime() / 60_000);
}

/** An edit that moves a task to a new time still ahead lets it notify again,
 * even if it already did for the old one. */
export function reminderRearm(previousDueAt: string | null, nextDueAt: string | null, now: Date = new Date()): { reminder_sent_at: null } | undefined {
  const moved = nextDueAt != null && !sameMinute(previousDueAt, nextDueAt) && new Date(nextDueAt) > now;
  return moved ? { reminder_sent_at: null } : undefined;
}

/** A one-off task is "done" once completed; a recurring task never is —
 * it just waits for its next occurrence. */
export function isTaskDone(task: Pick<TaskItem, "recurrenceDays" | "lastCompletedAt">): boolean {
  return !isRecurringTask(task) && task.lastCompletedAt != null;
}

/** Advances a recurring task's due date from the day it's completed — not
 * from the previous due_at — so a task completed late doesn't immediately
 * re-show as due again. It keeps the previous due time of day (local, so a
 * clock change doesn't shift it), and like the rest of the app a
 * completion before 03:00 counts toward the previous day. */
export function nextRecurringDueAt(recurrenceDays: number, completedAt: Date = new Date(), previousDueAt: string | null = null): string {
  const day = new Date(completedAt);
  if (day.getHours() < 3) day.setDate(day.getDate() - 1);
  const time = previousDueAt ? new Date(previousDueAt) : completedAt;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + recurrenceDays, time.getHours(), time.getMinutes()).toISOString();
}

/** The due date each recurring task had before it was ticked in this
 * session, keyed by task id and tied to that completion's timestamp. */
const dueBeforeCompletion = new Map<string, { completedAt: string; dueAt: string | null }>();

export function rememberDueBeforeCompletion(taskId: string, completedAt: string | null, dueAt: string | null): void {
  if (completedAt) dueBeforeCompletion.set(taskId, { completedAt, dueAt });
}

/** Undoing a recurring task's last completion: the exact due date it had
 * when ticked in this session, otherwise due_at stepped back by the
 * interval, landing on the completion day at the task's own time. */
export function rewoundRecurringDueAt(task: Pick<TaskItem, "id" | "dueAt" | "recurrenceDays" | "lastCompletedAt">): string | null {
  const remembered = dueBeforeCompletion.get(task.id);
  if (remembered && remembered.completedAt === task.lastCompletedAt) return remembered.dueAt;
  if (!task.dueAt || task.recurrenceDays == null) return task.lastCompletedAt ?? task.dueAt;
  const due = new Date(task.dueAt);
  due.setDate(due.getDate() - task.recurrenceDays);
  return due.toISOString();
}

export interface ExpirationItem {
  id: string;
  name: string;
  expiresOn: string; // YYYY-MM-DD
  remindDaysBefore: number;
}
