// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useEffect } from "react";
import { DataProvider, useData, type Source } from "./DataProvider";
import type { Row, TableName } from "./tables";

afterEach(cleanup);

it("says stored only once the screen has it, also when another reading overtakes", async () => {
  let stored: Row[] = [{ id: "a", label: "before" }];
  let changed = () => {};
  let held: (() => void)[] | null = null;
  const store = {
    waiting: async () => [],
    arrived: async () => true,
    rows: async () => {
      const now = stored;
      if (held) await new Promise<void>((go) => held!.push(go));
      return now;
    },
    save: async () => {
      stored = [{ id: "a", label: "after" }];
      changed();
    },
    onChange: (listener: () => void) => ((changed = listener), () => {}),
  };
  const never = { reach: () => new Promise(() => {}) };
  const source = { store, server: new Proxy({}, { get: () => never.reach }), owner: "o" } as unknown as Source;

  let save: () => Promise<void>;
  function Label() {
    const data = useData();
    save = () => data.save([]);
    return <p>{String(data.rows("stool_options")[0]?.label)}</p>;
  }
  await act(async () => void render(<DataProvider source={source} tables={TABLES}><Label /></DataProvider>));
  expect(screen.getByText("before")).toBeTruthy();

  held = [];
  let done = false;
  await act(async () => void save().then(() => (done = true)));
  await act(async () => changed());
  const [first, second] = held;
  await act(async () => first());
  expect([done, screen.queryByText("after") !== null]).toEqual([false, false]);
  await act(async () => second());
  expect([done, screen.queryByText("after") !== null]).toEqual([true, true]);
});

it("reads only what changed, also for a reading that was overtaken, and leaves the rest as it is", async () => {
  const stored: Record<string, string> = { stool_options: "a", stool_logs: "b", checkins: "c" };
  let changed: (tables?: TableName[]) => void = () => {};
  const read: string[] = [];
  const store = {
    waiting: async () => [],
    arrived: async () => true,
    rows: async (_: string, table: TableName) => (read.push(table), [{ id: stored[table] }]),
    onChange: (listener: typeof changed) => ((changed = listener), () => {}),
  };
  const source = { store, server: new Proxy({}, { get: () => () => new Promise(() => {}) }), owner: "o" } as unknown as Source;
  const all = ["stool_options", "stool_logs", "checkins"] as const;
  let now: Row[][] = [];
  function Look() {
    const { rows } = useData();
    useEffect(() => void (now = all.map(rows)));
    return null;
  }
  await act(async () => void render(<DataProvider source={source} tables={all}><Look /></DataProvider>));
  const [, , untouched] = now;
  read.length = 0;
  await act(async () => {
    stored.stool_options = "a2";
    changed(["stool_options"]);
    stored.stool_logs = "b2";
    changed(["stool_logs"]);
  });
  expect(now).toEqual([[{ id: "a2" }], [{ id: "b2" }], [{ id: "c" }]]);
  expect(now[2]).toBe(untouched);
  expect(read).not.toContain("checkins");
});

const TABLES = ["stool_options"] as const;
