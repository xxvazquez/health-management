import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { keyOf, TABLES, type Row, type TableName } from "./tables";

/** Why a change isn't on the server and won't get there by itself. */
export type Problem =
  /** The record changed, or went away, since this device last saw it. */
  | { kind: "clash"; theirs: Row | null }
  /** The server doesn't accept it. */
  | { kind: "refused"; code: string; message: string };

/** One record on this device, together with its unsent change. Both are one
 * stored value, so one can't exist without the other. */
export interface Entry {
  owner: string;
  table: TableName;
  key: string;
  /** What the person sees. Null once deleted. */
  row: Row | null;
  /** The record as the server last confirmed it. Null if it never did. */
  base: Row | null;
  /** Place in line. Present only while a change waits. */
  order?: number;
  /** Changes with every edit, so an answer to an older one is recognised. */
  edit: number;
  /** Versions sent without hearing back. One of them may have arrived. */
  sent: string[];
  problem?: Problem;
}

interface Schema extends DBSchema {
  records: { key: [string, string, string]; value: Entry; indexes: { table: [string, string]; waiting: [string, number] } };
  counters: { key: string; value: number };
}

export type Change =
  /** Adds a record, or changes the given columns of an existing one. */
  | { table: TableName; row: Row }
  /** Changes the given columns of a record that is still there; if it is gone, nothing is saved. */
  | { table: TableName; edit: Row }
  | { table: TableName; remove: Row };

/** Nothing of this save was stored. What was typed must stay on screen. */
export class NotSavedError extends Error {
  constructor(cause?: unknown) {
    super("Not saved. Try again.", { cause });
    this.name = "NotSavedError";
  }
}

export type Store = Awaited<ReturnType<typeof openStore>>;

/** A time that no other save shares, used as the record's version. */
function stamp(): string {
  const micros = String(Math.floor(Math.random() * 1000)).padStart(3, "0");
  return new Date().toISOString().replace("Z", `${micros}Z`);
}

export async function openStore(name = "lauva-day") {
  const db: IDBPDatabase<Schema> = await openDB<Schema>(name, 1, {
    upgrade(fresh) {
      const records = fresh.createObjectStore("records", { keyPath: ["owner", "table", "key"] });
      records.createIndex("table", ["owner", "table"]);
      records.createIndex("waiting", ["owner", "order"]);
      fresh.createObjectStore("counters");
    },
  });
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((listener) => listener());

  /** Stores every change or none of them. */
  async function save(owner: string, changes: Change[]): Promise<void> {
    if (!owner) throw new NotSavedError(new Error("Nobody is signed in"));
    try {
      const tx = db.transaction(["records", "counters"], "readwrite");
      // Watched from the start, so a failure below isn't reported twice.
      const finished = tx.done.catch((error: unknown) => Promise.reject(error));
      finished.catch(() => undefined);
      try {
        const records = tx.objectStore("records");
        let count = (await tx.objectStore("counters").get("edit")) ?? 0;
        for (const change of changes) {
          count += 1;
          const given = "row" in change ? change.row : "edit" in change ? change.edit : change.remove;
          const key = keyOf(change.table, given);
          const now = await records.get([owner, change.table, key]);
          if ("edit" in change && !now?.row) throw new Error("The record is gone");
          if ("remove" in change) {
            if (!now) continue;
            // Never left this device, so there is nothing to delete elsewhere.
            if (!now.base && now.sent.length === 0 && !now.problem) {
              await records.delete([owner, change.table, key]);
              continue;
            }
          }
          const row = "remove" in change ? null : { ...now?.row, ...given, user_id: owner, ...(TABLES[change.table].versioned ? { updated_at: stamp() } : {}) };
          const entry: Entry = { owner, table: change.table, key, row, base: now?.base ?? null, order: now?.order ?? count, edit: count, sent: now?.sent ?? [] };
          // A clash stays open until it is answered; a refused change gets another try.
          if (now?.problem?.kind === "clash") entry.problem = now.problem;
          await records.put(entry);
        }
        await tx.objectStore("counters").put(count, "edit");
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // The failure already ended it.
        }
        await finished.catch(() => undefined);
        throw error;
      }
      await finished;
    } catch (error) {
      throw new NotSavedError(error);
    }
    changed();
  }

  /** Replaces one entry based on how it is now, in one step. Returning null removes it. */
  async function revise(entry: Entry, next: (now: Entry) => Entry | null): Promise<void> {
    const tx = db.transaction("records", "readwrite");
    const now = await tx.store.get([entry.owner, entry.table, entry.key]);
    if (now) {
      const then = next(now);
      if (then) await tx.store.put(then);
      else await tx.store.delete([entry.owner, entry.table, entry.key]);
    }
    await tx.done;
    changed();
  }

  /** Takes over the server's records. Whatever still waits here is left alone. */
  async function takeOver(owner: string, tables: Map<TableName, Row[]>): Promise<void> {
    const tx = db.transaction("records", "readwrite");
    for (const [table, rows] of tables) {
      const here = new Map((await tx.store.index("table").getAll([owner, table])).map((entry) => [entry.key, entry]));
      for (const row of rows) {
        const key = keyOf(table, row);
        const now = here.get(key);
        here.delete(key);
        if (now?.order !== undefined) continue;
        if (now && JSON.stringify(now.base) === JSON.stringify(row)) continue;
        await tx.store.put({ owner, table, key, row, base: row, edit: now?.edit ?? 0, sent: [] });
      }
      for (const gone of here.values()) {
        if (gone.order === undefined) await tx.store.delete([owner, table, gone.key]);
      }
    }
    await tx.done;
    changed();
  }

  return {
    save,
    revise,
    takeOver,
    async rows(owner: string, table: TableName): Promise<Row[]> {
      return (await db.getAllFromIndex("records", "table", [owner, table])).flatMap((entry) => (entry.row ? [entry.row] : []));
    },
    /** Unsent changes in the order they were made, those with a problem included. */
    waiting(owner: string): Promise<Entry[]> {
      return db.getAllFromIndex("records", "waiting", IDBKeyRange.bound([owner, 0], [owner, Infinity]));
    },
    onChange(listener: () => void): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    close: () => db.close(),
  };
}
