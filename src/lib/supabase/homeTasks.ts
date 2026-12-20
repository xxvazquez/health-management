import { supabase } from "./client";
import { fetchPaged } from "./paged";
import { deleteDirect, deleteWhereDirect, insertDirect, updateDirect, upsertDirect } from "./directWrite";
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
  /** The small line under it on the printed sheet. */
  note?: string;
  /** Weekdays it's on (0 = Monday); the others are crossed out on daily sheets. Empty = every day. */
  days?: number[];
  /** The printed page it goes on; its category when empty. */
  page?: string;
  /** The heading it sits under on that page. */
  section?: string;
  /** Its picture on the printed sheet: a `customIcons` key. */
  icon?: string | null;
  /** On the printed sheet only: never listed or counted in Home (its
   * record lives elsewhere, such as Log → Supplements). */
  printOnly?: boolean;
}

/** The person id for something you both did together: stored as a null
 * `person_id`, counted once for each of you. */
export const BOTH = "both";

/** How many times one person did one task in one month (`YYYY-MM`): the
 * sum of that month's entries. */
export interface HomeCount {
  taskId: string;
  personId: string;
  month: string;
  count: number;
}

/** One logged batch: `amount` times `personId` did a task, counted toward
 * `month` (`YYYY-MM`), logged by `addedBy` at `createdAt`. */
export interface HomeEntry {
  id: string;
  taskId: string;
  personId: string;
  month: string;
  amount: number;
  addedBy: string;
  createdAt: string;
}

export type NewHomeTask = Pick<HomeTask, "name" | "category" | "shared" | "repeat" | "perPeriod" | "note" | "days" | "page" | "section" | "icon" | "printOnly">;
export type HomeTaskPatch = Partial<Omit<HomeTask, "id" | "ownerId">>;

const TASKS = "home_tasks";
const ENTRIES = "home_task_entries";
const PAGES = "home_sheet_pages";

/** A shared printed page's picture and write-in rows, kept for the household. */
export interface HomeSheetPageRow {
  id: string;
  ownerId: string;
  kind: string;
  name: string;
  icon: string | null;
  writeIn: number;
  updatedAt: string;
}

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
    note: typeof r.note === "string" ? r.note : "",
    days: Array.isArray(r.days) ? r.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6) : [],
    page: typeof r.page === "string" ? r.page : "",
    section: typeof r.section === "string" ? r.section : "",
    icon: typeof r.icon === "string" && r.icon ? r.icon : null,
    printOnly: r.print_only === true,
  };
}

function toPage(r: Record<string, unknown>): HomeSheetPageRow | null {
  if (typeof r.id !== "string" || typeof r.owner_id !== "string" || typeof r.kind !== "string" || typeof r.name !== "string" || typeof r.updated_at !== "string") return null;
  return {
    id: r.id,
    ownerId: r.owner_id,
    kind: r.kind,
    name: r.name,
    icon: typeof r.icon === "string" && r.icon ? r.icon : null,
    writeIn: typeof r.write_in === "number" ? r.write_in : 0,
    updatedAt: r.updated_at,
  };
}

function toEntry(r: Record<string, unknown>): HomeEntry | null {
  const amount = typeof r.amount === "number" ? r.amount : Number(r.amount);
  if (
    typeof r.id !== "string" ||
    typeof r.task_id !== "string" ||
    (typeof r.person_id !== "string" && r.person_id !== null) ||
    typeof r.month !== "string" ||
    typeof r.added_by !== "string" ||
    typeof r.created_at !== "string" ||
    !Number.isFinite(amount)
  )
    return null;
  return { id: r.id, taskId: r.task_id, personId: typeof r.person_id === "string" ? r.person_id : BOTH, month: r.month.slice(0, 7), amount, addedBy: r.added_by, createdAt: r.created_at };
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
    note: (task.note ?? "").trim(),
    days: task.days && task.days.length < 7 ? task.days : [],
    page: (task.page ?? "").trim(),
    section: (task.section ?? "").trim(),
    icon: task.icon ?? null,
    print_only: task.printOnly === true,
    updated_at: new Date().toISOString(),
  };
}

/** Every task and entry the signed-in user can see (their own plus their
 * partner's shared ones; RLS scopes it), and who the partner is. */
export async function fetchHomeData(): Promise<{ tasks: HomeTask[]; entries: HomeEntry[]; pages: HomeSheetPageRow[]; partnerId: string | null }> {
  if (!supabase) return { tasks: [], entries: [], pages: [], partnerId: null };
  const client = supabase;
  const [taskRows, entryRows, pageRows, link] = await Promise.all([
    fetchPaged<Record<string, unknown>>((from, to) =>
      client.from(TASKS).select("id, owner_id, name, category, is_shared, repeat, per_period, sort_order, is_archived, note, days, page, section, icon, print_only").order("sort_order").order("id").range(from, to),
    ),
    fetchPaged<Record<string, unknown>>((from, to) =>
      client.from(ENTRIES).select("id, task_id, person_id, month, amount, added_by, created_at").order("created_at").order("id").range(from, to),
    ),
    fetchPaged<Record<string, unknown>>((from, to) => client.from(PAGES).select("id, owner_id, kind, name, icon, write_in, updated_at").order("id").range(from, to)),
    getPartnerLink(),
  ]);
  return {
    tasks: taskRows.map(toTask).filter((t): t is HomeTask => t !== null),
    entries: entryRows.map(toEntry).filter((e): e is HomeEntry => e !== null),
    pages: pageRows.map(toPage).filter((p): p is HomeSheetPageRow => p !== null),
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

/** Deletes a task and, through the foreign key, its entries. */
export async function deleteHomeTask(id: string): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  await deleteDirect(myUserId, TASKS, id);
}

/** A new entry logged by the signed-in user, not yet saved. */
export function newHomeEntry(myUserId: string, taskId: string, personId: string, month: string, amount: number): HomeEntry {
  return { id: createTimeOrderedId(), taskId, personId, month, amount, addedBy: myUserId, createdAt: new Date().toISOString() };
}

/** Entries are write-once; keyed by id so an offline add-then-delete
 * cancels in the outbox. */
export async function addHomeEntry(entry: HomeEntry): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  await insertDirect(myUserId, ENTRIES, { id: entry.id }, {
    id: entry.id,
    task_id: entry.taskId,
    person_id: entry.personId === BOTH ? null : entry.personId,
    month: `${entry.month}-01`,
    amount: entry.amount,
    added_by: entry.addedBy,
    created_at: entry.createdAt,
  });
}

export async function deleteHomeEntry(id: string): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  await deleteWhereDirect(myUserId, ENTRIES, { id });
}

function pageRow(page: HomeSheetPageRow): Record<string, unknown> {
  return { id: page.id, owner_id: page.ownerId, kind: page.kind, name: page.name.trim(), icon: page.icon, write_in: page.writeIn, updated_at: page.updatedAt };
}

/** A new shared page row owned by the signed-in user, not yet saved. */
export async function newHomeSheetPage(kind: string, name: string): Promise<HomeSheetPageRow> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  return { id: createTimeOrderedId(), ownerId: myUserId, kind, name, icon: null, writeIn: 0, updatedAt: new Date().toISOString() };
}

/** Saves a shared page: an update when the row exists (it may be the
 * partner's), an insert of your own otherwise. */
export async function saveHomeSheetPage(page: HomeSheetPageRow, exists: boolean): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  if (exists) await updateDirect(myUserId, PAGES, page.id, pageRow(page));
  else await upsertDirect(myUserId, PAGES, page.id, pageRow(page));
}

export async function deleteHomeSheetPage(id: string): Promise<void> {
  const myUserId = await currentUserId();
  if (!myUserId) throw new Error("Sign in first.");
  await deleteDirect(myUserId, PAGES, id);
}
