import { openDB, type DBSchema } from "idb";
import { keyOf, LINKS, TABLES, type Row, type TableName } from "./tables";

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
  /** Versions sent without hearing back, also of a record that has none of its own. One of them may have arrived. */
  sent: string[];
  problem?: Problem;
}

interface Schema extends DBSchema {
  records: { key: [string, string, string]; value: Entry; indexes: { table: [string, string]; waiting: [string, number] } };
  /** Counts, and the id of the record that one was joined to. */
  counters: { key: string; value: number | string };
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

let last = "";
/** A time that no other save shares, used as the record's version. */
function stamp(): string {
  const micros = String(Math.floor(Math.random() * 1000)).padStart(3, "0");
  const now = new Date().toISOString().replace("Z", `${micros}Z`);
  // By chance two in the same millisecond can be alike.
  return now === last ? stamp() : (last = now);
}

const connect = (name: string) =>
  openDB<Schema>(name, 1, {
    upgrade(fresh) {
      const records = fresh.createObjectStore("records", { keyPath: ["owner", "table", "key"] });
      records.createIndex("table", ["owner", "table"]);
      records.createIndex("waiting", ["owner", "order"]);
      fresh.createObjectStore("counters");
    },
  });

const joinedKey = (owner: string, table: TableName, id: unknown) => `joined ${owner} ${table} ${String(id)}`;

/** Set once the server's records of this table have been here. */
const arrivedKey = (owner: string, table: TableName) => `arrived ${owner} ${table}`;

export async function openStore(name = "lauva-day") {
  let connection = connect(name);
  await connection;
  let closed = false;
  /** Every reading and writing starts here. A phone may cut the connection
   * while the app is in the background, so a dead one is opened again. */
  async function begin<Mode extends "readonly" | "readwrite">(mode: Mode) {
    const used = connection;
    try {
      return (await used).transaction(["records", "counters"], mode);
    } catch (error) {
      if (closed) throw error;
      if (connection === used) {
        used.then((dead) => dead.close(), () => undefined);
        connection = connect(name);
      }
      return (await connection).transaction(["records", "counters"], mode);
    }
  }
  const listeners = new Set<(tables?: TableName[]) => void>();
  const tell = (tables?: TableName[]) => listeners.forEach((listener) => listener(tables));
  /** Other windows with the same records open. A message never comes back to the one that sent it. */
  const windows = "BroadcastChannel" in globalThis ? new BroadcastChannel(name) : null;
  if (windows) windows.onmessage = ({ data }: MessageEvent<TableName[] | null>) => tell(data ?? undefined);
  /** Without `tables`, any of them may have changed. */
  const changed = (tables?: TableName[]) => {
    tell(tables);
    if (!closed) windows?.postMessage(tables ?? null);
  };

  /** Stores every change or none of them. */
  async function save(owner: string, changes: Change[]): Promise<void> {
    if (!owner) throw new NotSavedError(new Error("Nobody is signed in"));
    try {
      const tx = await begin("readwrite");
      // Watched from the start, so a failure below isn't reported twice.
      const finished = tx.done.catch((error: unknown) => Promise.reject(error));
      finished.catch(() => undefined);
      try {
        const records = tx.objectStore("records");
        const counters = tx.objectStore("counters");
        let count = Number((await counters.get("edit")) ?? 0);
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
          const link = LINKS[change.table];
          // The screen may still show the one that was joined to another meanwhile.
          const joined = link && given[link[0]] ? await counters.get(joinedKey(owner, link[1], given[link[0]])) : undefined;
          const row = "remove" in change ? null : { ...now?.row, ...given, ...(joined && { [link![0]]: joined }), user_id: owner, ...(TABLES[change.table].versioned ? { updated_at: stamp() } : {}) };
          const entry: Entry = { owner, table: change.table, key, row, base: now?.base ?? null, order: now?.order ?? count, edit: count, sent: now?.sent ?? [] };
          // A clash stays open until it is answered; a refused change gets another try.
          if (now?.problem?.kind === "clash") entry.problem = now.problem;
          await records.put(entry);
        }
        await counters.put(count, "edit");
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
    changed(changes.map(({ table }) => table));
  }

  /** Replaces one entry based on how it is now, in one step. Returning null removes it.
   * Says whether it was still there. */
  async function revise(entry: Entry, next: (now: Entry) => Entry | null): Promise<boolean> {
    const tx = await begin("readwrite");
    const records = tx.objectStore("records");
    const now = await records.get([entry.owner, entry.table, entry.key]);
    const then = now && next(now);
    if (now) {
      if (then) await records.put(then);
      else await records.delete([entry.owner, entry.table, entry.key]);
    }
    await tx.done;
    // Which versions were sent isn't shown anywhere, so nothing has to be read again for it.
    if (now && !(then && JSON.stringify({ ...now, sent: [] }) === JSON.stringify({ ...then, sent: [] }))) changed([entry.table]);
    return now !== undefined;
  }

  /** Puts the server's record in the place of a new one that is the same thing,
   * and moves whatever belongs to the new one over to it, in one step.
   * False, and nothing done, when either was changed or deleted here meanwhile. */
  async function join(entry: Entry, theirs: Row): Promise<boolean> {
    const { owner, table } = entry;
    const tx = await begin("readwrite");
    const [records, counters] = [tx.objectStore("records"), tx.objectStore("counters")];
    const key = keyOf(table, theirs);
    const [now, there] = [await records.get([owner, table, entry.key]), await records.get([owner, table, key])];
    const mine = now?.row;
    const possible = mine && now.edit === entry.edit && there?.row !== null;
    if (possible) {
      await records.delete([owner, table, entry.key]);
      const kept: Entry = there?.order === undefined ? { owner, table, key, row: theirs, base: theirs, edit: there?.edit ?? 0, sent: [] } : there;
      // In use here, so it is brought back if it was archived there.
      if (kept.row!.is_archived && !mine.is_archived) {
        const count = Number((await counters.get("edit")) ?? 0) + 1;
        await counters.put(count, "edit");
        Object.assign(kept, { row: { ...kept.row, is_archived: false, updated_at: stamp() }, order: kept.order ?? count, edit: count });
      }
      await records.put(kept);
      await counters.put(String(theirs.id), joinedKey(owner, table, mine.id));
      for (const [child, link] of Object.entries(LINKS) as [TableName, readonly [string, TableName]][]) {
        if (link[1] !== table) continue;
        for (const other of await records.index("table").getAll([owner, child])) {
          if (other.row?.[link[0]] !== mine.id) continue;
          const { problem, ...rest } = other;
          // One that was refused gets another try, now that what it needs is there.
          await records.put({ ...rest, ...(problem?.kind === "clash" && { problem }), row: { ...other.row, [link[0]]: theirs.id } });
        }
      }
      // The order of a list names it too.
      for (const settings of await records.index("table").getAll([owner, "user_preferences"])) {
        const text = JSON.stringify(settings.row);
        const next = text.replaceAll(JSON.stringify(mine.id), JSON.stringify(theirs.id));
        if (settings.order !== undefined && next !== text) await records.put({ ...settings, row: JSON.parse(next) as Row | null });
      }
    }
    await tx.done;
    if (possible) changed();
    return Boolean(possible);
  }

  /** Takes over the server's records. Whatever still waits here is left alone. */
  async function takeOver(owner: string, tables: Map<TableName, Row[]>): Promise<void> {
    const tx = await begin("readwrite");
    const records = tx.objectStore("records");
    // Asked for often, and mostly nothing is new.
    const news = new Set<TableName>();
    for (const [table, rows] of tables) {
      const here = new Map((await records.index("table").getAll([owner, table])).map((entry) => [entry.key, entry]));
      for (const row of rows) {
        const key = keyOf(table, row);
        const now = here.get(key);
        here.delete(key);
        if (now?.order !== undefined) continue;
        if (now && JSON.stringify(now.base) === JSON.stringify(row)) continue;
        news.add(table);
        await records.put({ owner, table, key, row, base: row, edit: now?.edit ?? 0, sent: [] });
      }
      for (const gone of here.values()) {
        if (gone.order !== undefined) continue;
        news.add(table);
        await records.delete([owner, table, gone.key]);
      }
      const counters = tx.objectStore("counters");
      if (await counters.get(arrivedKey(owner, table))) continue;
      news.add(table);
      await counters.put(1, arrivedKey(owner, table));
    }
    await tx.done;
    if (news.size) changed([...news]);
  }

  return {
    save,
    revise,
    join,
    takeOver,
    async rows(owner: string, table: TableName): Promise<Row[]> {
      const tx = await begin("readonly");
      return (await tx.objectStore("records").index("table").getAll([owner, table])).flatMap((entry) => (entry.row ? [entry.row] : []));
    },
    /** Unsent changes in the order they were made, those with a problem included. */
    async waiting(owner: string): Promise<Entry[]> {
      return (await begin("readonly")).objectStore("records").index("waiting").getAll(IDBKeyRange.bound([owner, 0], [owner, Infinity]));
    },
    /** Takes one person's records off this device, unless a change still waits. Says whether it did. */
    async forget(owner: string): Promise<boolean> {
      const tx = await begin("readwrite");
      const records = tx.objectStore("records");
      const all = IDBKeyRange.bound([owner, ""], [owner, "\uffff"]);
      const waits = await records.index("waiting").count(IDBKeyRange.bound([owner, 0], [owner, Infinity]));
      if (!waits) {
        for (const key of await records.index("table").getAllKeys(all)) await records.delete(key);
        const counters = tx.objectStore("counters");
        for (const key of await counters.getAllKeys()) if (key.startsWith(`arrived ${owner} `) || key.startsWith(`joined ${owner} `)) await counters.delete(key);
      }
      await tx.done;
      return !waits;
    },
    /** Whether the server's records of all these tables have been here. Until then, an empty list says nothing. */
    async arrived(owner: string, tables: readonly TableName[]): Promise<boolean> {
      const counters = (await begin("readonly")).objectStore("counters");
      return (await Promise.all(tables.map((table) => counters.get(arrivedKey(owner, table))))).every(Boolean);
    },
    /** Tells of every change, here or in another window, and in which tables. Without them it may be any. */
    onChange(listener: (tables?: TableName[]) => void): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    close() {
      closed = true;
      windows?.close();
      connection.then((db) => db.close(), () => undefined);
    },
  };
}
