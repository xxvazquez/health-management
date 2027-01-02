"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Change, Entry, Store } from "./store";
import { sendWaiting, settle, StuckError, sync, type Server } from "./sync";
import type { Row, TableName } from "./tables";

export interface Source {
  store: Store;
  server: Server;
  owner: string;
  /** Sample data, to be labelled as such. */
  example?: boolean;
}

interface Data {
  /** Whose records these are. */
  owner: string;
  rows: (table: TableName) => Row[];
  /** What is stored at this moment, also when the screen hasn't caught up yet. */
  read: (table: TableName) => Promise<Row[]>;
  /** Changes the server doesn't have yet, those that need an answer included. */
  waiting: Entry[];
  /** Whether the person's records have been here. Until then nothing can be said about them, or added. */
  arrived: boolean;
  /** The last attempt to reach the server failed. */
  unreachable: boolean;
  tryAgain: () => void;
  /** Sends what waits and looks whether the server has anything new in these tables. */
  look: (tables: readonly TableName[]) => Promise<void>;
  /** Resolves once stored on this device and visible in rows(); sending follows by itself. */
  save: (changes: Change[]) => Promise<void>;
  answer: (entry: Entry, answer: Parameters<typeof settle>[2]) => Promise<void>;
}

const Context = createContext<Data | null>(null);
const RETRY_MS = 30_000;

export function useData(): Data {
  const data = useContext(Context);
  if (!data) throw new Error("useData needs a DataProvider");
  return data;
}

/** Keeps the given tables on screen and in step with the server. */
export function DataProvider({ source, tables, children }: { source: Source; tables: readonly TableName[]; children: ReactNode }) {
  const { store, server, owner } = source;
  const [loaded, setLoaded] = useState<{ rows: Map<TableName, Row[]>; waiting: Entry[]; arrived: boolean } | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  /** The last loading didn't get through, so it is due again. */
  const behind = useRef(false);
  /** The latest reading. Every change in the store starts one, so whoever made the change waits for this. */
  const newest = useRef<Promise<void>>(Promise.resolve());
  /** Tables that changed and aren't on screen yet. One leaves only once a reading that began after its change is shown. */
  const due = useRef(new Set<TableName>());

  // A slower, older reading never replaces a newer one: it waits for that one instead,
  // so whoever asked for it finds the screen up to date. It reads what that one would have.
  // A table that didn't change keeps its rows, and so everything calculated from them.
  const load = useCallback((changed: readonly TableName[] = tables): Promise<void> => {
    for (const table of changed) due.current.add(table);
    const read = async () => {
      const some = tables.filter((table) => due.current.has(table));
      const [waiting, arrived, ...rows] = await Promise.all([store.waiting(owner), store.arrived(owner, tables), ...some.map((table) => store.rows(owner, table))]);
      if (newest.current !== reading) return newest.current;
      due.current.clear();
      setLoaded((now) => ({ waiting, arrived, rows: new Map([...(now?.rows ?? []), ...some.map((table, i) => [table, rows[i]] as const)]) }));
    };
    const reading: Promise<void> = read();
    newest.current = reading;
    return reading;
  }, [store, owner, tables]);

  /** Sends what waits, and with `whole` loads everything too. */
  const reach = useCallback(
    async (whole: boolean) => {
      try {
        await (whole ? sync(store, server, owner, tables) : sendWaiting(store, server, owner));
        if (whole) behind.current = false;
        setUnreachable(behind.current);
      } catch (error) {
        if (whole) behind.current = !(error instanceof StuckError);
        setUnreachable(true);
      }
    },
    [store, server, owner, tables],
  );

  useEffect(() => {
    const everything = () => void reach(true);
    const visible = () => document.visibilityState === "visible" && everything();
    const stop = store.onChange((changed) => void load(changed));
    void load();
    everything();
    window.addEventListener("online", everything);
    document.addEventListener("visibilitychange", visible);
    const retry = window.setInterval(async () => {
      if (behind.current && document.visibilityState === "visible") everything();
      else if ((await store.waiting(owner)).some((entry) => !entry.problem)) void reach(false);
    }, RETRY_MS);
    return () => {
      stop();
      window.removeEventListener("online", everything);
      document.removeEventListener("visibilitychange", visible);
      window.clearInterval(retry);
    };
  }, [store, owner, load, reach]);

  const data = useMemo<Data>(
    () => ({
      owner,
      rows: (table) => loaded?.rows.get(table) ?? [],
      read: (table) => store.rows(owner, table),
      waiting: loaded?.waiting ?? [],
      arrived: loaded?.arrived ?? false,
      unreachable,
      tryAgain() {
        setUnreachable(false);
        void reach(true);
      },
      // Without a connection the next look comes soon enough, so it says nothing.
      look: (some) => sync(store, server, owner, some).catch(() => undefined),
      async save(changes) {
        await store.save(owner, changes);
        await newest.current;
        void reach(false);
      },
      async answer(entry, answer) {
        await settle(store, entry, answer);
        await newest.current;
        void reach(false);
      },
    }),
    [loaded, unreachable, store, server, owner, reach],
  );
  return <Context.Provider value={data}>{loaded && children}</Context.Provider>;
}
