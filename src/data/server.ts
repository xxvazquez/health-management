import type { SupabaseClient } from "@supabase/supabase-js";
import { PAGE_SIZE } from "@/lib/supabase/paged";
import { RefusedError, StuckError, UnreachableError, type Server } from "./sync";
import { isShared, quietColumns, sendable, TABLES, type Row, type TableName } from "./tables";

const TIMEOUT_MS = 20_000;

interface Answer<T> {
  data: T | null;
  error: { code?: string; message: string } | null;
  status: number;
  count?: number | null;
}

/** Says nothing about this one request: a lost connection, an expired sign-in, a server that is overloaded or paused. */
const GENERAL = new Set([0, 401, 408, 425, 429, 502, 503, 504]);

/** Only a clear no from the database counts as one. Everything else is tried again. */
function read<T>({ data, error, status }: Answer<T>): T {
  if (!error) return data as T;
  if (GENERAL.has(status) || status < 400) throw new UnreachableError(error.message);
  if (status < 500 && error.code) throw new RefusedError(error.code, error.message);
  throw new StuckError(error.message);
}

interface Query {
  eq(column: string, value: unknown): Query;
  is(column: string, value: null): Query;
}

function where<Q>(query: Q, columns: Row): Q {
  let narrowed = query as unknown as Query;
  for (const [column, value] of Object.entries(columns)) narrowed = value === null || value === undefined ? narrowed.is(column, null) : narrowed.eq(column, value);
  return narrowed as unknown as Q;
}

const keys = (table: TableName) => (isShared(table) ? TABLES[table].key : ["user_id", ...TABLES[table].key]);
const identity = (table: TableName, row: Row): Row => Object.fromEntries(keys(table).map((column) => [column, row[column]]));

/** A shared record leaves without the user_id it has on this device, and gets it on arrival. */
function outgoing(table: TableName, row: Row): Row {
  const { user_id, ...rest } = sendable(table, row);
  return isShared(table) ? rest : { user_id, ...rest };
}
const arriving = <R extends Row | null>(table: TableName, owner: unknown, row: R): R => (row && isShared(table) ? { ...row, user_id: owner } : row);

/** The exact version last seen: its time of saving, or where the table has none the values that can change. */
function version(table: TableName, base: Row): Row {
  const quiet = quietColumns(table);
  if (quiet) return { ...identity(table, base), ...Object.fromEntries(quiet.map((column) => [column, base[column]])) };
  return TABLES[table].versioned ? { ...identity(table, base), updated_at: base.updated_at } : outgoing(table, base);
}

/** The only place that writes records to the database. `onAdded` hears of each new one that is there. */
export function supabaseServer(client: SupabaseClient, onAdded?: (table: TableName, row: Row) => void): Server {
  const signal = () => AbortSignal.timeout(TIMEOUT_MS);
  /** To a stranger the database answers "no such record", not "no". Taken as
   * an answer, that would make records disappear here. */
  const as = async (owner: unknown) => {
    const { data } = await client.auth.getSession();
    if (!owner || data.session?.user.id !== owner) throw new UnreachableError("Not signed in");
  };
  return {
    async all(owner, table) {
      await as(owner);
      const rows: Row[] = [];
      let total = 0;
      do {
        let query = client.from(table).select("*", { count: "exact" });
        if (!isShared(table)) query = query.eq("user_id", owner);
        for (const column of keys(table)) query = query.order(column);
        const answer = (await query.range(rows.length, rows.length + PAGE_SIZE - 1).abortSignal(signal())) as Answer<Row[]>;
        const page = read(answer);
        total = answer.count ?? 0;
        rows.push(...page.map((row) => arriving(table, owner, row)));
        if (page.length === 0) break;
      } while (rows.length < total);
      if (rows.length !== total) throw new UnreachableError(`${table} changed while loading`);
      return rows;
    },
    async find(table, like) {
      await as(like.user_id);
      return arriving(table, like.user_id, read((await where(client.from(table).select("*"), identity(table, like)).abortSignal(signal()).maybeSingle()) as Answer<Row | null>));
    },
    async insert(table, row) {
      await as(row.user_id);
      const added = read((await client.from(table).insert(outgoing(table, row)).select().abortSignal(signal()).single()) as Answer<Row>);
      onAdded?.(table, added);
      return arriving(table, row.user_id, added);
    },
    async update(table, base, row) {
      await as(base.user_id);
      const { id, ...columns } = outgoing(table, row);
      const values = TABLES[table].key.some((column) => column === "id") ? { id, ...columns } : columns;
      return arriving(table, base.user_id, read((await where(client.from(table).update(values), version(table, base)).select().abortSignal(signal())) as Answer<Row[]>)[0] ?? null);
    },
    async remove(table, base) {
      await as(base.user_id);
      return read((await where(client.from(table).delete(), version(table, base)).select().abortSignal(signal())) as Answer<Row[]>).length > 0;
    },
  };
}
