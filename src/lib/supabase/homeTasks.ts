import { supabase } from "./client";
import { fetchPaged } from "./paged";
import { deleteDirect, deleteWhereDirect, updateDirect, upsertDirect } from "./directWrite";
import { getPartnerLink } from "./partner";
import { createTimeOrderedId } from "@/lib/sortableId";

export const HOME_REPEATS = ["daily", "weekdays", "weekly", "monthly", "quarterly", "twice-yearly"] as const;
export type HomeRepeat = (typeof HOME_REPEATS)[number];

/** A home or self-care task counted each month. Shared tasks are counted
 * for both partners, personal ones for their owner only. */
export interface HomeTask {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  shared: boolean;
  repeat: HomeRepeat;
  /** How many times it's done per period (2 = twice a day). */
  perPeriod: number;
  sortOrder: number;
  archived: boolean;
}

/** How many times one person did one task in one month (`YYYY-MM`). */
export interface HomeCount {
  taskId: string;
  personId: string;
  month: string;
  count: number;
}

export type NewHomeTask = Pick<HomeTask, "name" | "category" | "shared" | "repeat" | "perPeriod">;
export type HomeTaskPatch = Partial<Omit<HomeTask, "id" | "ownerId">>;

const TASKS = "home_tasks";
const COUNTS = "home_task_counts";

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user.id ?? null;
}

function isRepeat(v: unknown): v is HomeRepeat {
  return typeof v === "string" && (HOME_REPEATS as readonly string[]).includes(v);
}

function toTask(r: Record<string, unknown>): HomeTask | null {
  if (typeof r.id !== "string" || typeof r.owner_id !== "string" || typeof r.name !== "string" || !isRepeat(r.repeat)) return null;
  return {
    id: r.id,
    ownerId: r.owner_id,
    name: r.name,
    category: typeof r.category === "string" ? r.category : "",
    shared: r.is_shared === true,
    repeat: r.repeat,
    perPeriod: typeof r.per_period === "number" ? r.per_period : 1,
    sortOrder: typeof r.sort_order === "number" ? r.sort_order : 0,
    archived: r.is_archived === true,
  };
}

function toCount(r: Record<string, unknown>): HomeCount | null {
  const count = typeof r.count === "number" ? r.count : Number(r.count);
  if (typeof r.task_id !== "string" || typeof r.person_id !== "string" || typeof r.month !== "string" || !Number.isFinite(count)) return null;
  return { taskId: r.task_id, personId: r.person_id, month: r.month.slice(0, 7), count };
}

function taskRow(task: HomeTask): Record<string, unknown> {
  return {
    id: task.id,
    owner_id: task.ownerId,
    name: task.name,
    category: task.category,
    is_shared: task.shared,
    repeat: task.repeat,
    per_period: task.perPeriod,
    sort_order: task.sortOrder,
    is_archived: task.archived,
    updated_at: new Date().toISOString(),
  };
}

/** The count row's natural key, written the same way for its upsert and its
 * delete so an offline save-then-clear cancels out in the outbox. */
function countMatch(taskId: string, personId: string, month: string): Record<string, string> {
  return { month: `${month}-01`, person_id: personId, task_id: taskId };
}

function countKey(match: Record<string, string>): string {
  return Object.keys(match)
    .sort()
    .map((k) => `${k}=${match[k]}`)
    .join("&");
}

/** Every task and count the signed-in user can see (their own plus their
 * partner's shared ones; RLS scopes it), and who the partner is. */
export async function fetchHomeData(): Promise<{ tasks: HomeTask[]; counts: HomeCount[]; partnerId: string | null }> {
  if (!supabase) return { tasks: [], counts: [], partnerId: null };
  const client = supabase;
  const [taskRows, countRows, link] = await Promise.all([
    fetchPaged<Record<string, unknown>>((from, to) =>
      client.from(TASKS).select("id, owner_id, name, category, is_shared, repeat, per_period, sort_order, is_archived").order("sort_order").order("id").range(from, to),
    ),
    fetchPaged<Record<string, unknown>>((from, to) =>
      client.from(COUNTS).select("task_id, person_id, month, count").order("month").order("task_id").order("person_id").range(from, to),
    ),
    getPartnerLink(),
  ]);
  return {
    tasks: taskRows.map(toTask).filter((t): t is HomeTask => t !== null),
    counts: countRows.map(toCount).filter((c): c is HomeCount => c !== null),
    partnerId: link?.partnerId ?? null,
  };
}

export async function createHomeTask(input: NewHomeTask, sortOrder: number): Promise<HomeTask> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const task: HomeTask = { id: createTimeOrderedId(), ownerId: myUserId, ...input, name: input.name.trim(), category: input.category.trim(), sortOrder, archived: false };
  await upsertDirect(myUserId, TASKS, task.id, taskRow(task));
  return task;
}

/** Sent as an update, since a shared task may be the partner's row. */
export async function updateHomeTask(task: HomeTask): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  await updateDirect(myUserId, TASKS, task.id, taskRow(task));
}

/** Deletes a task and, through the foreign key, its counts. */
export async function deleteHomeTask(id: string): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  await deleteDirect(myUserId, TASKS, id);
}

export async function saveHomeCount(count: HomeCount): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  const match = countMatch(count.taskId, count.personId, count.month);
  await upsertDirect(myUserId, COUNTS, countKey(match), { ...match, count: count.count, updated_at: new Date().toISOString() });
}

export async function clearHomeCount(taskId: string, personId: string, month: string): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  await deleteWhereDirect(myUserId, COUNTS, countMatch(taskId, personId, month));
}
