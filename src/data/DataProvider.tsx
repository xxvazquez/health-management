"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Change, Entry, Store } from "./store";
import { sendWaiting, settle, sync, type Server } from "./sync";
import type { Row, TableName } from "./tables";

export interface Source {
  store: Store;
  server: Server;
  owner: string;
  /** Invented records, to be labelled as such. */
  example?: boolean;
}

interface Data {
  rows: (table: TableName) => Row[];
  /** What is stored at this moment, also when the screen hasn't caught up yet. */
  read: (table: TableName) => Promise<Row[]>;
  /** Changes the server doesn't have yet, those that need an answer included. */
  waiting: Entry[];
  /** The last attempt to reach the server failed. */
  unreachable: boolean;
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
  const [loaded, setLoaded] = useState<{ rows: Map<TableName, Row[]>; waiting: Entry[] } | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const newest = useRef<Promise<void>>(Promise.resolve());

  // A slower, older reading never replaces a newer one: it waits for that one instead,
  // so whoever asked for it finds the screen up to date.
  const load = useCallback((): Promise<void> => {
    const read = async () => {
      const [waiting, ...rows] = await Promise.all([store.waiting(owner), ...tables.map((table) => store.rows(owner, table))]);
      if (newest.current !== reading) return newest.current;
      setLoaded({ waiting, rows: new Map(tables.map((table, i) => [table, rows[i]])) });
    };
    const reading: Promise<void> = read();
    newest.current = reading;
    return reading;
  }, [store, owner, tables]);

  const reach = useCallback(
    async (work: typeof sync) => {
      try {
        await work(store, server, owner);
        setUnreachable(false);
      } catch {
        setUnreachable(true);
      }
    },
    [store, server, owner],
  );

  useEffect(() => {
    const everything = () => void reach(sync);
    const visible = () => document.visibilityState === "visible" && everything();
    const stop = store.onChange(() => void load());
    void load();
    everything();
    window.addEventListener("online", everything);
    document.addEventListener("visibilitychange", visible);
    const retry = window.setInterval(async () => {
      if ((await store.waiting(owner)).some((entry) => !entry.problem)) void reach(sendWaiting);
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
      rows: (table) => loaded?.rows.get(table) ?? [],
      read: (table) => store.rows(owner, table),
      waiting: loaded?.waiting ?? [],
      unreachable,
      async save(changes) {
        await store.save(owner, changes);
        await load();
        void reach(sendWaiting);
      },
      async answer(entry, answer) {
        await settle(store, entry, answer);
        await load();
        void reach(sendWaiting);
      },
    }),
    [loaded, unreachable, store, owner, load, reach],
  );
  return <Context.Provider value={data}>{loaded && children}</Context.Provider>;
}
