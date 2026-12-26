// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import { sync } from "@/data/sync";
import { TABLE_NAMES } from "@/data/tables";
import { openTrial } from "./trial";

afterEach(() => void vi.useRealTimers());

async function visit(moment: string, note?: string) {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(moment) });
  const { store, server, owner } = await openTrial();
  await sync(store, server, owner, TABLE_NAMES);
  if (note) {
    await store.save(owner, [{ table: "stool_logs", row: { id: crypto.randomUUID(), date: "2026-12-24", logged_at: new Date().toISOString(), bristol_scores: [4], characteristics: [], hygiene: [], symptoms: [], note } }]);
    await sync(store, server, owner, TABLE_NAMES);
  }
  const stools = await store.rows(owner, "stool_logs");
  store.close();
  return { owner, mine: stools.some((stool) => stool.note === "Mine"), newest: stools.map((stool) => String(stool.date)).sort().at(-1) };
}

it("keeps what was added until the day ends, then starts again with recent records", async () => {
  const { owner } = await visit("2026-12-24T10:00", "Mine");
  expect(await visit("2026-12-24T22:00")).toMatchObject({ mine: true, newest: "2026-12-24" });
  expect(await visit("2026-12-25T01:30")).toMatchObject({ mine: true, newest: "2026-12-24" });
  expect(await visit("2027-01-24T10:00")).toMatchObject({ mine: false, newest: "2027-01-23" });
  // Those of the earlier day are off the device.
  const { store, owner: next } = await openTrial();
  expect([await store.rows(owner, "stool_logs"), await store.arrived(owner, ["stool_logs"])]).toEqual([[], false]);
  expect(await store.rows(next, "stool_logs")).not.toHaveLength(0);
  store.close();
});

it("starts again when it can't tell which day the kept records are from", async () => {
  window.localStorage.setItem("lauva-day-trial", "[]");
  expect(await visit("2027-02-10T10:00")).toMatchObject({ mine: false, newest: "2027-02-09" });
});

it("starts again when the kept records are of other sample data", async () => {
  const day = "2027-03-10";
  window.localStorage.setItem("lauva-day-trial", JSON.stringify({ owner: `trial ${day} 0`, rows: [["stool_logs", { id: crypto.randomUUID(), user_id: "me", date: day, note: "Mine" }]] }));
  expect(await visit(`${day}T10:00`)).toMatchObject({ mine: false, newest: "2027-03-09" });
});
