import { openDB, type DBSchema, type IDBPDatabase, type IDBPObjectStore, type IDBPTransaction } from "idb";
import type { RawItem, RawLog, RawDiaryEntry, RawWorkoutLog, RawCategory, RawStoolLog, RawPeriodLog } from "@/lib/types";
import type { ItemType } from "@/taxonomy/categories";
import { normalizeName } from "@/taxonomy/normalizeName";
import { createTimeOrderedId } from "@/lib/sortableId";

// ---------------------------------------------------------------------------
// Outbox
// ---------------------------------------------------------------------------
// The durable bridge between a local IndexedDB mutation and Supabase. A
// write is only "safe" once it's either landed on Supabase or is durably
// represented here — see sync.ts's *AndSync functions (where entries are
// created) and outbox.ts (where they're drained).
// Beyond the tracking domains' "upsert" / "delete":
//  - "update" — a plain `update … where id = …`, for the pair-visible
//    tables (household_*, wishlist_*) whose split insert_own / update_pair
//    RLS rejects an upsert (INSERT … ON CONFLICT DO UPDATE) of the
//    partner's row. Payload is a complete row, so it merges into a
//    still-unsent create for the same record.
//  - "insert" — an insert that's a no-op on conflict (ON CONFLICT DO
//    NOTHING), for write-once rows: pure join rows (care_entry_specialties)
//    and the immutable *_task_completions log. `household_task_completions`
//    is deliberately update-less (a completion is immutable — no editing
//    history), so a plain upsert's DO UPDATE path fails there and a
//    redelivered send after a lost ack would spuriously dead-letter; the
//    other two would only re-set unchanged columns, but DO NOTHING says
//    what's meant and gives the same idempotency.
export type OutboxOperation = "upsert" | "update" | "insert" | "delete";
type OutboxStatus = "pending" | "dead-letter";

export interface OutboxEntry {
  id: string;
  userId: string;
  /** `${table}:${recordId}` — used to collapse/cancel redundant pending
   * entries for the same record. See `enqueueOutboxInternal`. */
  dedupeKey: string;
  table: string;
  op: OutboxOperation;
  payload: unknown;
  attempts: number;
  /** Queue position — kept when a later write merges into this entry. */
  createdAt: number;
  /** When a write last changed this entry, if it was merged into after
   * being queued. */
  touchedAt?: number;
  /** Order among entries with the same `createdAt`. */
  seq?: number;
  nextAttemptAt: number;
  status: OutboxStatus;
  lastError?: string;
  lastErrorCode?: string;
}

export type NewOutboxEntry = Pick<OutboxEntry, "userId" | "dedupeKey" | "table" | "op" | "payload">;

// ---------------------------------------------------------------------------
// Snapshot cache
// ---------------------------------------------------------------------------
// A read-through cache for the direct-to-Supabase features (Medical, Agenda,
// Wishlist, Notes, Messages). Those hooks fetch their whole table set and
// shape/join/sort it in JavaScript — they never query a local store — so the
// cache holds one row per hook containing the already-shaped result it
// renders. Not a mirror: it stores what comes out of the transformers, which
// is why it needs no per-feature schema and absorbs every join for free.
// See src/lib/snapshotCache.ts for the typed helpers and the guard.
interface SnapshotRow {
  /** `${userId}:${feature}` */
  key: string;
  userId: string;
  /** Exactly what the feature's fetch* returned, post-transform. Plain
   * JSON-compatible data only (structured-clone safe). */
  payload: unknown;
  /** Epoch ms this row was last written — a fetch result or a local
   * optimistic edit, whichever was most recent. Not "last successful
   * sync" (use DataContext's `lastSyncedAt` for that). */
  cachedAt: number;
}

interface HealthDbSchema extends DBSchema {
  items: { key: string; value: RawItem; indexes: { itemType: string } };
  logs: { key: string; value: RawLog; indexes: { itemIdentity: string; itemType: string } };
  diary: { key: string; value: RawDiaryEntry; indexes: { itemIdentity: string; itemType: string } };
  categories: { key: string; value: RawCategory; indexes: { itemType: string } };
  stoolLogs: { key: string; value: RawStoolLog };
  workoutLogs: { key: string; value: RawWorkoutLog };
  periodLogs: { key: string; value: RawPeriodLog };
  outbox: { key: string; value: OutboxEntry; indexes: { userId: string; status: string; nextAttemptAt: number; dedupeKey: string } };
  snapshots: { key: string; value: SnapshotRow; indexes: { userId: string } };
}

const DB_NAME = "health-analytics";
const DB_VERSION = 10;

// ---------------------------------------------------------------------------
// Storage failures
// ---------------------------------------------------------------------------
// A local write can fail for reasons the caller can't do anything about —
// the device is out of space, or the browser won't give this site storage
// (private mode, blocked site data). Callers just see a rejected promise, and
// most are fire-and-forget UI handlers, so the user would never learn their
// change wasn't kept. Every such failure is announced here for
// StorageErrorBanner; the error is still rethrown to the caller unchanged.
export type StorageProblem = "full" | "unavailable";

const UNAVAILABLE_ERROR_NAMES = new Set(["UnknownError", "InvalidStateError", "AbortError", "SecurityError", "NotFoundError", "VersionError"]);
const storageListeners = new Set<(problem: StorageProblem) => void>();

export function onStorageProblem(listener: (problem: StorageProblem) => void): () => void {
  storageListeners.add(listener);
  return () => {
    storageListeners.delete(listener);
  };
}

function reportStorageFailure(err: unknown): void {
  if (typeof DOMException === "undefined" || !(err instanceof DOMException)) return;
  const problem: StorageProblem | null =
    err.name === "QuotaExceededError" ? "full" : UNAVAILABLE_ERROR_NAMES.has(err.name) ? "unavailable" : null;
  if (problem === "unavailable") dropConnection();
  if (problem) storageListeners.forEach((listener) => listener(problem));
}

let dbPromise: Promise<IDBPDatabase<HealthDbSchema>> | null = null;

/** Forgets the open connection so the next call reopens it. WebKit (Safari,
 * and every browser on iOS/iPadOS) can drop the connection while the app is
 * in the background; without this every later read and write would keep
 * failing on the dead one until a reload. */
function dropConnection(): void {
  const stale = dbPromise;
  dbPromise = null;
  stale?.then((db) => db.close()).catch(() => {});
}

/** WebKit reports a connection it has already lost this way on the next
 * read or write ("…without an in-progress transaction"). */
const DEAD_CONNECTION_ERROR_NAMES = new Set(["UnknownError", "InvalidStateError"]);

function dropIfDead(err: unknown): void {
  if (typeof DOMException !== "undefined" && err instanceof DOMException && DEAD_CONNECTION_ERROR_NAMES.has(err.name)) dropConnection();
}

/** Every request on the connection, reads included, drops it once it turns
 * out to be dead, so the next call reopens instead of failing until a
 * reload. Each transaction's `done` is observed too: idb's read shortcuts
 * never await it, and an aborted one would otherwise surface as an
 * unhandled rejection. Callers still see every error unchanged. */
const SHORTCUT_METHOD = /^(get|getKey|getAll|getAllKeys|count|put|add|delete|clear)(FromIndex)?$/;

function watchConnection(db: IDBPDatabase<HealthDbSchema>): IDBPDatabase<HealthDbSchema> {
  return new Proxy(db, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, target);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        // idb's store shortcuts open their transaction through `this`, so
        // they run against this proxy; everything else (native methods idb
        // unwraps) runs against the real connection.
        const result = value.apply(typeof prop === "string" && SHORTCUT_METHOD.test(prop) ? receiver : target, args);
        if (prop === "transaction") {
          (result as { done: Promise<void> }).done.catch(dropIfDead);
          return result;
        }
        if (result instanceof Promise) {
          return result.catch((err: unknown) => {
            dropIfDead(err);
            throw err;
          });
        }
        return result;
      };
    },
  });
}

function getDb(): Promise<IDBPDatabase<HealthDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<HealthDbSchema>(DB_NAME, DB_VERSION, {
      // The browser closed the connection itself (storage reset, WebKit
      // dropping it in the background), or a newer version in another tab
      // needs it closed.
      terminated: dropConnection,
      blocking: dropConnection,
      upgrade(db) {
        const rawDb = db as unknown as IDBDatabase;
        if (!db.objectStoreNames.contains("items")) {
          const items = db.createObjectStore("items", { keyPath: "identity" });
          items.createIndex("itemType", "itemType");
        }
        if (!db.objectStoreNames.contains("logs")) {
          const logs = db.createObjectStore("logs", { keyPath: "identity" });
          logs.createIndex("itemIdentity", "itemIdentity");
          logs.createIndex("itemType", "itemType");
        }
        if (!db.objectStoreNames.contains("diary")) {
          const diary = db.createObjectStore("diary", { keyPath: "identity" });
          diary.createIndex("itemIdentity", "itemIdentity");
          diary.createIndex("itemType", "itemType");
        }
        if (!db.objectStoreNames.contains("categories")) {
          const categories = db.createObjectStore("categories", { keyPath: "id" });
          categories.createIndex("itemType", "itemType");
        }
        if (!db.objectStoreNames.contains("stoolLogs")) {
          db.createObjectStore("stoolLogs", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("workoutLogs")) {
          db.createObjectStore("workoutLogs", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("periodLogs")) {
          db.createObjectStore("periodLogs", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("outbox")) {
          const outbox = db.createObjectStore("outbox", { keyPath: "id" });
          outbox.createIndex("userId", "userId");
          outbox.createIndex("status", "status");
          outbox.createIndex("nextAttemptAt", "nextAttemptAt");
          outbox.createIndex("dedupeKey", "dedupeKey");
        }
        if (!db.objectStoreNames.contains("snapshots")) {
          const snapshots = db.createObjectStore("snapshots", { keyPath: "key" });
          snapshots.createIndex("userId", "userId");
        }
        // Stale stores from the pre-redesign schema (single shared
        // items/logs/diary tables, name-matched classification via
        // userOverrides, a flat userCategories list) — this database is a
        // Supabase-backed cache, re-populated by pullFromCloud() on
        // sign-in, not the durable copy, so dropping them outright is safe.
        for (const stale of ["imports", "habits", "events", "meta", "userOverrides", "userCategories"]) {
          if (rawDb.objectStoreNames.contains(stale)) {
            rawDb.deleteObjectStore(stale);
          }
        }
      },
    }).then(watchConnection, (err) => {
      // Don't cache a failed open — the next call gets a fresh attempt.
      dbPromise = null;
      reportStorageFailure(err);
      throw err;
    });
  }
  return dbPromise;
}

// ---------------------------------------------------------------------------
// Write lock
// ---------------------------------------------------------------------------
// A local write (e.g. tapping to log a food) and a cloud pull's destructive
// clear-and-repopulate (pullFromCloud, triggered on sign-in and whenever the
// tab regains focus) both mutate this same IndexedDB database. Without
// coordination, a pull's clear can land in between a local write and the
// read that follows it, silently erasing the write or exposing a
// half-repopulated cache. `withDataLock` serializes every mutation (and
// pullFromCloud's whole clear+repopulate sequence, as one unit) through a
// single FIFO queue: whichever starts first runs to completion before the
// next one begins. Scoped to this one module/tab — it does not coordinate
// across browser tabs.
//
// Saves run under the same lock (saveTogether below), so a pull can't land
// between a record and its queued change.
let dataLockQueue: Promise<unknown> = Promise.resolve();

export function withDataLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = async () => {
    try {
      return await fn();
    } catch (err) {
      reportStorageFailure(err);
      throw err;
    }
  };
  const result = dataLockQueue.then(run, run);
  dataLockQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

// ---------------------------------------------------------------------------
// One storage step per save
// ---------------------------------------------------------------------------
// A record and the queued change that sends it are written in one IndexedDB
// transaction: the device keeps both or neither, also when the app is closed
// midway or the storage is full. Nothing but IndexedDB may be awaited inside,
// or the browser ends the transaction early.

const SAVE_STORES = ["items", "logs", "diary", "categories", "stoolLogs", "workoutLogs", "periodLogs", "outbox"] as const;
type SaveStore = (typeof SAVE_STORES)[number];
type SaveTransaction = IDBPTransaction<HealthDbSchema, typeof SAVE_STORES, "readwrite">;

let saving: SaveTransaction | null = null;
let queuedWhileSaving = false;

async function complete<T>(tx: SaveTransaction, write: () => Promise<T>): Promise<T> {
  // Observed below; this only keeps an early failure from counting as unhandled.
  tx.done.catch(() => undefined);
  let result: T;
  try {
    result = await write();
  } catch (err) {
    try {
      tx.abort();
    } catch {
      // Already ended by the failure itself.
    }
    await tx.done.catch(() => undefined);
    throw err;
  }
  await tx.done;
  return result;
}

/** Runs `write` as one storage step under the data lock. The `*Internal`
 * writes called inside it all join that step. */
export function saveTogether<T>(write: () => Promise<T>): Promise<T> {
  return withDataLock(async () => {
    const tx = (await getDb()).transaction(SAVE_STORES, "readwrite");
    saving = tx;
    queuedWhileSaving = false;
    try {
      const result = await complete(tx, write);
      if (queuedWhileSaving) enqueueListener?.();
      return result;
    } finally {
      saving = null;
    }
  });
}

/** One write: part of the running save, or a step of its own. */
async function change<T>(write: (tx: SaveTransaction) => Promise<T>): Promise<T> {
  if (saving) return write(saving);
  const tx = (await getDb()).transaction(SAVE_STORES, "readwrite");
  return complete(tx, () => write(tx));
}

/** Everything in one store as the running save sees it. */
export function readInSave<S extends SaveStore>(store: S): Promise<HealthDbSchema[S]["value"][]> {
  if (!saving) throw new Error("readInSave is only for use inside saveTogether");
  return saving.objectStore(store).getAll();
}

export async function getAllItems(): Promise<RawItem[]> {
  return (await getDb()).getAll("items");
}

export async function getItem(identity: string): Promise<RawItem | undefined> {
  return (await getDb()).get("items", identity);
}

/** Raw, unlocked write — for pullFromCloud's and sync.ts's *AndSync
 * functions' own use only (they already hold the lock for their whole
 * operation; re-acquiring here would deadlock). Every other caller should
 * use `putItem`. */
export async function putItemInternal(item: RawItem): Promise<void> {
  await change((tx) => tx.objectStore("items").put(item));
}

export function putItem(item: RawItem): Promise<void> {
  return withDataLock(() => putItemInternal(item));
}

/** Every item identity with at least one log or diary entry. Every
 * `*_logs`/`*_diary` table has an `on delete restrict` FK to its item
 * table (see supabase/schema.sql) — an item in this set can only ever be
 * archived, never hard-deleted, since Supabase would reject the delete.
 * Checked before offering Delete in the UI rather than just surfacing the
 * server's rejection after the fact.
 *
 * Workout items are matched into this set by name rather than by
 * `itemIdentity` (`workout_logs` has no `itemIdentity` column — see
 * `RawWorkoutLog`'s own comment) — same resolution sync.ts uses at the push/
 * pull boundary. */
export async function getItemIdentitiesWithHistory(): Promise<Set<string>> {
  const db = await getDb();
  return identitiesWithHistory(await Promise.all([db.getAll("logs"), db.getAll("diary"), db.getAll("items"), db.getAll("workoutLogs")]));
}

/** The same check inside a running save, so nothing can be logged between it
 * and the delete that relies on it. */
export async function getItemIdentitiesWithHistoryInSave(): Promise<Set<string>> {
  return identitiesWithHistory(await Promise.all([readInSave("logs"), readInSave("diary"), readInSave("items"), readInSave("workoutLogs")]));
}

function identitiesWithHistory([logs, diary, items, workoutLogs]: [RawLog[], RawDiaryEntry[], RawItem[], RawWorkoutLog[]]): Set<string> {
  const withHistory = new Set([...logs.map((l) => l.itemIdentity), ...diary.map((d) => d.itemIdentity)]);
  const workoutExerciseNames = new Set(workoutLogs.map((g) => normalizeName(g.exercise)));
  for (const item of items) {
    if (item.itemType === "workout" && workoutExerciseNames.has(normalizeName(item.rawName))) {
      withHistory.add(item.identity);
    }
  }
  return withHistory;
}

/** Raw, unlocked delete — see `putItemInternal`. Only safe for an item
 * with no logs/diary history (see `getItemIdentitiesWithHistory`); every
 * caller must check that first. */
export async function deleteItemLocalInternal(identity: string): Promise<void> {
  await change((tx) => tx.objectStore("items").delete(identity));
}

export async function getAllLogs(): Promise<RawLog[]> {
  return (await getDb()).getAll("logs");
}

/** Raw, unlocked write — see `putItemInternal`. */
export async function putLogInternal(log: RawLog): Promise<void> {
  await change((tx) => tx.objectStore("logs").put(log));
}

/** Deletes one specific log entry by its own identity — used to undo a
 * specific mistaken tap from the day's timeline.
 *
 * Raw, unlocked delete — see `putItemInternal`. */
export async function deleteLogByIdInternal(identity: string): Promise<void> {
  await change((tx) => tx.objectStore("logs").delete(identity));
}

/** Corrects the meal tag on an already-logged entry — for fixing a mistake
 * after the fact, not just at the moment of logging. Leaves `updatedAt`
 * untouched so the entry keeps its original time and timeline position;
 * only the tag itself changes.
 *
 * Raw, unlocked write — see `putItemInternal`. */
export async function updateLogMealTagInternal(identity: string, mealTag: string | null): Promise<RawLog | null> {
  return change(async (tx) => {
    const log = await tx.objectStore("logs").get(identity);
    if (!log) return null;
    const updated = { ...log, mealTag };
    await tx.objectStore("logs").put(updated);
    return updated;
  });
}

/** Corrects when an entry actually happened — unlike `updateLogMealTagInternal`,
 * this deliberately rewrites `updatedAt` itself, since that field doubles
 * as "the moment it was logged" everywhere the timeline reads it.
 *
 * Raw, unlocked write — see `putItemInternal`. */
export async function updateLogTimeInternal(identity: string, updatedAt: string): Promise<RawLog | null> {
  return change(async (tx) => {
    const log = await tx.objectStore("logs").get(identity);
    if (!log) return null;
    const updated = { ...log, updatedAt };
    await tx.objectStore("logs").put(updated);
    return updated;
  });
}

/**
 * Logs or unlogs an item for a given day, from the Log page. Treats
 * "logged today" as a single fact regardless of how many rows exist: if any
 * log already exists for this item on this date, tapping clears all of
 * them; otherwise it writes one new log. Returns the new logged state
 * (true = now logged), plus every log identity that was written or removed
 * — the caller pushes/deletes those same rows in Supabase.
 *
 * Raw, unlocked write — see `putItemInternal`.
 */
export async function toggleDailyLogInternal(
  itemIdentity: string,
  itemType: ItemType,
  date: string,
): Promise<{ logged: boolean; added: RawLog | null; removed: RawLog[] }> {
  return change(async (tx) => {
    const store = tx.objectStore("logs");
    const existing = await store.index("itemIdentity").getAll(itemIdentity);
    const sameDay = existing.filter((l) => l.date === date);

    if (sameDay.length > 0) {
      for (const l of sameDay) await store.delete(l.identity);
      return { logged: false, added: null, removed: sameDay };
    }

    const log: RawLog = {
      identity: createTimeOrderedId(),
      itemIdentity,
      itemType,
      date,
      value: 1,
      updatedAt: new Date().toISOString(),
      mealTag: null,
      productId: null,
    };
    await store.put(log);
    return { logged: true, added: log, removed: [] };
  });
}

/**
 * Adds one more occurrence of an item on a day (e.g. a second banana), as a
 * new log row — one row = one occurrence, so no aggregation code needs to
 * know about a "count" field. `mealTag` is set from the Log page's meal
 * selector, not derived from `updatedAt` — logging breakfast at night still
 * tags it as breakfast.
 *
 * Raw, unlocked write — see `putItemInternal`.
 */
export async function incrementDailyLogInternal(
  itemIdentity: string,
  itemType: ItemType,
  date: string,
  mealTag: string | null = null,
  productId: string | null = null,
): Promise<RawLog> {
  const log: RawLog = {
    identity: createTimeOrderedId(),
    itemIdentity,
    itemType,
    date,
    value: 1,
    updatedAt: new Date().toISOString(),
    mealTag,
    productId,
  };
  await change((tx) => tx.objectStore("logs").put(log));
  return log;
}

/**
 * Sets (or overwrites) a duration-kind item's value for a day — a plain
 * magnitude, not an occurrence count, so this upserts one log per item per
 * day (reusing whatever row already exists for that item+date, if any)
 * rather than adding a new row each time. Changing the value of an existing
 * row keeps its `updatedAt`, so the entry keeps the time it was logged;
 * `created` says whether a new row was written.
 *
 * Raw, unlocked write — see `putItemInternal`.
 */
export async function setDailyDurationInternal(
  itemIdentity: string,
  itemType: ItemType,
  date: string,
  totalMinutes: number,
): Promise<{ log: RawLog; created: boolean }> {
  return change(async (tx) => {
    const store = tx.objectStore("logs");
    const existing = (await store.index("itemIdentity").getAll(itemIdentity)).find((l) => l.date === date);
    const log: RawLog = {
      identity: existing?.identity ?? createTimeOrderedId(),
      itemIdentity,
      itemType,
      date,
      value: totalMinutes,
      updatedAt: existing?.updatedAt ?? new Date().toISOString(),
      mealTag: null,
      productId: null,
    };
    await store.put(log);
    return { log, created: !existing };
  });
}

/**
 * Removes one occurrence of an item on a day — the latest-timed one, so the
 * occurrences left keep their own times and the day's first time stays put.
 * Returns the removed row (so the caller can delete the same id remotely),
 * or null if there was nothing left to remove.
 *
 * Raw, unlocked write — see `putItemInternal`.
 */
export async function decrementDailyLogInternal(itemIdentity: string, date: string): Promise<RawLog | null> {
  return change(async (tx) => {
    const store = tx.objectStore("logs");
    const sameDay = (await store.index("itemIdentity").getAll(itemIdentity)).filter((l) => l.date === date);
    if (sameDay.length === 0) {
      return null;
    }
    const target = sameDay.reduce((latest, l) => (logTimeKey(l) >= logTimeKey(latest) ? l : latest));
    await store.delete(target.identity);
    return target;
  });
}

/** Sort key for "which occurrence came last": its logged time, then its
 * time-ordered id for ties or a missing time. */
function logTimeKey(log: RawLog): string {
  const t = log.updatedAt ? Date.parse(log.updatedAt) : NaN;
  return `${String(Number.isNaN(t) ? 0 : t).padStart(15, "0")}|${log.identity}`;
}

/**
 * Same as `decrementDailyLogInternal`, but only removes a row tagged with
 * the given meal — so un-tapping "Milk" while viewing Lunch removes today's
 * lunch milk, not the breakfast one, when the same food was logged at more
 * than one meal. Falls back to an untagged row if no exact match exists —
 * see the comment inside.
 *
 * Raw, unlocked write — see `putItemInternal`.
 */
export async function decrementDailyLogForMealInternal(
  itemIdentity: string,
  date: string,
  mealTag: string | null,
): Promise<RawLog | null> {
  return change(async (tx) => {
    const store = tx.objectStore("logs");
    const sameDay = (await store.index("itemIdentity").getAll(itemIdentity)).filter((l) => l.date === date);
    // Prefer an exact tag match; fall back to an untagged (legacy) row — see
    // loggedCountsForDate's own comment for why an untagged row counts as
    // "logged" toward every meal. Without this fallback, un-tapping a chip
    // that's showing as logged only because of that fallback would silently
    // find nothing to remove.
    const target = sameDay.find((l) => l.mealTag === mealTag) ?? sameDay.find((l) => l.mealTag == null);
    if (!target) {
      return null;
    }
    await store.delete(target.identity);
    return target;
  });
}

export async function getAllDiary(): Promise<RawDiaryEntry[]> {
  return (await getDb()).getAll("diary");
}

/** Raw, unlocked write — see `putItemInternal`. */
export async function putDiaryEntryInternal(entry: RawDiaryEntry): Promise<void> {
  await change((tx) => tx.objectStore("diary").put(entry));
}

/**
 * Sets (or clears, with `content: null`) the optional note for one item on
 * one day — one note per item+day, reusing whatever diary row already
 * exists for that item+date rather than creating a duplicate.
 *
 * Raw, unlocked write — see `putItemInternal`.
 */
export async function setDiaryNoteInternal(
  itemIdentity: string,
  itemType: ItemType,
  date: string,
  content: string | null,
): Promise<RawDiaryEntry> {
  return change(async (tx) => {
    const store = tx.objectStore("diary");
    const existing = (await store.index("itemIdentity").getAll(itemIdentity)).find((d) => d.date === date);
    const entry: RawDiaryEntry = {
      identity: existing?.identity ?? crypto.randomUUID(),
      itemIdentity,
      itemType,
      date,
      content,
      title: null,
      updatedAt: new Date().toISOString(),
    };
    await store.put(entry);
    return entry;
  });
}

export async function getAllCategories(): Promise<RawCategory[]> {
  return (await getDb()).getAll("categories");
}

/** Raw, unlocked write — see `putItemInternal`. */
export async function putCategoryInternal(entry: RawCategory): Promise<void> {
  await change((tx) => tx.objectStore("categories").put(entry));
}

/** Raw, unlocked delete — see `putItemInternal`. */
export async function deleteCategoryLocalInternal(id: string): Promise<void> {
  await change((tx) => tx.objectStore("categories").delete(id));
}

export async function getAllStoolLogs(): Promise<RawStoolLog[]> {
  return (await getDb()).getAll("stoolLogs");
}

/** Raw, unlocked write — see `putItemInternal`. */
export async function putStoolLogInternal(log: RawStoolLog): Promise<void> {
  await change((tx) => tx.objectStore("stoolLogs").put(log));
}

/** Raw, unlocked delete — see `putItemInternal`. */
export async function deleteStoolLogByIdInternal(id: string): Promise<void> {
  await change((tx) => tx.objectStore("stoolLogs").delete(id));
}

/** Corrects when a bowel movement actually happened — same rationale as
 * `updateLogTimeInternal`, `loggedAt` is the field the Stool tab and
 * timeline both read for display and ordering.
 *
 * Raw, unlocked write — see `putItemInternal`. */
export async function updateStoolLogTimeInternal(id: string, loggedAt: string): Promise<RawStoolLog | null> {
  return change(async (tx) => {
    const log = await tx.objectStore("stoolLogs").get(id);
    if (!log) return null;
    const updated = { ...log, loggedAt };
    await tx.objectStore("stoolLogs").put(updated);
    return updated;
  });
}

export async function getAllWorkoutLogs(): Promise<RawWorkoutLog[]> {
  return (await getDb()).getAll("workoutLogs");
}

/** Raw, unlocked write — see `putItemInternal`. */
export async function putWorkoutLogInternal(log: RawWorkoutLog): Promise<void> {
  await change((tx) => tx.objectStore("workoutLogs").put(log));
}

/** Raw, unlocked delete — see `putItemInternal`. */
export async function deleteWorkoutLogByIdInternal(id: string): Promise<void> {
  await change((tx) => tx.objectStore("workoutLogs").delete(id));
}

/** Raw, unlocked write — see `putItemInternal`. Cascades a workout item
 * rename onto every local `workoutLogs` row currently matching the OLD
 * name: `workout_logs` stores a denormalized exercise name, not the item's
 * id (see `RawWorkoutLog`'s own comment), and every local consumer
 * (`getItemIdentitiesWithHistory`, the Log page's day timeline, `WorkoutTab`'s
 * "today's sets") matches a log to its item by `normalizeName(exercise)`
 * against the item's CURRENT `rawName`. Without this, a rename would break
 * that match for every log recorded before it — including
 * `getItemIdentitiesWithHistory`, which would then wrongly report the item
 * as having no history and let a hard-delete through. Matched the same way
 * every other consumer matches it (normalizeName), not exact string
 * equality, so a rename that only changes casing/whitespace still cascades
 * correctly. Never needs an outbox entry: `workout_logs`' Supabase payload
 * never contains a name, only `item_id` (resolved fresh at push time by
 * `buildWorkoutLogRow`), so nothing about this needs to reach the server. */
export async function renameWorkoutLogsExerciseInternal(oldName: string, newName: string): Promise<void> {
  const oldKey = normalizeName(oldName);
  await change(async (tx) => {
    const store = tx.objectStore("workoutLogs");
    for (const log of await store.getAll()) {
      if (normalizeName(log.exercise) === oldKey) await store.put({ ...log, exercise: newName });
    }
  });
}

export function renameWorkoutLogsExercise(oldName: string, newName: string): Promise<void> {
  return withDataLock(() => renameWorkoutLogsExerciseInternal(oldName, newName));
}

export async function getAllPeriodLogs(): Promise<RawPeriodLog[]> {
  return (await getDb()).getAll("periodLogs");
}

/** Raw, unlocked write — see `putItemInternal`. At most one row per date is
 * an app-level invariant (matching the Supabase `unique(user_id, date)`
 * constraint), enforced by the caller reusing an existing day's `id`
 * rather than by this function — see `setPeriodDayAndSync` in sync.ts. */
export async function putPeriodLogInternal(log: RawPeriodLog): Promise<void> {
  await change((tx) => tx.objectStore("periodLogs").put(log));
}

/** Raw, unlocked delete — see `putItemInternal`. */
export async function deletePeriodLogByIdInternal(id: string): Promise<void> {
  await change((tx) => tx.objectStore("periodLogs").delete(id));
}

export async function hasAnyData(): Promise<boolean> {
  const db = await getDb();
  const [logCount, stoolCount] = await Promise.all([db.count("logs"), db.count("stoolLogs")]);
  return logCount > 0 || stoolCount > 0;
}

/** Raw, unlocked write — for pullFromCloud's own use only. Every other
 * caller (e.g. DataContext's "clear my data" action) should use
 * `clearAllData`. */
export async function clearAllDataInternal(): Promise<void> {
  const db = await getDb();
  const stores = ["items", "logs", "diary", "categories", "stoolLogs", "workoutLogs", "periodLogs"] as const;
  const tx = db.transaction(stores, "readwrite");
  await Promise.all([...stores.map((s) => tx.objectStore(s).clear()), tx.done]);
}

export type CacheContents = {
  categories: RawCategory[];
  items: RawItem[];
  logs: RawLog[];
  diary: RawDiaryEntry[];
  stoolLogs: RawStoolLog[];
  workoutLogs: RawWorkoutLog[];
  periodLogs: RawPeriodLog[];
};

/** Replaces the whole cache (never the outbox) in one transaction: a
 * per-row transaction for every record takes seconds on a phone, which
 * kept the data lock — and every tap behind it — waiting on each pull.
 * Raw, unlocked write — for pullFromCloud's own use only. */
export async function replaceAllDataInternal(data: CacheContents): Promise<void> {
  const db = await getDb();
  const stores = ["items", "logs", "diary", "categories", "stoolLogs", "workoutLogs", "periodLogs"] as const;
  const tx = db.transaction(stores, "readwrite");
  const writes: Promise<unknown>[] = stores.map((s) => tx.objectStore(s).clear());
  for (const row of data.categories) writes.push(tx.objectStore("categories").put(row));
  for (const row of data.items) writes.push(tx.objectStore("items").put(row));
  for (const row of data.logs) writes.push(tx.objectStore("logs").put(row));
  for (const row of data.diary) writes.push(tx.objectStore("diary").put(row));
  for (const row of data.stoolLogs) writes.push(tx.objectStore("stoolLogs").put(row));
  for (const row of data.workoutLogs) writes.push(tx.objectStore("workoutLogs").put(row));
  for (const row of data.periodLogs) writes.push(tx.objectStore("periodLogs").put(row));
  await Promise.all([...writes, tx.done]);
}

export function clearAllData(): Promise<void> {
  return withDataLock(clearAllDataInternal);
}

// ---------------------------------------------------------------------------
// Outbox CRUD
// ---------------------------------------------------------------------------

/**
 * Inserts (or collapses into an existing) outbox entry. Raw/unlocked — for
 * use inside another already-locked block (sync.ts's *AndSync functions),
 * so a record's mutation and its outbox entry are written atomically. Every
 * other caller should use `enqueueOutbox`.
 *
 * Dedup rules (deliberately narrow — see Step 2 spec's "do not blindly
 * deduplicate every queued operation"):
 *  - A new "upsert" collapses into an existing PENDING, UNATTEMPTED
 *    "upsert" for the same record (same dedupeKey): only the latest
 *    payload matters, and nothing has been sent yet, so there's nothing to
 *    preserve about the older one. An upsert that's already been attempted
 *    at least once is left alone — it might already be in flight or
 *    partially processed remotely, so a new entry is queued behind it
 *    instead of being merged into it.
 *  - A new "update" (a full row, from directWrite.updateDirect) merges its
 *    payload into a pending, unattempted "upsert" or "update" for the same
 *    record — an offline create-then-edit collapses to one write.
 *  - A new "insert" replaces a pending, unattempted "insert" for the same
 *    record (write-once rows, so only the latest payload matters); a
 *    "delete" cancels one outright, same as it cancels an "upsert".
 *  - A new "delete" cancels (removes outright, not marks) an existing
 *    PENDING, UNATTEMPTED "upsert" for the same record: since that create
 *    was never sent, there's nothing remote to delete. Against a pending
 *    unattempted "update" it drops the update (now moot) but still queues
 *    the delete — that row is already on the server.
 *  - Every other combination (an attempted upsert followed by a delete, a
 *    delete followed by a new upsert, two deletes, etc.) is appended as a
 *    new entry and drained in order — collapsing those could change
 *    semantics (e.g. silently dropping a real delete), which is exactly
 *    what the spec warns against.
 */
export async function enqueueOutboxInternal(entry: NewOutboxEntry): Promise<void> {
  await change((tx) => writeOutboxEntry(tx.objectStore("outbox"), entry));
  if (saving) queuedWhileSaving = true;
  else enqueueListener?.();
}

let enqueueListener: (() => void) | null = null;

/** Called after every outbox write, so the app can send the change right
 * away instead of at the next full sync. Must not await the data lock — it
 * runs while the writer still holds it. A save calls it once, after everything
 * in it is stored. */
export function setOutboxEnqueueListener(listener: (() => void) | null): void {
  enqueueListener = listener;
}

/** Breaks ties between entries made in the same millisecond, so they still
 * drain in the order they were made. */
let lastSeq = 0;
function nextSeq(): number {
  lastSeq += 1;
  return lastSeq;
}

type OutboxStore = IDBPObjectStore<HealthDbSchema, typeof SAVE_STORES, "outbox", "readwrite">;

async function writeOutboxEntry(outbox: OutboxStore, entry: NewOutboxEntry): Promise<void> {
  const existing = await outbox.index("dedupeKey").getAll(entry.dedupeKey);
  const pendingUnattempted = existing.find((e) => e.status === "pending" && e.attempts === 0);

  if (entry.op === "upsert" && pendingUnattempted?.op === "upsert") {
    const updated: OutboxEntry = { ...pendingUnattempted, payload: entry.payload, touchedAt: Date.now(), nextAttemptAt: Date.now() };
    await outbox.put(updated);
    return;
  }
  // A new "update" carries a full row, so it merges into a still-unsent
  // create ("upsert") or an earlier still-unsent edit ("update") for the
  // same record. Merging into an "upsert" keeps it an "upsert" — that row
  // is the user's own, freshly created, so the drain's `.upsert()` is
  // fine; merging into an "update" stays an "update".
  if (entry.op === "update" && (pendingUnattempted?.op === "upsert" || pendingUnattempted?.op === "update")) {
    const merged = { ...(pendingUnattempted.payload as Record<string, unknown>), ...(entry.payload as Record<string, unknown>) };
    await outbox.put({ ...pendingUnattempted, payload: merged, touchedAt: Date.now(), nextAttemptAt: Date.now() });
    return;
  }
  // "insert" is write-once: a second one for the same key just replaces the
  // still-unsent payload, same as "upsert".
  if (entry.op === "insert" && pendingUnattempted?.op === "insert") {
    await outbox.put({ ...pendingUnattempted, payload: entry.payload, touchedAt: Date.now(), nextAttemptAt: Date.now() });
    return;
  }
  if (entry.op === "delete" && (pendingUnattempted?.op === "upsert" || pendingUnattempted?.op === "insert")) {
    await outbox.delete(pendingUnattempted.id);
    return;
  }
  if (entry.op === "delete" && pendingUnattempted?.op === "update") {
    // A standalone unsent "update" means the row is already on the server
    // (an unsent update for an unsent create would have merged above), so
    // the delete still has to go out — just drop the now-moot edit and
    // fall through to append the delete.
    await outbox.delete(pendingUnattempted.id);
  }

  // A dead-lettered entry is a CONFIRMED terminal failure — unlike
  // pendingUnattempted above, there's no "might still be in flight"
  // ambiguity to protect (that payload never actually landed on Supabase;
  // that's what dead-letter means), so a fresh local write for the same
  // record can safely take its place instead of queuing a second attempt
  // behind one that will never clear itself. Without this, fixing a record
  // through the UI (e.g. recategorizing an item whose category was
  // deleted) leaves its original failure permanently stuck in
  // SyncStatus even after the fix already reached Supabase under a
  // brand-new entry.
  const deadLetter = !pendingUnattempted && existing.find((e) => e.status === "dead-letter");
  if (deadLetter && entry.op === "upsert" && deadLetter.op === "upsert") {
    const updated: OutboxEntry = {
      ...deadLetter,
      payload: entry.payload,
      status: "pending",
      attempts: 0,
      createdAt: Date.now(),
      seq: nextSeq(),
      nextAttemptAt: Date.now(),
      lastError: undefined,
      lastErrorCode: undefined,
    };
    await outbox.put(updated);
    return;
  }
  if (deadLetter && entry.op === "update" && (deadLetter.op === "upsert" || deadLetter.op === "update")) {
    const merged = { ...(deadLetter.payload as Record<string, unknown>), ...(entry.payload as Record<string, unknown>) };
    await outbox.put({
      ...deadLetter,
      payload: merged,
      status: "pending",
      attempts: 0,
      createdAt: Date.now(),
      seq: nextSeq(),
      nextAttemptAt: Date.now(),
      lastError: undefined,
      lastErrorCode: undefined,
    });
    return;
  }
  if (deadLetter && entry.op === "insert" && deadLetter.op === "insert") {
    await outbox.put({
      ...deadLetter,
      payload: entry.payload,
      status: "pending",
      attempts: 0,
      createdAt: Date.now(),
      seq: nextSeq(),
      nextAttemptAt: Date.now(),
      lastError: undefined,
      lastErrorCode: undefined,
    });
    return;
  }
  if (deadLetter && entry.op === "delete" && (deadLetter.op === "upsert" || deadLetter.op === "insert")) {
    await outbox.delete(deadLetter.id);
    return;
  }
  if (deadLetter && entry.op === "delete" && deadLetter.op === "update") {
    await outbox.delete(deadLetter.id);
  }

  const row: OutboxEntry = {
    id: crypto.randomUUID(),
    userId: entry.userId,
    dedupeKey: entry.dedupeKey,
    table: entry.table,
    op: entry.op,
    payload: entry.payload,
    attempts: 0,
    createdAt: Date.now(),
    seq: nextSeq(),
    nextAttemptAt: Date.now(),
    status: "pending",
  };
  await outbox.put(row);
}

export function enqueueOutbox(entry: NewOutboxEntry): Promise<void> {
  return withDataLock(() => enqueueOutboxInternal(entry));
}

export async function getAllOutboxEntries(): Promise<OutboxEntry[]> {
  return (await getDb()).getAll("outbox");
}

/** Whether a write for this record is still queued for this user. */
export async function hasPendingOutboxEntry(userId: string, dedupeKey: string): Promise<boolean> {
  const entries = await (await getDb()).getAllFromIndex("outbox", "dedupeKey", dedupeKey);
  return entries.some((e) => e.userId === userId && e.status === "pending");
}

export async function getOutboxCounts(userId: string): Promise<{ pending: number; deadLetter: number }> {
  const all = (await getAllOutboxEntries()).filter((e) => e.userId === userId);
  return {
    pending: all.filter((e) => e.status === "pending").length,
    deadLetter: all.filter((e) => e.status === "dead-letter").length,
  };
}

/** Raw, unlocked read — for pullFromCloud's own use only, from inside its
 * withDataLock callback (see sync.ts). Whether this user has any outbox
 * entry (any status — even one already dead-lettered still means a local
 * write happened) created or merged into at or after `sinceMs`: a local `*AndSync` write
 * and its outbox entry are created atomically (same withDataLock call), so
 * this is how pullFromCloud detects a write that raced in after it already
 * fetched its cloud snapshot but before it acquired the lock to install
 * it — that write's record would otherwise be silently wiped by the
 * destructive clear without being reflected in the (now-stale) snapshot. */
export async function hasOutboxEntriesSinceInternal(userId: string, sinceMs: number): Promise<boolean> {
  const all = await getAllOutboxEntries();
  return all.some((e) => e.userId === userId && Math.max(e.createdAt, e.touchedAt ?? 0) >= sinceMs);
}

/** The actual dead-letter rows for the current user — enough detail
 * (table, lastErrorCode) to explain to the user what failed, without the
 * caller needing to scan every outbox entry itself. */
export async function getDeadLetterOutboxEntries(userId: string): Promise<OutboxEntry[]> {
  const all = await getAllOutboxEntries();
  return all.filter((e) => e.userId === userId && e.status === "dead-letter");
}

/** The actual pending (queued, not yet failed) rows for the current user —
 * same detail as getDeadLetterOutboxEntries, for listing what's still
 * waiting to reach the cloud rather than just a count. Oldest first, since
 * that's also drain order. */
export async function getPendingOutboxEntries(userId: string): Promise<OutboxEntry[]> {
  const all = await getAllOutboxEntries();
  return all
    .filter((e) => e.userId === userId && e.status === "pending")
    .sort((a, b) => a.createdAt - b.createdAt || (a.seq ?? 0) - (b.seq ?? 0));
}

export function updateOutboxEntry(id: string, patch: Partial<OutboxEntry>): Promise<void> {
  return withDataLock(async () => {
    const db = await getDb();
    const existing = await db.get("outbox", id);
    if (!existing) return;
    await db.put("outbox", { ...existing, ...patch });
  });
}

export function deleteOutboxEntryById(id: string): Promise<void> {
  return withDataLock(async () => {
    const db = await getDb();
    await db.delete("outbox", id);
  });
}

/** True if the outbox holds any entry (any status — pending or already
 * dead-lettered) for the current user touching one of `tables`. A caller
 * uses this to hold off applying a server fetch that would undo a local
 * change that hasn't reached Supabase yet — including resurrecting a row
 * the user deleted offline. */
export async function hasOutboxEntriesForTables(userId: string, tables: readonly string[]): Promise<boolean> {
  const set = new Set(tables);
  const all = await getAllOutboxEntries();
  return all.some((e) => e.userId === userId && set.has(e.table));
}

// ---------------------------------------------------------------------------
// Snapshot cache CRUD
// ---------------------------------------------------------------------------
// Raw/unlocked: a snapshot write must not block on the tracking-domain data
// lock. Ordered by `capturedAt` rather than plain last-write-wins, so a
// slower write from an earlier fetch can't clobber a newer one — see
// writeSnapshot below.

function snapshotKey(userId: string, feature: string): string {
  return `${userId}:${feature}`;
}

/** Reads a feature's cached snapshot. A row that isn't the shape
 * `writeSnapshot` produces (wrong owner, no payload, damaged envelope) is
 * dropped and reported as missing, so the hook falls back to a fresh fetch
 * instead of rendering from garbage. Safe: a snapshot is only a cache of what
 * Supabase already holds. */
export async function readSnapshot(userId: string, feature: string): Promise<SnapshotRow | undefined> {
  try {
    return await readSnapshotRow(userId, feature);
  } catch {
    // Storage unavailable: no offline copy this time, the fetch still runs.
    return undefined;
  }
}

async function readSnapshotRow(userId: string, feature: string): Promise<SnapshotRow | undefined> {
  const db = await getDb();
  const key = snapshotKey(userId, feature);
  const row = await db.get("snapshots", key);
  if (row === undefined) return undefined;
  const valid =
    typeof row === "object" &&
    row !== null &&
    row.key === key &&
    row.userId === userId &&
    row.payload !== undefined &&
    typeof row.cachedAt === "number";
  if (valid) return row;
  await db.delete("snapshots", key);
  return undefined;
}

/** Drops one feature's snapshot — for a hook that found the cached payload
 * unusable after reading it. */
export async function discardSnapshot(userId: string, feature: string): Promise<void> {
  const db = await getDb();
  await db.delete("snapshots", snapshotKey(userId, feature));
}

/** `capturedAt` should be the moment the payload was known fresh (when its
 * fetch started, or now for an optimistic local edit) rather than when this
 * call happens to resolve — otherwise a slow fetch from one tab can land
 * after, and clobber, a newer write from another tab or from this same
 * hook's own later call. A write older than what's already stored is
 * dropped instead of overwriting it. Best-effort: it's only the offline
 * copy, so a write the browser refuses is skipped rather than thrown. */
export async function writeSnapshot(userId: string, feature: string, payload: unknown, capturedAt: number = Date.now()): Promise<void> {
  try {
    const db = await getDb();
    const key = snapshotKey(userId, feature);
    const tx = db.transaction("snapshots", "readwrite");
    const existing = await tx.store.get(key);
    if (!existing || existing.cachedAt <= capturedAt) {
      await tx.store.put({ key, userId, payload, cachedAt: capturedAt });
    }
    await tx.done;
  } catch {
    // Storage unavailable; the next write tries again on a fresh connection.
  }
}

/** Drops every snapshot for one user, or (no argument) all of them —
 * called on sign-out and on "clear my data". */
export async function clearSnapshots(userId?: string): Promise<void> {
  const db = await getDb();
  if (userId === undefined) {
    await db.clear("snapshots");
    return;
  }
  const keys = await db.getAllKeysFromIndex("snapshots", "userId", userId);
  const tx = db.transaction("snapshots", "readwrite");
  await Promise.all([...keys.map((k) => tx.store.delete(k)), tx.done]);
}
