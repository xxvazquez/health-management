import { supabase } from "./client";
import { isRecurringTask, nextRecurringDueAt, rememberDueBeforeCompletion, reminderRearm, rewoundRecurringDueAt, type TaskItem, type TaskSubitem } from "@/lib/reminders";
import { createTimeOrderedId } from "@/lib/sortableId";
import { deleteDirect, deleteWhereDirect, insertDirect, upsertDirect } from "./directWrite";
import { saveTaskSubitems, toggleTaskSubitem } from "./taskSubitems";
import type { CustomAppearance } from "@/components/ui/customIcons";

interface TaskRow {
  id: string;
  title: string;
  notes: string | null;
  due_at: string | null;
  recurrence_days: number | null;
  last_completed_at: string | null;
  is_archived: boolean;
  list_id: string | null;
}

function toTask(row: TaskRow, subitems: TaskSubitem[] = []): TaskItem {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    dueAt: row.due_at,
    recurrenceDays: row.recurrence_days,
    lastCompletedAt: row.last_completed_at,
    lastCompletedBy: null,
    assignedTo: null,
    isArchived: row.is_archived,
    listId: row.list_id,
    subitems,
  };
}

export interface PersonalItem {
  id: string;
  name: string;
  expiresOn: string;
  remindDaysBefore: number;
}

interface ItemRow {
  id: string;
  name: string;
  expires_on: string;
  remind_days_before: number;
}

function toItem(row: ItemRow): PersonalItem {
  return { id: row.id, name: row.name, expiresOn: row.expires_on, remindDaysBefore: row.remind_days_before };
}

interface SubitemRow {
  id: string;
  task_id: string;
  title: string;
  is_done: boolean;
  sort_order: number;
}

function toSubitem(row: SubitemRow): TaskSubitem {
  return { id: row.id, title: row.title, done: row.is_done, order: row.sort_order };
}

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user.id ?? null;
}

const TASK_COLUMNS = "id, title, notes, due_at, recurrence_days, last_completed_at, is_archived, list_id";
const ITEM_COLUMNS = "id, name, expires_on, remind_days_before";
const LIST_COLUMNS = "id, name, sort_order, icon, color";
const SUBITEM_COLUMNS = "id, task_id, title, is_done, sort_order";
const SUBITEMS_TABLE = "personal_task_subitems";

/** A user-owned reminder list ("To Do", "To Buy", "Bathroom", …). Real
 * rows so a list can be empty, renamed, and deleted independently of the
 * tasks in it. */
export interface ReminderList {
  id: string;
  name: string;
  sortOrder: number;
  /** Custom appearance from ui/customIcons — both null falls back to the
   * list's existing hardcoded look. */
  icon: string | null;
  color: string | null;
}

interface ListRow {
  id: string;
  name: string;
  sort_order: number;
  icon: string | null;
  color: string | null;
}

function toList(row: ListRow): ReminderList {
  return { id: row.id, name: row.name, sortOrder: row.sort_order, icon: row.icon, color: row.color };
}

export async function fetchReminderLists(): Promise<ReminderList[]> {
  if (!supabase) return [];
  const myUserId = await currentUserId();
  if (!myUserId) return [];
  const { data, error } = await supabase
    .from("reminder_lists")
    .select(LIST_COLUMNS)
    .eq("user_id", myUserId)
    .order("name", { ascending: true });
  if (error) throw error;
  return (data as ListRow[]).map(toList);
}

const LISTS_TABLE = "reminder_lists";

function listPayload(l: ReminderList, userId: string): Record<string, unknown> {
  return { id: l.id, user_id: userId, name: l.name.trim(), sort_order: l.sortOrder, icon: l.icon, color: l.color };
}

export async function createReminderList(name: string, sortOrder: number, appearance?: CustomAppearance): Promise<ReminderList> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const list: ReminderList = { id: createTimeOrderedId(), name: name.trim(), sortOrder, icon: appearance?.icon ?? null, color: appearance?.color ?? null };
  await upsertDirect(myUserId, LISTS_TABLE, list.id, listPayload(list, myUserId));
  return list;
}

interface ReminderListPatch {
  name?: string;
  icon?: string | null;
  color?: string | null;
}

/** Takes the full current list (not just its id) so an offline save can
 * upsert a complete row. */
export async function renameReminderList(list: ReminderList, patch: ReminderListPatch): Promise<ReminderList> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const next: ReminderList = {
    ...list,
    name: patch.name !== undefined ? patch.name.trim() : list.name,
    icon: patch.icon !== undefined ? patch.icon : list.icon,
    color: patch.color !== undefined ? patch.color : list.color,
  };
  await upsertDirect(myUserId, LISTS_TABLE, next.id, listPayload(next, myUserId));
  return next;
}

/** The FK is `on delete set null`, so tasks in a deleted list fall back to
 * the default "Reminders" bucket rather than vanishing. */
export async function deleteReminderList(id: string): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) return;
  await deleteDirect(myUserId, LISTS_TABLE, id);
}

/** Both one-off and recurring tasks, newest-due first (nulls — no
 * deadline — last) — small enough at this scale to fetch in one call and
 * let the UI split it into "Tasks" vs "Recurring" locally. */
export async function fetchPersonalTasks(): Promise<TaskItem[]> {
  if (!supabase) return [];
  const myUserId = await currentUserId();
  if (!myUserId) return [];
  const [{ data, error }, { data: subData, error: subError }] = await Promise.all([
    supabase.from("personal_tasks").select(TASK_COLUMNS).eq("user_id", myUserId).order("due_at", { ascending: true, nullsFirst: false }),
    supabase.from(SUBITEMS_TABLE).select(SUBITEM_COLUMNS).eq("user_id", myUserId).order("sort_order", { ascending: true }),
  ]);
  if (error) throw error;
  if (subError) throw subError;
  const subitemsByTask = new Map<string, TaskSubitem[]>();
  for (const row of subData as SubitemRow[]) {
    const list = subitemsByTask.get(row.task_id) ?? [];
    list.push(toSubitem(row));
    subitemsByTask.set(row.task_id, list);
  }
  return (data as TaskRow[]).map((row) => toTask(row, subitemsByTask.get(row.id) ?? []));
}

interface NewPersonalTaskInput {
  title: string;
  notes: string;
  dueAt: string | null;
  recurrenceDays: number | null;
  listId: string | null;
  subitems: TaskSubitem[];
}

const TASKS_TABLE = "personal_tasks";

const COMPLETIONS_TABLE = "personal_task_completions";

/** Every column personal_tasks holds for a task's own state. The
 * completion-history rows live in personal_task_completions. */
function taskPayload(t: TaskItem, userId: string, extra?: Record<string, unknown>): Record<string, unknown> {
  return {
    id: t.id,
    user_id: userId,
    title: t.title.trim(),
    notes: t.notes,
    due_at: t.dueAt,
    recurrence_days: t.recurrenceDays,
    last_completed_at: t.lastCompletedAt,
    is_archived: t.isArchived,
    list_id: t.listId,
    updated_at: new Date().toISOString(),
    ...extra,
  };
}

function taskFromInput(id: string, input: NewPersonalTaskInput, base?: TaskItem): TaskItem {
  return {
    id,
    title: input.title.trim(),
    notes: input.notes.trim() || null,
    dueAt: input.dueAt,
    recurrenceDays: input.recurrenceDays,
    lastCompletedAt: base?.lastCompletedAt ?? null,
    lastCompletedBy: null,
    assignedTo: null,
    isArchived: base?.isArchived ?? false,
    listId: input.listId,
    subitems: input.subitems,
  };
}

export async function createPersonalTask(input: NewPersonalTaskInput): Promise<TaskItem> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const task = taskFromInput(createTimeOrderedId(), input);
  await upsertDirect(myUserId, TASKS_TABLE, task.id, taskPayload(task, myUserId));
  await saveTaskSubitems(myUserId, SUBITEMS_TABLE, task.id, [], task.subitems, { user_id: myUserId });
  return task;
}

/** Edits a task's own fields (not its completion state). Takes the full
 * current task so an offline save can upsert a complete row. */
export async function updatePersonalTask(task: TaskItem, input: NewPersonalTaskInput): Promise<TaskItem> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const next = taskFromInput(task.id, input, task);
  await upsertDirect(myUserId, TASKS_TABLE, next.id, taskPayload(next, myUserId, reminderRearm(task.dueAt, next.dueAt)));
  await saveTaskSubitems(myUserId, SUBITEMS_TABLE, next.id, task.subitems, next.subitems, { user_id: myUserId });
  return next;
}

/** Flips one sub-item's done state in place — used by Agenda's row list,
 * which doesn't want to resave the whole task just to check something off. */
export async function togglePersonalTaskSubitem(taskId: string, subitem: TaskSubitem): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  await toggleTaskSubitem(myUserId, SUBITEMS_TABLE, taskId, subitem, { user_id: myUserId });
}

export async function setPersonalTaskArchived(task: TaskItem, archived: boolean): Promise<TaskItem> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const next = { ...task, isArchived: archived };
  await upsertDirect(myUserId, TASKS_TABLE, next.id, taskPayload(next, myUserId));
  return next;
}

/** Undoes the most recent completion: clears `last_completed_at`, drops
 * the newest personal_task_completions row, and for a recurring task puts
 * `due_at` back (`rewoundRecurringDueAt`: the exact date when it was ticked
 * in this session, else due again at its own time) and re-arms the cron via
 * `reminder_sent_at = null`. */
export async function uncompletePersonalTask(task: TaskItem): Promise<TaskItem> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const recurring = isRecurringTask(task);
  const next: TaskItem = {
    ...task,
    lastCompletedAt: null,
    dueAt: recurring ? rewoundRecurringDueAt(task) : task.dueAt,
  };
  await upsertDirect(myUserId, TASKS_TABLE, next.id, taskPayload(next, myUserId, recurring ? { reminder_sent_at: null } : undefined));
  // The completion row shares the task's old last_completed_at timestamp
  // (both were written together), which identifies the newest one.
  if (task.lastCompletedAt) {
    await deleteWhereDirect(myUserId, COMPLETIONS_TABLE, { task_id: task.id, completed_at: task.lastCompletedAt });
  }
  return next;
}

export async function deletePersonalTask(id: string): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  await deleteDirect(myUserId, TASKS_TABLE, id);
}

// --- Expiration (private) -------------------------------------------------
// The owner-only counterpart to household.ts's expiration functions.

export async function fetchPersonalItems(): Promise<PersonalItem[]> {
  if (!supabase) return [];
  const myUserId = await currentUserId();
  if (!myUserId) return [];
  const { data, error } = await supabase.from("personal_items").select(ITEM_COLUMNS).eq("user_id", myUserId).order("expires_on", { ascending: true });
  if (error) throw error;
  return (data as ItemRow[]).map(toItem);
}

interface NewPersonalItemInput {
  name: string;
  expiresOn: string;
  remindDaysBefore: number;
}

const ITEMS_TABLE = "personal_items";

/** Creates an expiration item, or — offline / mid-outage — queues it and
 * returns the same row immediately; see directWrite.ts. The id is
 * generated here (not by the database) so the local record and the
 * eventual synced row are always the same one. */
export async function createPersonalItem(input: NewPersonalItemInput): Promise<PersonalItem> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const row: ItemRow = { id: createTimeOrderedId(), name: input.name.trim(), expires_on: input.expiresOn, remind_days_before: input.remindDaysBefore };
  await upsertDirect(myUserId, ITEMS_TABLE, row.id, { ...row, user_id: myUserId, reminder_sent_at: null });
  return toItem(row);
}

/** Updates an expiration item. `reminder_sent_at` always resets to null
 * (any edit should let the reminder fire again) — `created_at` is left
 * out of the payload entirely rather than guessed, so an upsert against
 * an existing row never touches it. */
export async function updatePersonalItem(id: string, input: NewPersonalItemInput): Promise<PersonalItem> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const row: ItemRow = { id, name: input.name.trim(), expires_on: input.expiresOn, remind_days_before: input.remindDaysBefore };
  await upsertDirect(myUserId, ITEMS_TABLE, id, { ...row, user_id: myUserId, reminder_sent_at: null, updated_at: new Date().toISOString() });
  return toItem(row);
}

export async function deletePersonalItem(id: string): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  await deleteDirect(myUserId, ITEMS_TABLE, id);
}

/** Marks a task done "for this cycle": a one-off task is simply done; a
 * recurring one advances due_at from today (see `nextRecurringDueAt`'s
 * own comment on why from today, not from the previous due_at), clears the
 * cron's reminder_sent_at so the next occurrence can remind again, and gets
 * a row in personal_task_completions recording it — kept alongside the
 * denormalized last_completed_at on the task itself for fast list display. */
export async function completePersonalTask(task: TaskItem): Promise<TaskItem> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const nowIso = new Date().toISOString();
  const recurring = isRecurringTask(task);
  const next: TaskItem = {
    ...task,
    lastCompletedAt: nowIso,
    dueAt: recurring ? nextRecurringDueAt(task.recurrenceDays as number, new Date(nowIso), task.dueAt) : task.dueAt,
  };
  if (recurring) rememberDueBeforeCompletion(task.id, nowIso, task.dueAt);
  await upsertDirect(myUserId, TASKS_TABLE, next.id, taskPayload(next, myUserId, recurring ? { reminder_sent_at: null } : undefined));
  await insertDirect(myUserId, COMPLETIONS_TABLE, { task_id: task.id, completed_at: nowIso }, { id: createTimeOrderedId(), task_id: task.id, user_id: myUserId, completed_at: nowIso });
  return next;
}
