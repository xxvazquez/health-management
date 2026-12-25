// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { DataProvider, useData, type Source } from "./DataProvider";
import type { Row } from "./tables";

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

const TABLES = ["stool_options"] as const;
