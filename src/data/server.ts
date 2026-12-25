import type { SupabaseClient } from "@supabase/supabase-js";
import { PAGE_SIZE } from "@/lib/supabase/paged";
import { RefusedError, StuckError, UnreachableError, type Server } from "./sync";
import { sendable, TABLES, type Row, type TableName } from "./tables";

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

const identity = (table: TableName, row: Row): Row => Object.fromEntries(["user_id", ...TABLES[table].key].map((column) => [column, row[column]]));

/** The exact version last seen: its time of saving, or every value where the table has none. */
const version = (table: TableName, base: Row): Row => (TABLES[table].versioned ? { ...identity(table, base), updated_at: base.updated_at } : sendable(base));

/** The only place that writes to the database. */
export function supabaseServer(client: SupabaseClient): Server {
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
        let query = client.from(table).select("*", { count: "exact" }).eq("user_id", owner);
        for (const column of ["user_id", ...TABLES[table].key]) query = query.order(column);
        const answer = (await query.range(rows.length, rows.length + PAGE_SIZE - 1).abortSignal(signal())) as Answer<Row[]>;
        const page = read(answer);
        total = answer.count ?? 0;
        rows.push(...page);
        if (page.length === 0) break;
      } while (rows.length < total);
      if (rows.length !== total) throw new UnreachableError(`${table} changed while loading`);
      return rows;
    },
    async find(table, like) {
      await as(like.user_id);
      return read((await where(client.from(table).select("*"), identity(table, like)).abortSignal(signal()).maybeSingle()) as Answer<Row | null>);
    },
    async insert(table, row) {
      await as(row.user_id);
      return read((await client.from(table).insert(sendable(row)).select().abortSignal(signal()).single()) as Answer<Row>);
    },
    async update(table, base, row) {
      await as(base.user_id);
      const { id, ...columns } = sendable(row);
      const values = TABLES[table].key.some((column) => column === "id") ? { id, ...columns } : columns;
      return read((await where(client.from(table).update(values), version(table, base)).select().abortSignal(signal())) as Answer<Row[]>)[0] ?? null;
    },
    async remove(table, base) {
      await as(base.user_id);
      return read((await where(client.from(table).delete(), version(table, base)).select().abortSignal(signal())) as Answer<Row[]>).length > 0;
    },
  };
}
