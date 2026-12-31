import type { Entry, Problem, Store } from "./store";
import { canMerge, hasSettings, isShared, LINKS, quietColumns, sameContent, sameThing, TABLES, together, type Row, type TableName } from "./tables";

/** No answer, or none that says anything about the change. It is tried again later. */
export class UnreachableError extends Error {}

/** The server answered but failed on this one record, so others may still get through. */
export class StuckError extends UnreachableError {}

/** The server read this change and said no. */
export class RefusedError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface Server {
  /** Every record of this person in one table. Throws rather than return a part. */
  all(owner: string, table: TableName): Promise<Row[]>;
  find(table: TableName, like: Row): Promise<Row | null>;
  insert(table: TableName, row: Row): Promise<Row>;
  /** Only if the record is still the given version. Null when it isn't. */
  update(table: TableName, base: Row, row: Row): Promise<Row | null>;
  remove(table: TableName, base: Row): Promise<boolean>;
}

const DUPLICATE = "23505";
export const MISSING_LINK = "23503";
const NOT_ALLOWED = "42501";
/** What a record belongs to isn't there. For a shared one the database only says that it isn't allowed. */
const lacksLink = ({ table }: Entry, { code }: RefusedError) => code === MISSING_LINK || (code === NOT_ALLOWED && isShared(table) && table in LINKS);

type Outcome = { confirmed: Row | null } | { problem: Problem };

/** To the microsecond, however the time is written. */
const moment = (time: unknown) => `${Date.parse(String(time))} ${(/\.(\d+)/.exec(String(time))?.[1] ?? "").padEnd(6, "0")}`;

/** What a new record without a version of its own is noted as once it is sent. */
const FIRST = "first";

/** Whether the server's record is this device's own earlier change. */
const isOurs = (entry: Entry, theirs: Row) => entry.sent.includes(FIRST) || entry.sent.some((version) => moment(version) === moment(theirs.updated_at));

async function deliver(server: Server, entry: Entry): Promise<Outcome> {
  const { table } = entry;
  let { row } = entry;
  const like = row ?? entry.base ?? keyRow(entry);
  let base = entry.base;
  // Settled in a few rounds: each one starts from what the server holds now.
  for (let round = 0; round < 4; round++) {
    if (row && base) {
      const updated = await server.update(table, base, row);
      if (updated) return { confirmed: updated };
    } else if (row) {
      try {
        return { confirmed: await server.insert(table, row) };
      } catch (error) {
        if (!(error instanceof RefusedError) || error.code !== DUPLICATE) throw error;
        // Another record has this name; this one isn't there at all.
        if (!(await server.find(table, like))) throw error;
      }
    } else if (base && (await server.remove(table, base))) {
      return { confirmed: null };
    }
    const theirs = await server.find(table, like);
    if (!theirs && (!row || quietColumns(table))) return { confirmed: null };
    if (theirs && row && sameContent(table, row, theirs)) return { confirmed: theirs };
    // Whatever the other person did with it meanwhile, it still goes.
    const goes = !row && quietColumns(table) !== undefined;
    if (!goes && (!theirs || !isOurs(entry, theirs))) {
      const both = row && theirs && together(table, base, row, theirs);
      if (!both) return { problem: { kind: "clash", theirs } };
      row = both;
    }
    base = theirs;
  }
  throw new StuckError("The record keeps changing");
}

function keyRow(entry: Entry): Row {
  const values = JSON.parse(entry.key) as string[];
  return { user_id: entry.owner, ...Object.fromEntries(TABLES[entry.table].key.map((column, i) => [column, values[i]])) };
}

/** Sends what waits, oldest first. A change leaves the line only when the
 * server confirmed it; anything else stays, with the reason when there is one.
 * One that the server fails on doesn't hold up the others: it is thrown at the end. */
export async function send(store: Store, server: Server, owner: string): Promise<void> {
  // Settings go last: they name records that may first be joined to others.
  const unsent = async () => (await store.waiting(owner)).filter((entry) => !entry.problem).sort((a, b) => Number(hasSettings(a.table)) - Number(hasSettings(b.table)));
  let line = await unsent();
  let stuck: StuckError | null = null;
  while (line.length > 0) {
    const linkMissing: [Entry, RefusedError][] = [];
    let again = false;
    for (const place of line) {
      // As it is now: since the line was read it may have been changed, or taken away before it ever left.
      let entry = place;
      const there = await store.revise(place, (now) => {
        const version = now.row?.updated_at ?? (now.row && !now.base && !TABLES[now.table].versioned ? FIRST : undefined);
        return (entry = typeof version === "string" && !now.sent.includes(version) ? { ...now, sent: [...now.sent, version] } : now);
      });
      if (!there || entry.problem || entry.order === undefined) continue;
      try {
        const outcome = await deliver(server, entry);
        if ("problem" in outcome) await store.revise(entry, (now) => ({ ...now, problem: outcome.problem }));
        else await store.revise(entry, (now) => confirm(now, entry, outcome.confirmed));
      } catch (error) {
        if (error instanceof StuckError) {
          stuck = error;
          continue;
        }
        if (!(error instanceof RefusedError)) throw error;
        if (error.code === DUPLICATE && (await joined(store, server, entry))) {
          again = true;
          continue;
        }
        if (lacksLink(entry, error)) linkMissing.push([entry, error]);
        else await store.revise(entry, (now) => refuse(now, entry, error));
      }
    }
    // What was joined may have changed others that wait, also those that were refused.
    if (again) {
      line = await unsent();
      continue;
    }
    // Something it needs may have been sent after it: once more, as long as that helps.
    if (linkMissing.length === line.length || (stuck && linkMissing.length)) {
      // What it needs may be the one that is stuck, so it waits along.
      if (stuck) break;
      for (const [entry, error] of linkMissing) await store.revise(entry, (now) => refuse(now, entry, error));
      return;
    }
    line = linkMissing.map(([entry]) => entry);
  }
  if (stuck) throw stuck;
}

/** A new record whose name is taken by the same thing, added on another device, becomes that one. */
async function joined(store: Store, server: Server, entry: Entry): Promise<boolean> {
  const { row, base, owner, table } = entry;
  if (!row || base) return false;
  const theirs = (await server.all(owner, table)).find((other) => sameThing(table, row, other));
  return theirs !== undefined && store.join(entry, theirs);
}

function confirm(now: Entry, sent: Entry, server: Row | null): Entry | null {
  if (now.edit !== sent.edit) {
    // Deleted by the other person: a change made meanwhile doesn't bring it back.
    if (!server && sent.row && quietColumns(now.table)) return null;
    const next = { ...now, base: server, sent: now.sent.filter((version) => version === now.row?.updated_at) };
    // What the server took in from another device belongs in the newer change too.
    if (!canMerge(now.table) || !now.row || !sent.row || !server) return next;
    const row = together(now.table, sent.row, now.row, server);
    return row ? { ...next, row } : { ...next, problem: { kind: "clash", theirs: server } };
  }
  if (!server) return null;
  return { owner: now.owner, table: now.table, key: now.key, row: server, base: server, edit: now.edit, sent: [] };
}

function refuse(now: Entry, sent: Entry, error: RefusedError): Entry {
  return now.edit === sent.edit ? { ...now, problem: { kind: "refused", code: error.code, message: error.message } } : now;
}

/** Loads all of these tables, or changes nothing. */
async function receive(store: Store, server: Server, owner: string, tables: readonly TableName[]): Promise<void> {
  const loaded = await Promise.all(tables.map(async (table) => [table, await server.all(owner, table)] as const)).catch((error: unknown) => {
    // Whatever kept one list back, nothing is known yet, and it is tried again.
    throw new UnreachableError("Not everything could be loaded", { cause: error });
  });
  await store.takeOver(owner, new Map(loaded));
}

let running: Promise<unknown> = Promise.resolve();

/** Sending and loading never overlap, in this window or another: a list
 * loaded before a change arrived would make that change disappear here. */
function oneAtATime(work: () => Promise<void>): Promise<void> {
  const next = running.then(async () => {
    if (typeof navigator !== "undefined" && navigator.locks) await navigator.locks.request("lauva-day-sync", work);
    else await work();
  });
  running = next.catch(() => undefined);
  return next;
}

export const sendWaiting = (store: Store, server: Server, owner: string) => oneAtATime(() => send(store, server, owner));

export const sync = (store: Store, server: Server, owner: string, tables: readonly TableName[]) =>
  oneAtATime(async () => {
    let stuck: StuckError | null = null;
    try {
      await send(store, server, owner);
    } catch (error) {
      if (!(error instanceof StuckError)) throw error;
      stuck = error;
    }
    await receive(store, server, owner, tables);
    if (stuck) throw stuck;
  });

/** The person's answer to a change that couldn't be sent. */
export async function settle(store: Store, entry: Entry, answer: "keep mine" | "take theirs" | "try again" | "discard"): Promise<void> {
  await store.revise(entry, (now) => {
    const { problem, ...rest } = now;
    // Edited or answered elsewhere since it was shown.
    if (!problem || now.edit !== entry.edit) return now;
    if (problem.kind === "clash") {
      if (answer === "keep mine") return problem.theirs || now.row ? { ...rest, base: problem.theirs, sent: [] } : null;
      if (answer === "take theirs") return problem.theirs ? settled(now, problem.theirs) : null;
      return now;
    }
    if (answer === "try again") return rest;
    if (answer === "discard") return now.base ? settled(now, now.base) : null;
    return now;
  });
}

const settled = (now: Entry, row: Row): Entry => ({ owner: now.owner, table: now.table, key: now.key, row, base: row, edit: now.edit, sent: [] });
