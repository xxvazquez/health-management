import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./client";
import { fetchPaged } from "./paged";
import {
  putItemInternal,
  deleteItemLocalInternal,
  putLogInternal,
  deleteLogByIdInternal,
  updateLogMealTagInternal,
  updateLogTimeInternal,
  toggleDailyLogInternal,
  incrementDailyLogInternal,
  setDailyDurationInternal,
  decrementDailyLogInternal,
  decrementDailyLogForMealInternal,
  putDiaryEntryInternal,
  setDiaryNoteInternal,
  putCategoryInternal,
  deleteCategoryLocalInternal,
  putItem,
  putStoolLogInternal,
  deleteStoolLogByIdInternal,
  updateStoolLogTimeInternal,
  putWorkoutLogInternal,
  deleteWorkoutLogByIdInternal,
  putPeriodLogInternal,
  deletePeriodLogByIdInternal,
  replaceAllDataInternal,
  enqueueOutboxInternal,
  withDataLock,
  getAllItems,
  getAllLogs,
  getItem,
  getItemIdentitiesWithHistory,
  hasOutboxEntriesSinceInternal,
  getDeadLetterOutboxEntries,
  deleteOutboxEntryById,
  getAllOutboxEntries,
  updateOutboxEntry,
  type NewOutboxEntry,
  type OutboxOperation,
  type OutboxEntry,
} from "@/lib/db/indexedDb";
import { drainOutbox, retryOutboxEntry } from "./outbox";
import { PAPER_DAYS_TABLE } from "./supplementPaperDays";
import { createTimeOrderedId } from "@/lib/sortableId";
import type { RawDiaryEntry, RawLog, RawItem, RawWorkoutLog, RawCategory, RawStoolLog, RawPeriodLog, HygieneOption, StoolAmount, StoolPieceAmount, StoolSize, WorkoutUnit, PeriodIntensity } from "@/lib/types";
import type { ItemType } from "@/taxonomy/categories";
import { normalizeName } from "@/taxonomy/normalizeName";

/** App-internal `ItemType` -> the table-name/db `item_type` value. Only
 * "outcome" differs (tables/rows say "symptom", matching the Log page's
 * own label) — everything else is spelled the same both places. */
const DB_TYPE: Record<ItemType, string> = { food: "food", supplement: "supplement", outcome: "symptom", habit: "habit", workout: "workout" };
const ITEM_TABLE: Record<ItemType, string> = {
  food: "food_items",
  supplement: "supplement_items",
  outcome: "symptom_items",
  habit: "habit_items",
  workout: "workout_items",
};
// Workout logging stays on its own workout_logs/RawWorkoutLog path (weight per set,
// several entries a day) rather than the generic increment/toggle/duration
// *AndSync functions below — "workout" is only ever looked up here to keep
// this dict exhaustive over ItemType; nothing actually calls a generic log
// function with itemType "workout".
const LOG_TABLE: Record<ItemType, string> = {
  food: "food_logs",
  supplement: "supplement_logs",
  outcome: "symptom_logs",
  habit: "habit_logs",
  workout: "workout_logs",
};
const DIARY_TABLE: Record<ItemType, string> = {
  food: "food_diary",
  supplement: "supplement_diary",
  outcome: "symptom_diary",
  habit: "habit_diary",
  workout: "workout_diary",
};

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user.id ?? null;
}

// ---------------------------------------------------------------------------
// Supabase row shaping — unchanged from the pre-outbox pushX functions,
// just extracted so both the enqueue side (below) and any other caller can
// build the exact same payload shape.
// ---------------------------------------------------------------------------

// Only supplement_items and habit_items actually have a reminder_time
// column (see schema.sql) — food_items/symptom_items/workout_items don't,
// and sending the key for those would make Supabase reject the whole
// upsert (unknown column), not just ignore it. Deliberately never includes
// reminder_last_sent_date either way — that column is cron-only
// bookkeeping, and if a generic edit (rename/archive/category) echoed it
// back from a possibly-stale local cache, it could revert a fresher stamp
// the cron already wrote server-side. Only setItemReminderTimeAndSync
// below ever touches that column, and it does so deliberately, not by
// echoing a cached value. See its own doc comment.
const TYPES_WITH_REMINDERS = new Set<ItemType>(["supplement", "habit"]);

function buildItemRow(item: RawItem, userId: string): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: item.identity,
    user_id: userId,
    name: item.rawName,
    category_id: item.categoryId,
    item_type: DB_TYPE[item.itemType],
    is_archived: item.isArchived,
    created_date: item.createdDate,
  };
  if (TYPES_WITH_REMINDERS.has(item.itemType)) row.reminder_time = item.reminderTime;
  if (item.itemType === "workout") row.unit = item.unit ?? "kg";
  return row;
}

function buildLogRow(log: RawLog, userId: string): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: log.identity,
    user_id: userId,
    item_id: log.itemIdentity,
    date: log.date,
    value: log.value,
    updated_at: log.updatedAt,
  };
  // meal_tag doubles as Food's meal and Supplements' time-of-day tag (see
  // TABS' own comment in log/page.tsx) — both food_logs and
  // supplement_logs have the column; symptom_logs/habit_logs don't, and
  // sending it there would make Supabase reject the whole upsert.
  if (log.itemType === "food" || log.itemType === "supplement") row.meal_tag = log.mealTag;
  if (log.itemType === "food") row.product_id = log.productId;
  return row;
}

function buildDiaryRow(entry: RawDiaryEntry, userId: string): Record<string, unknown> {
  return {
    id: entry.identity,
    user_id: userId,
    item_id: entry.itemIdentity,
    date: entry.date,
    content: entry.content,
    title: entry.title,
    updated_at: entry.updatedAt,
  };
}

function buildCategoryRow(entry: RawCategory, userId: string): Record<string, unknown> {
  const row: Record<string, unknown> = { id: entry.id, user_id: userId, item_type: DB_TYPE[entry.itemType], name: entry.name, icon: entry.icon, color: entry.color };
  // Only sent once a category has been ordered, so accounts that haven't
  // added the column yet keep syncing.
  if (entry.sortOrder != null) row.sort_order = entry.sortOrder;
  return row;
}

function buildStoolLogRow(log: RawStoolLog, userId: string): Record<string, unknown> {
  return {
    id: log.id,
    user_id: userId,
    date: log.date,
    logged_at: log.loggedAt,
    bristol_scores: log.bristolScores,
    color: log.color,
    floatation: log.floatation,
    amount: log.amount,
    piece_amount: log.pieceAmount ?? null,
    size: log.size,
    characteristics: log.characteristics,
    hygiene: log.hygiene,
    symptoms: log.symptoms,
    time_on_toilet_minutes: log.timeOnToiletMinutes,
    note: log.note,
    updated_at: log.updatedAt,
  };
}

/** workout_logs stores a real FK to workout_items (item_id), but the rest of the
 * app still treats a RawWorkoutLog's `exercise` as a plain display name (see the
 * decision in workoutItemIdByName-style lookups elsewhere) — resolving name
 * -> id is confined to this push boundary so nothing else has to change. */
async function buildWorkoutLogRow(log: RawWorkoutLog, userId: string): Promise<Record<string, unknown>> {
  const items = await getAllItems();
  const match = items.find((item) => item.itemType === "workout" && normalizeName(item.rawName) === normalizeName(log.exercise));
  if (!match) throw new Error(`No workout item found for exercise "${log.exercise}" — add it in Settings before logging.`);
  return {
    id: log.id,
    user_id: userId,
    date: log.date,
    item_id: match.identity,
    weight_kg: log.weightKg,
    updated_at: new Date(log.updatedAt).toISOString(),
  };
}

function buildPeriodLogRow(log: RawPeriodLog, userId: string): Record<string, unknown> {
  return {
    id: log.id,
    user_id: userId,
    date: log.date,
    intensity: log.intensity,
    collection_methods: log.collectionMethods,
    updated_at: new Date(log.updatedAt).toISOString(),
  };
}

function logEnqueue(log: RawLog, userId: string, op: OutboxOperation): NewOutboxEntry {
  const table = LOG_TABLE[log.itemType];
  return {
    userId,
    table,
    op,
    payload: op === "upsert" ? buildLogRow(log, userId) : { id: log.identity },
    dedupeKey: `${table}:${log.identity}`,
  };
}

// ---------------------------------------------------------------------------
// Mutation + outbox enqueue — each of these is ONE atomic operation under
// withDataLock: the local IndexedDB write and the outbox entry that
// represents it to Supabase either both happen, or (if the lock is
// currently held by a destructive cloud pull) both wait for that pull to
// finish first. This is what keeps "the record exists locally" and "the
// record is queued to sync" from ever being separated by a pull — see
// indexedDb.ts's withDataLock doc comment and pullFromCloud below.
//
// No-ops the enqueue (but still performs the local write) when signed out
// or Supabase isn't configured — same as the old pushX functions' guard.
// ---------------------------------------------------------------------------

export function putItemAndSync(item: RawItem): Promise<void> {
  return withDataLock(async () => {
    await putItemInternal(item);
    const userId = await currentUserId();
    if (!userId) return;
    const table = ITEM_TABLE[item.itemType];
    await enqueueOutboxInternal({ userId, table, op: "upsert", payload: buildItemRow(item, userId), dedupeKey: `${table}:${item.identity}` });
  });
}

/** Hard-deletes an item with no logged history — unlike archiving, this
 * actually removes the row. Every `*_logs`/`*_diary` table's FK to its item
 * table is `on delete restrict`, so deleting an item with any history
 * would be rejected by Supabase — callers should already have checked
 * `getItemIdentitiesWithHistory()` before offering Delete at all, but that
 * check happens against whatever React state was last loaded, which can go
 * stale (another tab/device logs something for this item in the meantime).
 * This re-verifies freshly, from inside the lock, and throws rather than
 * proceeding if it's now out of date — otherwise the item would vanish
 * locally while its logs are silently orphaned until the next pull
 * restores it (and the delete permanently dead-letters server-side). */
export function deleteItemAndSync(identity: string, itemType: ItemType): Promise<void> {
  return withDataLock(async () => {
    const withHistory = await getItemIdentitiesWithHistory();
    if (withHistory.has(identity)) {
      throw new Error("This item has been logged since it was last checked, so it can no longer be deleted — archive it instead.");
    }
    await deleteItemLocalInternal(identity);
    const userId = await currentUserId();
    if (!userId) return;
    const table = ITEM_TABLE[itemType];
    await enqueueOutboxInternal({ userId, table, op: "delete", payload: { id: identity }, dedupeKey: `${table}:${identity}` });
  });
}

/** The one place reminder_time changes — also resets the server's
 * reminder_last_sent_date dedupe stamp, since a new (or cleared) schedule
 * invalidates whatever the cron already resolved under the old one. Uses
 * its own dedupeKey (`${table}:${id}:reminder`), distinct from the item's
 * own `${table}:${id}` — sharing the item's key would let a later unrelated
 * edit (rename, etc.) coalesce into and silently drop this reset before it
 * ever reached the server; see the doc comment on buildItemRow and the
 * plan this shipped with for the full reasoning. The drain still sends
 * both in order, since it orders writes per row, not per key (outbox.ts). */
export function setItemReminderTimeAndSync(item: RawItem, time: string | null): Promise<void> {
  return withDataLock(async () => {
    const updated = { ...item, reminderTime: time };
    await putItemInternal(updated);
    const userId = await currentUserId();
    if (!userId) return;
    const table = ITEM_TABLE[item.itemType];
    const payload = { ...buildItemRow(updated, userId), reminder_last_sent_date: null };
    await enqueueOutboxInternal({ userId, table, op: "upsert", payload, dedupeKey: `${table}:${item.identity}:reminder` });
  });
}

export function incrementDailyLogAndSync(
  itemIdentity: string,
  itemType: ItemType,
  date: string,
  mealTag: string | null = null,
  productId: string | null = null,
): Promise<RawLog> {
  return withDataLock(async () => {
    const log = await incrementDailyLogInternal(itemIdentity, itemType, date, mealTag, productId);
    const userId = await currentUserId();
    if (userId) await enqueueOutboxInternal(logEnqueue(log, userId, "upsert"));
    return log;
  });
}

export function toggleDailyLogAndSync(
  itemIdentity: string,
  itemType: ItemType,
  date: string,
): Promise<{ logged: boolean; added: RawLog | null; removed: RawLog[] }> {
  return withDataLock(async () => {
    const result = await toggleDailyLogInternal(itemIdentity, itemType, date);
    const userId = await currentUserId();
    if (userId) {
      if (result.added) await enqueueOutboxInternal(logEnqueue(result.added, userId, "upsert"));
      for (const removed of result.removed) await enqueueOutboxInternal(logEnqueue(removed, userId, "delete"));
    }
    return result;
  });
}

export function setDailyDurationAndSync(
  itemIdentity: string,
  itemType: ItemType,
  date: string,
  totalMinutes: number,
): Promise<{ log: RawLog; created: boolean }> {
  return withDataLock(async () => {
    const result = await setDailyDurationInternal(itemIdentity, itemType, date, totalMinutes);
    const userId = await currentUserId();
    if (userId) await enqueueOutboxInternal(logEnqueue(result.log, userId, "upsert"));
    return result;
  });
}

/**
 * Saves a Paper log period in one operation: a `supplement_logs` dose for
 * each `doses` entry and a `supplement_paper_days` row for each supplement
 * and day in `days`. A supplement that already has a record on a day gets
 * neither: that record is never added to or replaced, and keeps its own
 * time. A paper dose has a date but no time of day; the column needs a
 * value, so it holds the start of the day, which nothing reads as a time.
 * Returns the doses written.
 */
export function savePaperLogAndSync(doses: { itemIdentity: string; date: string }[], days: { itemIdentity: string; date: string }[]): Promise<RawLog[]> {
  return withDataLock(async () => {
    const userId = await currentUserId();
    if (!userId) throw new Error("Sign in to save your paper log.");
    const existing = new Set(
      (await getAllLogs()).filter((l) => l.itemType === "supplement").map((l) => `${l.itemIdentity}|${l.date}`),
    );
    const alreadyLogged = new Set(existing);
    const written: RawLog[] = [];
    for (const { itemIdentity, date } of doses) {
      const key = `${itemIdentity}|${date}`;
      if (existing.has(key)) continue;
      existing.add(key);
      const [y, m, d] = date.split("-").map(Number);
      const log: RawLog = {
        identity: createTimeOrderedId(),
        itemIdentity,
        itemType: "supplement",
        date,
        value: 1,
        updatedAt: new Date(y, m - 1, d).toISOString(),
        mealTag: null,
        productId: null,
      };
      await putLogInternal(log);
      await enqueueOutboxInternal(logEnqueue(log, userId, "upsert"));
      written.push(log);
    }
    for (const { itemIdentity, date } of days) {
      if (alreadyLogged.has(`${itemIdentity}|${date}`)) continue;
      await enqueueOutboxInternal({
        userId,
        table: PAPER_DAYS_TABLE,
        op: "insert",
        payload: { user_id: userId, item_id: itemIdentity, date },
        dedupeKey: `${PAPER_DAYS_TABLE}:${itemIdentity}:${date}`,
      });
    }
    return written;
  });
}

export function decrementDailyLogAndSync(itemIdentity: string, date: string): Promise<RawLog | null> {
  return withDataLock(async () => {
    const removed = await decrementDailyLogInternal(itemIdentity, date);
    if (removed) {
      const userId = await currentUserId();
      if (userId) await enqueueOutboxInternal(logEnqueue(removed, userId, "delete"));
    }
    return removed;
  });
}

export function decrementDailyLogForMealAndSync(itemIdentity: string, date: string, mealTag: string | null): Promise<RawLog | null> {
  return withDataLock(async () => {
    const removed = await decrementDailyLogForMealInternal(itemIdentity, date, mealTag);
    if (removed) {
      const userId = await currentUserId();
      if (userId) await enqueueOutboxInternal(logEnqueue(removed, userId, "delete"));
    }
    return removed;
  });
}

/**
 * Puts one item's logs for a day back to how they were before a tap, in one
 * operation: `plan` reads the day's current rows and says which to write and
 * which to delete. Restored rows keep their own id and time.
 */
export function restoreDayLogsAndSync(
  itemIdentity: string,
  itemType: ItemType,
  date: string,
  plan: (current: RawLog[]) => { put: RawLog[]; remove: RawLog[] },
): Promise<void> {
  return withDataLock(async () => {
    const current = (await getAllLogs()).filter((l) => l.itemType === itemType && l.itemIdentity === itemIdentity && l.date === date);
    const { put, remove } = plan(current);
    const userId = await currentUserId();
    for (const log of put) {
      await putLogInternal(log);
      if (userId) await enqueueOutboxInternal(logEnqueue(log, userId, "upsert"));
    }
    for (const log of remove) {
      await deleteLogByIdInternal(log.identity);
      if (userId) await enqueueOutboxInternal(logEnqueue(log, userId, "delete"));
    }
  });
}

/** Deletes one specific log entry by its own identity. `itemType` is
 * needed (not derivable from the id alone once the row is already gone
 * locally) to know which Supabase table the delete belongs to. */
export function deleteLogByIdAndSync(identity: string, itemType: ItemType): Promise<void> {
  return withDataLock(async () => {
    await deleteLogByIdInternal(identity);
    const userId = await currentUserId();
    if (!userId) return;
    const table = LOG_TABLE[itemType];
    await enqueueOutboxInternal({ userId, table, op: "delete", payload: { id: identity }, dedupeKey: `${table}:${identity}` });
  });
}

export function updateLogMealTagAndSync(identity: string, mealTag: string | null): Promise<RawLog | null> {
  return withDataLock(async () => {
    const updated = await updateLogMealTagInternal(identity, mealTag);
    if (updated) {
      const userId = await currentUserId();
      if (userId) await enqueueOutboxInternal(logEnqueue(updated, userId, "upsert"));
    }
    return updated;
  });
}

export function updateLogTimeAndSync(identity: string, updatedAt: string): Promise<RawLog | null> {
  return withDataLock(async () => {
    const updated = await updateLogTimeInternal(identity, updatedAt);
    if (updated) {
      const userId = await currentUserId();
      if (userId) await enqueueOutboxInternal(logEnqueue(updated, userId, "upsert"));
    }
    return updated;
  });
}

export function setDiaryNoteAndSync(itemIdentity: string, itemType: ItemType, date: string, content: string | null): Promise<RawDiaryEntry> {
  return withDataLock(async () => {
    const entry = await setDiaryNoteInternal(itemIdentity, itemType, date, content);
    const userId = await currentUserId();
    if (userId) {
      const table = DIARY_TABLE[itemType];
      await enqueueOutboxInternal({ userId, table, op: "upsert", payload: buildDiaryRow(entry, userId), dedupeKey: `${table}:${entry.identity}` });
    }
    return entry;
  });
}

export function putCategoryAndSync(entry: RawCategory): Promise<void> {
  return withDataLock(async () => {
    await putCategoryInternal(entry);
    const userId = await currentUserId();
    if (userId) await enqueueOutboxInternal({ userId, table: "categories", op: "upsert", payload: buildCategoryRow(entry, userId), dedupeKey: `categories:${entry.id}` });
  });
}

export function deleteCategoryAndSync(id: string): Promise<void> {
  return withDataLock(async () => {
    await deleteCategoryLocalInternal(id);
    const userId = await currentUserId();
    if (userId) await enqueueOutboxInternal({ userId, table: "categories", op: "delete", payload: { id }, dedupeKey: `categories:${id}` });
  });
}

export function putStoolLogAndSync(log: RawStoolLog): Promise<void> {
  return withDataLock(async () => {
    await putStoolLogInternal(log);
    const userId = await currentUserId();
    if (userId) await enqueueOutboxInternal({ userId, table: "stool_logs", op: "upsert", payload: buildStoolLogRow(log, userId), dedupeKey: `stool_logs:${log.id}` });
  });
}

export function deleteStoolLogByIdAndSync(id: string): Promise<void> {
  return withDataLock(async () => {
    await deleteStoolLogByIdInternal(id);
    const userId = await currentUserId();
    if (userId) await enqueueOutboxInternal({ userId, table: "stool_logs", op: "delete", payload: { id }, dedupeKey: `stool_logs:${id}` });
  });
}

export function updateStoolLogTimeAndSync(id: string, loggedAt: string): Promise<RawStoolLog | null> {
  return withDataLock(async () => {
    const updated = await updateStoolLogTimeInternal(id, loggedAt);
    if (updated) {
      const userId = await currentUserId();
      if (userId) await enqueueOutboxInternal({ userId, table: "stool_logs", op: "upsert", payload: buildStoolLogRow(updated, userId), dedupeKey: `stool_logs:${id}` });
    }
    return updated;
  });
}

export function putWorkoutLogAndSync(log: RawWorkoutLog): Promise<void> {
  return withDataLock(async () => {
    await putWorkoutLogInternal(log);
    const userId = await currentUserId();
    if (userId) await enqueueOutboxInternal({ userId, table: "workout_logs", op: "upsert", payload: await buildWorkoutLogRow(log, userId), dedupeKey: `workout_logs:${log.id}` });
  });
}

/** The single call site for both the local delete and the sync side of
 * removing a workout log. */
export function deleteWorkoutLogAndSync(id: string): Promise<void> {
  return withDataLock(async () => {
    await deleteWorkoutLogByIdInternal(id);
    const userId = await currentUserId();
    if (userId) await enqueueOutboxInternal({ userId, table: "workout_logs", op: "delete", payload: { id }, dedupeKey: `workout_logs:${id}` });
  });
}

/** Caller (the Cycle Tracker) is responsible for the "at most one row per
 * date" invariant — reusing that date's existing `id` when one already
 * exists, generating a fresh one otherwise — same division of labor as
 * putStoolLogAndSync/putWorkoutLogAndSync, where the id always comes in
 * already decided. */
export function putPeriodLogAndSync(log: RawPeriodLog): Promise<void> {
  return withDataLock(async () => {
    await putPeriodLogInternal(log);
    const userId = await currentUserId();
    if (userId) await enqueueOutboxInternal({ userId, table: "period_logs", op: "upsert", payload: buildPeriodLogRow(log, userId), dedupeKey: `period_logs:${log.id}` });
  });
}

export function deletePeriodLogAndSync(id: string): Promise<void> {
  return withDataLock(async () => {
    await deletePeriodLogByIdInternal(id);
    const userId = await currentUserId();
    if (userId) await enqueueOutboxInternal({ userId, table: "period_logs", op: "delete", payload: { id }, dedupeKey: `period_logs:${id}` });
  });
}

interface ItemRow {
  id: string;
  name: string;
  category_id: string | null;
  is_archived: boolean | null;
  created_date: string | null;
  reminder_time: string | null;
  /** workout_items only — absent (not just null) from the other four
   * *_items tables, since the column doesn't exist there. */
  unit?: WorkoutUnit | null;
}

interface LogRow {
  id: string;
  item_id: string;
  date: string;
  value: number | null;
  meal_tag?: string | null;
  /** food_logs only — absent from the other *_logs tables. */
  product_id?: string | null;
  updated_at: string | null;
}

interface DiaryRow {
  id: string;
  item_id: string;
  date: string;
  content: string | null;
  title: string | null;
  updated_at: string | null;
}

interface CategoryRow {
  id: string;
  item_type: string;
  name: string;
  icon: string | null;
  color: string | null;
  sort_order?: number | null;
}

interface StoolLogRow {
  id: string;
  date: string;
  logged_at: string;
  bristol_scores: number[] | null;
  color: string | null;
  floatation: string | null;
  amount?: string | null;
  piece_amount?: string | null;
  size?: string | null;
  characteristics: string[] | null;
  hygiene: string[] | null;
  symptoms: string[] | null;
  time_on_toilet_minutes: number | null;
  note: string | null;
  updated_at: string | null;
}

interface WorkoutLogRow {
  id: string;
  date: string;
  item_id: string;
  weight_kg: number;
  updated_at: string;
}

interface PeriodLogRow {
  id: string;
  date: string;
  intensity: PeriodIntensity;
  collection_methods: string[] | null;
  updated_at: string;
}

// Columns a row must carry as real strings to be cached at all. A row
// missing one (a malformed server row, or a damaged outbox payload) would
// either throw partway through the destructive repopulate — leaving a
// half-filled cache — or be stored as a record with `undefined` fields, so
// it's skipped instead. The row itself is never touched: Supabase keeps it,
// and a pull after the data is fixed picks it up.
const REQUIRED_COLUMNS: Record<string, string[]> = {
  categories: ["id", "item_type", "name"],
  stool_logs: ["id", "date", "logged_at"],
  workout_logs: ["id", "item_id", "date"],
  period_logs: ["id", "date"],
  ...Object.fromEntries(Object.values(ITEM_TABLE).map((table) => [table, ["id", "name"]])),
  ...Object.fromEntries(Object.values(LOG_TABLE).filter((table) => table !== "workout_logs").map((table) => [table, ["id", "item_id", "date"]])),
  ...Object.fromEntries(Object.values(DIARY_TABLE).map((table) => [table, ["id", "item_id", "date"]])),
};

function hasRequiredColumns(table: string, row: unknown): boolean {
  if (!row || typeof row !== "object") return false;
  const record = row as Record<string, unknown>;
  return (REQUIRED_COLUMNS[table] ?? ["id"]).every((column) => typeof record[column] === "string" && record[column] !== "");
}

/** Reads an entire table for the signed-in user via `fetchPaged`, ordered
 * by `id` so no row is skipped or repeated between pages.
 *
 * Explicitly filters `.eq("user_id", userId)` rather than trusting Supabase
 * row-level security alone to scope every row to the signed-in user: RLS is
 * still the real enforcement boundary (this app's anon key has no way to
 * bypass it), but a table whose RLS policy is missing, disabled, or
 * mis-scoped on the live project would otherwise hand back every user's
 * rows with no client-side check to catch it. This filter makes the query
 * itself scoped, so this app can never display another account's rows
 * through this path even if a table's RLS is ever wrong. */
async function fetchAllRows<T>(client: SupabaseClient, table: string, userId: string): Promise<T[]> {
  const rows = await fetchPaged<T>((from, to) => client.from(table).select("*").eq("user_id", userId).order("id").range(from, to));
  return rows.filter((row) => {
    if (hasRequiredColumns(table, row)) return true;
    console.warn(`Skipping a malformed ${table} row while syncing`);
    return false;
  });
}

const ITEM_TYPES: ItemType[] = ["food", "supplement", "outcome", "habit"];

// ---------------------------------------------------------------------------
// Initial-pull gate
// ---------------------------------------------------------------------------
// Tracks whether pullFromCloud has successfully installed at least one
// snapshot for the CURRENTLY signed-in user since this tab last saw a
// sign-in for them. Exists for one reason: anything that decides "no rows
// exist yet for this type, materialize the built-in defaults" (
// categoryResolution.ts's ensureCategoryId/ensureDefaultWorkoutItems) reads
// local IndexedDB directly — and if that read happens to run before the
// FIRST pull of a fresh session has installed the user's real, already-
// synced categories/items, it sees an empty cache and concludes "nothing
// here yet", seeding a full duplicate default set under brand-new ids. Each
// of those then permanently dead-letters against Supabase's own name
// uniqueness constraint (23505), and any item that got filed under one of
// them fails right along with it (23503, its category was never actually
// created). This is NOT the same race `categorySeedQueue`/`workoutSeedQueue`
// already close (two ensureCategoryId calls overlapping IN THE SAME TAB) —
// this is "ran once, but before the pull that would have shown it wasn't
// actually empty" — which is far more likely right after a fresh cold
// start (a reload, a new tab, the service worker forcing a reload after a
// deploy) than in an already-warm session that's had a pull land already.
let initialPullState: { userId: string; done: boolean; promise: Promise<void>; resolve: () => void } | null = null;

function ensurePullState(userId: string) {
  if (initialPullState && initialPullState.userId === userId) return initialPullState;
  let resolve!: () => void;
  const promise = new Promise<void>((res) => (resolve = res));
  initialPullState = { userId, done: false, promise, resolve };
  return initialPullState;
}

/** Resolves once this tab has confirmed there's nothing to wait for — no
 * session at all, so there's no cloud data that could be missed — or the
 * signed-in user's first pull this session has finished installing. Called
 * by ensureCategoryId/ensureDefaultWorkoutItems before they ever decide "no
 * rows yet, seed the defaults" — see the comment above `initialPullState`.
 * Never resolves the FIRST time until pullFromCloud actually finishes
 * (successfully or by giving up after MAX_PULL_ATTEMPTS — either way,
 * `markInitialPullDone` below runs in every code path that returns), so a
 * user with no network at all isn't stuck forever: it just proceeds with
 * whatever pullFromCloud managed to leave in the local cache. */
export async function waitForInitialPull(): Promise<void> {
  if (!supabase) return;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return;
  const state = ensurePullState(session.user.id);
  if (state.done) return;
  await state.promise;
}

/** Marks this user's initial-pull gate open — called once pullFromCloud has
 * done everything it's going to do for this call, whether or not it
 * actually managed to install a fresh snapshot (see pullFromCloud's own
 * comment on giving up after MAX_PULL_ATTEMPTS). A pull that never
 * completes at all (offline, no session) must not leave
 * ensureCategoryId/ensureDefaultWorkoutItems waiting forever — they're
 * still allowed to seed defaults from whatever's already cached locally in
 * that case, same as before this gate existed. */
function markInitialPullDone(userId: string): void {
  const state = ensurePullState(userId);
  if (state.done) return;
  state.done = true;
  state.resolve();
}

/** Resets the initial-pull gate — called on sign-out (see DataContext.tsx)
 * so a later sign-in, whether the same user again or a different one on a
 * shared device, correctly waits for its own fresh pull rather than
 * incorrectly reusing a previous user's already-resolved gate. */
export function resetInitialPullState(): void {
  initialPullState = null;
}

// All five item tables (categories' own `item_type` check constraint lists
// the same five DB-spelled values — see schema.sql) — used below to scope
// the dead-letter repair pass to exactly the tables that can hit the
// stale-category-reference/duplicate-name failure shapes it fixes.
const ALL_ITEM_TABLES = new Set<string>(Object.values(ITEM_TABLE));
// The *_logs/*_diary tables — every one of them FKs to its item table on
// `item_id`, so a dead-lettered row here is only ever waiting on that same
// item to land first (its own payload never changes when the item's
// category does — item_id is stable). Used by retryDependentDeadLetters
// below to find which dead letters are worth another try once an item gets
// one.
const ALL_LOG_AND_DIARY_TABLES = new Set<string>([...Object.values(LOG_TABLE), ...Object.values(DIARY_TABLE)]);

/**
 * After an item's own dead-lettered upsert gets a fresh chance to land
 * (repaired automatically below, or retried by hand via
 * retryDeadLetterEntry), any dead-lettered log/diary entries that were only
 * stuck because THIS item hadn't reached Supabase yet get the same fresh
 * chance too — their own payload was always correct (item_id doesn't
 * change when an item's category does), so once the item exists
 * server-side a plain retry is all they need. Without this, a user has to
 * separately notice and retry each dependent log by hand even after fixing
 * the item that was blocking it — exactly the "retry doesn't work" shape a
 * dead-lettered symptom log tied to a dead-lettered symptom item produces.
 * Harmless to call even when the item's own retry fails again: the
 * dependent entries just fail identically and stay dead-lettered, same as
 * if nothing had called this.
 */
async function retryDependentDeadLetters(userId: string, itemIdentity: string): Promise<void> {
  const deadLetters = await getDeadLetterOutboxEntries(userId);
  for (const entry of deadLetters) {
    if (entry.op !== "upsert" || !ALL_LOG_AND_DIARY_TABLES.has(entry.table)) continue;
    const payload = entry.payload as { item_id?: string } | null;
    if (payload?.item_id !== itemIdentity) continue;
    await retryOutboxEntry(entry.id);
  }
}

const ITEM_TYPE_BY_TABLE = new Map<string, ItemType>(Object.entries(ITEM_TABLE).map(([type, table]) => [table, type as ItemType]));

// Stands in for a deleted category's name, which the dead-letter payload
// never carried (only its now-gone id) — deliberately not a name any real
// category would have, so it never accidentally matches one in
// applyRepairPlan's lookup and always falls through to "restore as-is,
// needs a human to pick a category". Shown as-is in Manage's category
// dropdown (see ItemRow in manage/page.tsx), which already renders
// whatever string an item's category is as a fallback option.
const RECONSTRUCTED_CATEGORY_LABEL = "(deleted category — pick a new one)";

/**
 * Rebuilds a RawItem from a dead-lettered upsert's own frozen payload —
 * the fallback when the item has ALREADY been evicted from local storage by
 * an earlier pull (one that ran before this item's category was deleted was
 * ever repaired, possibly before this repair pass existed at all). Without
 * this, such an item has nothing left locally to repair FROM: buildRepairPlan
 * would give up on it forever, and it would stay invisible in Manage even
 * after this fix ships, since there's no later moment where a still-present
 * local copy exists to read from again. The category NAME is unrecoverable
 * at this point — the payload only ever carried its id, and that row is
 * gone — so it's flagged with `RECONSTRUCTED_CATEGORY_LABEL` instead of
 * guessed. Returns null when the payload itself doesn't look like an item
 * row (missing id/name) — nothing safely reconstructable from that.
 */
function itemFromDeadLetterPayload(entry: OutboxEntry): RawItem | null {
  const itemType = ITEM_TYPE_BY_TABLE.get(entry.table);
  const payload = entry.payload as Record<string, unknown> | null;
  if (!itemType || !payload || typeof payload.id !== "string" || typeof payload.name !== "string") return null;
  return {
    identity: payload.id,
    itemType,
    rawName: payload.name,
    category: RECONSTRUCTED_CATEGORY_LABEL,
    categoryId: typeof payload.category_id === "string" ? payload.category_id : null,
    isArchived: Boolean(payload.is_archived),
    createdDate: typeof payload.created_date === "string" ? payload.created_date : null,
    reminderTime: typeof payload.reminder_time === "string" ? payload.reminder_time.slice(0, 5) : null,
    unit: typeof payload.unit === "string" ? payload.unit : null,
  };
}

interface RepairPlan {
  /** Dead-letter entry ids that are unconditionally safe to give up on — a
   * 23505 (a name collision that can never resolve for that exact payload).
   */
  toDiscard: string[];
  /** Dead-letter entry id + the item to re-save in its place, for a 23503
   * item upsert — either the item as it still exists locally right now (re-
   * pointed at the category the fresh pull is about to confirm is real), or,
   * if it's already been evicted from local storage, reconstructed from the
   * dead-letter entry's own frozen payload (see `itemFromDeadLetterPayload`)
   * so it isn't lost for good. */
  toRepair: { entryId: string; item: RawItem }[];
}

/**
 * READ half of the dead-letter repair pass — must run BEFORE the
 * destructive clear+repopulate below, while a still-unsynced local item
 * (if any) is still there to read. Deciding what to do about it and
 * actually writing the fix happens after, in `applyRepairPlan`, once the
 * fresh categories are the ones on record — see that function's own
 * comment for why this exists and the two shapes it handles.
 */
async function buildRepairPlan(userId: string): Promise<RepairPlan> {
  const deadLetters = await getDeadLetterOutboxEntries(userId);
  const plan: RepairPlan = { toDiscard: [], toRepair: [] };
  for (const entry of deadLetters) {
    if (entry.op !== "upsert") continue;
    const isCategoryTable = entry.table === "categories";
    const isItemTable = ALL_ITEM_TABLES.has(entry.table);
    if (!isCategoryTable && !isItemTable) continue;

    if (entry.lastErrorCode === "23505") {
      plan.toDiscard.push(entry.id);
      continue;
    }

    if (isItemTable && entry.lastErrorCode === "23503") {
      const identity = (entry.payload as { id?: string } | null)?.id;
      if (!identity) continue;
      const item = (await getItem(identity)) ?? itemFromDeadLetterPayload(entry);
      if (!item) continue; // payload itself unusable — nothing left to repair from
      plan.toRepair.push({ entryId: entry.id, item });
    }
  }
  return plan;
}

/**
 * WRITE half of the dead-letter repair pass — cleans up outbox entries
 * left behind by the race `waitForInitialPull` (above) now closes:
 * ensureCategoryId/ensureDefaultWorkoutItems running before this session's
 * first pull had installed the user's real, already-synced
 * categories/items, concluding "nothing here yet", and seeding a full
 * duplicate default set under brand-new ids. Closing that race only stops
 * NEW occurrences; it does nothing for entries that got stuck before this
 * shipped, which is what this repairs — run once after every successful
 * pull install, using the fresh snapshot that pull just installed. Two
 * shapes, matching `RepairPlan`'s two lists:
 *
 *  - `toDiscard`: unconditionally, permanently unrecoverable by retrying
 *    the same payload — a 23505 (that error code means a row with that
 *    exact name already exists, so the real, already-synced version of
 *    whatever this was trying to create is sitting right in the snapshot
 *    just installed). Nothing to repair; just stop asking to retry forever.
 *  - `toRepair`: a 23503 item upsert, its item either still existing
 *    locally at the moment `buildRepairPlan` ran (BEFORE the destructive
 *    clear that just happened wiped it, since it was never actually in
 *    Supabase to survive that clear) or reconstructed from the dead-letter
 *    entry's own frozen payload when it had already been evicted by an
 *    earlier pull (see `itemFromDeadLetterPayload`) — re-resolve its
 *    category by matching (itemType, its own already-correct `category`
 *    display name) against the categories just installed, and write the
 *    corrected categoryId back
 *    via `putItemAndSync`, which both restores the item to the
 *    freshly-cleared local cache AND enqueues a fresh, correct upsert that
 *    supersedes the stale dead-lettered one — then gives any dead-lettered
 *    logs/diary notes that were only stuck waiting on this item a fresh
 *    retry too (see `retryDependentDeadLetters`). When no category by that
 *    name exists any more (a real deletion, not this race), there's
 *    nothing to auto-repair — but the item still gets restored to the
 *    freshly-cleared local cache as-is, so it doesn't silently vanish from
 *    Manage. Without that, a genuinely deleted category leaves the item
 *    dead-lettered AND invisible, with no way for the user to act on the
 *    "check it still has a valid category" guidance SyncStatus gives
 *    them, since there'd be nothing left locally to re-point at a new one.
 *
 * Scoped to `userId` throughout (every dead-letter entry `buildRepairPlan`
 * read already came pre-filtered to it by getDeadLetterOutboxEntries) —
 * never touches another account's queued entries, same as every other
 * outbox operation.
 */
async function applyRepairPlan(plan: RepairPlan, categoryRows: CategoryRow[], userId: string): Promise<void> {
  if (plan.toDiscard.length === 0 && plan.toRepair.length === 0) return;

  for (const id of plan.toDiscard) {
    await deleteOutboxEntryById(id);
  }

  if (plan.toRepair.length === 0) return;
  const categoryIdByTypeAndName = new Map<string, string>();
  for (const row of categoryRows) {
    categoryIdByTypeAndName.set(`${row.item_type}:${normalizeName(row.name)}`, row.id);
  }
  for (const { entryId, item } of plan.toRepair) {
    const correctCategoryId = categoryIdByTypeAndName.get(`${DB_TYPE[item.itemType]}:${normalizeName(item.category)}`);
    if (!correctCategoryId || correctCategoryId === item.categoryId) {
      await putItem(item);
      continue;
    }
    await deleteOutboxEntryById(entryId);
    await putItemAndSync({ ...item, categoryId: correctCategoryId });
    await retryDependentDeadLetters(userId, item.identity);
  }
}

/**
 * Re-derives a dead-letter entry's payload from whatever the record it
 * represents looks like locally RIGHT NOW, instead of the frozen snapshot
 * captured back when the original upsert first failed. Without this,
 * clicking Retry on an item that's since been fixed through the UI (e.g.
 * recategorized away from a category that no longer exists — exactly what
 * Manage's own "duplicate conflict"/recategorize flows do) just resends
 * the exact same broken payload and fails identically forever: the fix
 * already made never reaches this stuck entry, because the entry doesn't
 * know the fix happened. Only items currently know how to rebuild
 * themselves this way (buildItemRow is pure — it only needs the item row
 * and userId); categories have no rename path (see categoryResolution.ts)
 * so there's nothing about a category upsert that could have changed since
 * it was queued, and every other table's *AndSync function always builds a
 * FRESH outbox entry on every edit rather than reusing this retry path.
 * Returns null when there's nothing to refresh from — not an upsert, not
 * an item table, or the record no longer exists locally (see
 * `applyRepairPlan`'s own reasoning for why that last case can't be
 * guessed at) — in which case the caller should fall back to resending the
 * entry's existing payload unchanged.
 */
async function refreshedOutboxPayload(entry: OutboxEntry): Promise<Record<string, unknown> | null> {
  if (entry.op !== "upsert" || !ALL_ITEM_TABLES.has(entry.table)) return null;
  const identity = (entry.payload as { id?: string } | null)?.id;
  if (!identity) return null;
  const userId = await currentUserId();
  if (!userId) return null;
  const item = await getItem(identity);
  if (!item) return null;
  return buildItemRow(item, userId);
}

/**
 * The actual "Retry" action behind SyncStatus's button — re-derives
 * the entry's payload first (see `refreshedOutboxPayload`), so a record
 * that's since been fixed locally gets a real chance to sync instead of
 * repeating the exact same failure, then hands off to
 * `retryOutboxEntry` (outbox.ts) for the actual "back to pending, drain
 * now" mechanics, same as before this existed. When the entry being
 * retried is an item, also gives any dead-lettered logs/diary notes
 * waiting on that same item a fresh retry (see
 * `retryDependentDeadLetters`) — otherwise a user who fixes and retries a
 * dead-lettered item still has to separately notice and retry every
 * dead-lettered log tied to it by hand.
 */
export async function retryDeadLetterEntry(id: string): Promise<void> {
  const entry = (await getAllOutboxEntries()).find((e) => e.id === id);
  if (entry) {
    const freshPayload = await refreshedOutboxPayload(entry);
    if (freshPayload) await updateOutboxEntry(id, { payload: freshPayload });
  }
  await retryOutboxEntry(id);
  if (entry?.op === "upsert" && ALL_ITEM_TABLES.has(entry.table)) {
    const identity = (entry.payload as { id?: string } | null)?.id;
    const userId = await currentUserId();
    if (identity && userId) await retryDependentDeadLetters(userId, identity);
  }
}

/** How many times pullFromCloud will re-fetch and retry after detecting a
 * local write raced in after its snapshot (see the loop in pullFromCloud
 * below). Each retry is cheap relative to how rare a real collision is —
 * this is just a safety margin, not tuned against any measurement. */
const MAX_PULL_ATTEMPTS = 3;

/**
 * Pulls every cloud row belonging to the signed-in user into IndexedDB — a
 * full mirror, not a merge. The local cache is wiped first: Supabase is the
 * only source of truth, so anything in IndexedDB that ISN'T also in
 * Supabase must not survive a pull.
 */
export async function pullFromCloud(): Promise<void> {
  if (!supabase) return;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return;
  const userId = session.user.id;

  // Best-effort: give any not-yet-synced local writes a chance to reach
  // Supabase BEFORE the destructive clear below, so the snapshot this pull
  // fetches is as fresh as possible. This does not need to succeed or
  // finish quickly for the pull to stay safe — the outbox itself is never
  // cleared by clearAllData (see below), so a write that hasn't synced yet
  // survives this pull either way, just possibly invisible in the local
  // cache until the *next* successful pull after it drains. See the
  // *AndSync functions above and outbox.ts.
  await drainOutbox();

  // The fetches below (network round-trips) and the *AndSync functions'
  // local writes are NOT mutually locked — deliberately: holding
  // withDataLock for the whole multi-second fetch would freeze every local
  // write (a food tap, etc.) until the pull finishes, which is worse than
  // the race it would prevent. That leaves a real window: a local write can
  // land after the snapshot below is fetched but before the lock is
  // acquired to install it, and the destructive clear+repopulate would then
  // wipe that write from IndexedDB without it being in the snapshot (its
  // outbox entry survives — replaceAllDataInternal never touches that store —
  // so nothing is permanently lost, but the record would be invisible in
  // the local cache until a later pull happens to land cleanly).
  //
  // Closed by marking the moment right before fetching starts, then — from
  // inside the same lock that's about to do the destructive clear —
  // checking whether any outbox entry for this user was created at or
  // after that moment. If so, a write really did race in: skip installing
  // this now-stale snapshot and re-fetch a fresh one instead, up to
  // MAX_PULL_ATTEMPTS times. On the (extremely unlikely) exhaustion of all
  // attempts, this pull simply gives up and leaves the local cache as-is
  // rather than risk wiping a write it can't account for — the next pull
  // trigger (tab focus, the periodic timer, another sign-in) tries again.
  for (let attempt = 0; attempt < MAX_PULL_ATTEMPTS; attempt++) {
    const pullStartedAt = Date.now();

    const categoryRows = await fetchAllRows<CategoryRow>(supabase, "categories", userId);
    const categoryNameById = new Map(categoryRows.map((c) => [c.id, c.name]));

    const [itemsByType, logsByType, diaryByType] = await Promise.all([
      Promise.all(ITEM_TYPES.map((t) => fetchAllRows<ItemRow>(supabase!, ITEM_TABLE[t], userId))),
      Promise.all(ITEM_TYPES.map((t) => fetchAllRows<LogRow>(supabase!, LOG_TABLE[t], userId))),
      Promise.all(ITEM_TYPES.map((t) => fetchAllRows<DiaryRow>(supabase!, DIARY_TABLE[t], userId))),
    ]);
    // Workout items/diary aren't part of the ITEM_TYPES loop above: workout_logs
    // doesn't match the generic LogRow shape (no meal_tag, and its own
    // WorkoutLogRow type below), so folding "workout" into that shared loop would
    // try to pull it as if it did. workout_logs itself is already pulled
    // below, exactly like stool_logs.
    const [stoolLogRows, workoutLogRows, workoutItemRows, workoutDiaryRows, periodLogRows] = await Promise.all([
      fetchAllRows<StoolLogRow>(supabase, "stool_logs", userId),
      fetchAllRows<WorkoutLogRow>(supabase, "workout_logs", userId),
      fetchAllRows<ItemRow>(supabase, "workout_items", userId),
      fetchAllRows<DiaryRow>(supabase, "workout_diary", userId),
      fetchAllRows<PeriodLogRow>(supabase, "period_logs", userId),
    ]);
    const workoutItemNameById = new Map(workoutItemRows.map((item) => [item.id, item.name]));

    // Wiping and repopulating IndexedDB is one atomic unit against
    // withDataLock — see indexedDb.ts. A local write started while this is
    // running waits for it to finish (and vice versa), so a write can never
    // land in the gap between the clear and the repopulation that follows
    // it, and a read right after this resolves (e.g. DataContext's
    // refresh()) can never observe a half-repopulated cache. Every write
    // below uses the *Internal (unlocked) variant, since this callback
    // already holds the lock — calling the locked public versions here
    // would deadlock. Note replaceAllDataInternal does NOT touch the outbox
    // store — a pending sync operation is never erased by a pull.
    //
    // buildRepairPlan reads dead-lettered entries and, for a 23503 item
    // upsert, the item itself — which MUST happen before replaceAllDataInternal
    // below, since a dead-lettered item's own upsert never reached Supabase
    // and would otherwise be silently wiped by the clear before there was
    // any chance to read (and repair) it. See applyRepairPlan's own doc
    // comment for what happens with what's captured here.
    const repairPlan = await buildRepairPlan(userId);
    const installed = await withDataLock(async () => {
      if (await hasOutboxEntriesSinceInternal(userId, pullStartedAt)) return false;

      await replaceAllDataInternal({
        categories: categoryRows.map(categoryFromRow),
        items: [
          ...ITEM_TYPES.flatMap((t, i) => itemsByType[i].map((row) => itemFromRow(row, t, categoryNameById))),
          ...workoutItemRows.map((row) => itemFromRow(row, "workout", categoryNameById)),
        ],
        logs: ITEM_TYPES.flatMap((t, i) => logsByType[i].map((row) => logFromRow(row, t))),
        diary: [
          ...ITEM_TYPES.flatMap((t, i) => diaryByType[i].map((row) => diaryFromRow(row, t))),
          ...workoutDiaryRows.map((row) => diaryFromRow(row, "workout")),
        ],
        stoolLogs: stoolLogRows.map(stoolLogFromRow),
        // An orphaned row (its workout item deleted) is skipped — the FK is
        // on delete restrict, so it shouldn't happen.
        workoutLogs: workoutLogRows.flatMap((row) => {
          const exercise = workoutItemNameById.get(row.item_id);
          return exercise ? [workoutLogFromRow(row, exercise)] : [];
        }),
        periodLogs: periodLogRows.map(periodLogFromRow),
      });

      await replayUnsyncedWrites(userId, categoryNameById, new Set(repairPlan.toDiscard));
      return true;
    });
    if (installed) {
      markInitialPullDone(userId);
      await applyRepairPlan(repairPlan, categoryRows, userId);
      return;
    }
  }
  // Every attempt hit a genuine race (an outbox entry kept appearing after
  // each fresh fetch) — vanishingly unlikely in practice. Leave the local
  // cache exactly as it is rather than risk installing a stale snapshot;
  // the next pull trigger (tab focus, the periodic timer, another sign-in)
  // will try again. Still open the initial-pull gate — see
  // waitForInitialPull's own doc comment on why a pull that can't fully
  // land must not leave ensureCategoryId/ensureDefaultWorkoutItems waiting
  // forever.
  markInitialPullDone(userId);
}

// Row -> local record. Shared by the pull's install step and by
// replayUnsyncedWrites, so a payload still waiting in the outbox is read back
// exactly the way a server row would be.

function categoryFromRow(row: CategoryRow): RawCategory {
  return { id: row.id, itemType: dbTypeToItemType(row.item_type), name: row.name, icon: row.icon ?? null, color: row.color ?? null, sortOrder: row.sort_order ?? null };
}

function itemFromRow(row: ItemRow, itemType: ItemType, categoryNameById: Map<string, string>): RawItem {
  return {
    identity: row.id,
    itemType,
    rawName: row.name,
    category: categoryNameById.get(row.category_id ?? "") ?? "Other",
    categoryId: row.category_id,
    isArchived: row.is_archived ?? false,
    createdDate: row.created_date,
    reminderTime: row.reminder_time ? row.reminder_time.slice(0, 5) : null,
    unit: itemType === "workout" ? (row.unit ?? "kg") : null,
  };
}

function logFromRow(row: LogRow, itemType: ItemType): RawLog {
  return {
    identity: row.id,
    itemIdentity: row.item_id,
    itemType,
    date: row.date,
    value: row.value,
    updatedAt: row.updated_at,
    mealTag: itemType === "food" || itemType === "supplement" ? (row.meal_tag ?? null) : null,
    productId: itemType === "food" ? (row.product_id ?? null) : null,
  };
}

function diaryFromRow(row: DiaryRow, itemType: ItemType): RawDiaryEntry {
  return {
    identity: row.id,
    itemIdentity: row.item_id,
    itemType,
    date: row.date,
    content: row.content,
    title: row.title,
    updatedAt: row.updated_at,
  };
}

function stoolLogFromRow(row: StoolLogRow): RawStoolLog {
  return {
    id: row.id,
    date: row.date,
    loggedAt: row.logged_at,
    bristolScores: row.bristol_scores ?? [],
    color: row.color ?? null,
    floatation: row.floatation ?? null,
    amount: (row.amount as StoolAmount | null | undefined) ?? null,
    pieceAmount: (row.piece_amount as StoolPieceAmount | null | undefined) ?? null,
    size: (row.size as StoolSize | null | undefined) ?? null,
    characteristics: row.characteristics ?? [],
    hygiene: (row.hygiene as HygieneOption[] | null) ?? [],
    symptoms: row.symptoms ?? [],
    timeOnToiletMinutes: row.time_on_toilet_minutes,
    note: row.note,
    updatedAt: row.updated_at,
  };
}

function workoutLogFromRow(row: WorkoutLogRow, exercise: string): RawWorkoutLog {
  return { id: row.id, date: row.date, exercise, weightKg: row.weight_kg, updatedAt: new Date(row.updated_at).getTime() };
}

function periodLogFromRow(row: PeriodLogRow): RawPeriodLog {
  return {
    id: row.id,
    date: row.date,
    intensity: row.intensity,
    collectionMethods: row.collection_methods ?? [],
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

const TRACKING_TYPE_BY_TABLE = new Map<string, ItemType>([
  ...(Object.entries(ITEM_TABLE) as [ItemType, string][]).map(([type, table]) => [table, type] as const),
  ...(Object.entries(LOG_TABLE) as [ItemType, string][]).map(([type, table]) => [table, type] as const),
  ...(Object.entries(DIARY_TABLE) as [ItemType, string][]).map(([type, table]) => [table, type] as const),
]);

/**
 * Re-applies every change still waiting in the outbox (pending or
 * dead-lettered) on top of the freshly installed server snapshot. The pull
 * wipes the local cache, and a change that hasn't reached Supabase yet isn't
 * in that snapshot — without this it would disappear from the screen while
 * the sync status still says it's saved on this device. Runs inside the
 * pull's data lock, oldest entry first, so the final state matches what the
 * outbox will eventually send. Entries the repair pass is about to discard
 * (`skipIds`, unrecoverable duplicates) are left out. Only the tracking-domain tables are cached
 * here; entries for the direct-to-Supabase features are left to their own
 * snapshot handling.
 */
async function replayUnsyncedWrites(userId: string, categoryNameById: Map<string, string>, skipIds: Set<string>): Promise<void> {
  const entries = (await getAllOutboxEntries())
    .filter((e) => e.userId === userId && !skipIds.has(e.id))
    .sort((a, b) => a.createdAt - b.createdAt || (a.seq ?? 0) - (b.seq ?? 0));
  const names = new Map(categoryNameById);
  const idOf = (payload: unknown): string | null => {
    const id = (payload as { id?: unknown } | null)?.id;
    return typeof id === "string" ? id : null;
  };

  // Categories first, so a replayed item can resolve a category created or
  // renamed offline.
  for (const entry of entries) {
    if (entry.table !== "categories") continue;
    const id = idOf(entry.payload);
    if (!id) continue;
    if (entry.op === "upsert") {
      if (!hasRequiredColumns("categories", entry.payload)) continue;
      const category = categoryFromRow(entry.payload as CategoryRow);
      await putCategoryInternal(category);
      names.set(category.id, category.name);
    } else if (entry.op === "delete") {
      await deleteCategoryLocalInternal(id);
      names.delete(id);
    }
  }

  for (const entry of entries) {
    if (entry.op !== "upsert" && entry.op !== "delete") continue;
    const id = idOf(entry.payload);
    if (!id) continue;
    const itemType = TRACKING_TYPE_BY_TABLE.get(entry.table);
    const isDelete = entry.op === "delete";
    const payload = entry.payload;
    if (!isDelete && !hasRequiredColumns(entry.table, payload)) continue;

    if (itemType && entry.table === ITEM_TABLE[itemType]) {
      if (isDelete) await deleteItemLocalInternal(id);
      else await putItemInternal(itemFromRow(payload as ItemRow, itemType, names));
    } else if (itemType && entry.table === LOG_TABLE[itemType] && itemType !== "workout") {
      if (isDelete) await deleteLogByIdInternal(id);
      else await putLogInternal(logFromRow(payload as LogRow, itemType));
    } else if (itemType && entry.table === DIARY_TABLE[itemType]) {
      if (!isDelete) await putDiaryEntryInternal(diaryFromRow(payload as DiaryRow, itemType));
    } else if (entry.table === "stool_logs") {
      if (isDelete) await deleteStoolLogByIdInternal(id);
      else await putStoolLogInternal(stoolLogFromRow(payload as StoolLogRow));
    } else if (entry.table === "period_logs") {
      if (isDelete) await deletePeriodLogByIdInternal(id);
      else await putPeriodLogInternal(periodLogFromRow(payload as PeriodLogRow));
    } else if (entry.table === "workout_logs") {
      if (isDelete) {
        await deleteWorkoutLogByIdInternal(id);
      } else {
        const row = payload as WorkoutLogRow;
        const item = await getItem(row.item_id);
        if (item) await putWorkoutLogInternal(workoutLogFromRow(row, item.rawName));
      }
    }
  }
}

function dbTypeToItemType(dbType: string): ItemType {
  return dbType === "symptom" ? "outcome" : (dbType as ItemType);
}
