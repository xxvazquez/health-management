import { RefusedError, UnreachableError, type Server } from "./sync";
import { isShared, keyOf, LINKS, sameName, TABLE_NAMES, TABLES, type Row, type TableName } from "./tables";

/** Stands in for the database: the rules that saving depends on, in memory.
 * For tests and for trying Day with sample data, never for real ones. */
export function imitateServer(changed: () => void = () => undefined) {
  const tables = new Map<TableName, Map<string, Row>>(TABLE_NAMES.map((name) => [name, new Map()]));
  const calls: string[] = [];
  const state = {
    /** Fails the next so many changes: before the server saw it, or after it saved it. */
    lose: null as null | { when: "before" | "after"; times: number },
    down: false,
    /** Runs while a change is on its way. */
    meanwhile: null as null | (() => Promise<unknown>),
  };
  const place = (table: TableName, row: Row) => (isShared(table) ? keyOf(table, row) : `${String(row.user_id)} ${keyOf(table, row)}`);
  /** A shared record is the same for both people, but for whose device it is on. */
  const forOwner = (table: TableName, owner: unknown, row: Row): Row => (isShared(table) ? { ...row, user_id: owner } : row);
  const copy = (row: Row): Row => ({ ...row, ...(row.updated_at ? { updated_at: String(row.updated_at).replace("Z", "+00:00") } : {}) });

  async function change<T>(what: string, act: () => T): Promise<T> {
    calls.push(what);
    const lose = state.lose && state.lose.times > 0 ? state.lose : null;
    if (lose) lose.times -= 1;
    if (state.down || lose?.when === "before") throw new UnreachableError("No connection");
    const result = act();
    changed();
    const during = state.meanwhile;
    state.meanwhile = null;
    await during?.();
    if (lose) throw new UnreachableError("Connection lost");
    return result;
  }

  const same = (table: TableName, base: Row, held: Row | undefined) =>
    held !== undefined && (TABLES[table].versioned ? held.updated_at === copy(base).updated_at : JSON.stringify(forOwner(table, base.user_id, held)) === JSON.stringify(base));

  const server: Server = {
    async all(owner, table) {
      if (state.down) throw new UnreachableError("No connection");
      return [...tables.get(table)!.values()].filter((row) => isShared(table) || row.user_id === owner).map((row) => forOwner(table, owner, row));
    },
    async find(table, like) {
      if (state.down) throw new UnreachableError("No connection");
      const held = tables.get(table)!.get(place(table, like));
      return held ? forOwner(table, like.user_id, held) : null;
    },
    insert: (table, row) =>
      change(`insert ${table}`, () => {
        const rows = tables.get(table)!;
        const taken = [...rows.values()].some((held) => row.name && !isShared(table) && held.user_id === row.user_id && held.item_type === row.item_type && sameName(held, row)) || [...rows.values()].some((held) => row.label && held.user_id === row.user_id && held.kind === row.kind && held.label === row.label);
        if (rows.has(place(table, row)) || taken) throw new RefusedError("23505", "duplicate key");
        const link = LINKS[table];
        if (link && row[link[0]] && !tables.get(link[1])!.has(place(link[1], { user_id: row.user_id, id: row[link[0]] }))) throw new RefusedError("23503", "missing link");
        if (table === "blood_pressure" && Number(row.systolic) > 300) throw new RefusedError("23514", "check failed");
        rows.set(place(table, row), copy(row));
        return copy(row);
      }),
    update: (table, base, row) =>
      change(`update ${table}`, () => {
        if (!same(table, base, tables.get(table)!.get(place(table, base)))) return null;
        tables.get(table)!.set(place(table, base), copy(row));
        return copy(row);
      }),
    remove: (table, base) => change(`remove ${table}`, () => same(table, base, tables.get(table)!.get(place(table, base))) && tables.get(table)!.delete(place(table, base))),
  };
  return { server, state, calls, rows: (table: TableName) => [...tables.get(table)!.values()], put: (table: TableName, row: Row) => void tables.get(table)!.set(place(table, row), copy(row)), drop: (table: TableName, row: Row) => tables.get(table)!.delete(place(table, row)) };
}
