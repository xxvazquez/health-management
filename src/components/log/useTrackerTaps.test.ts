// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { useCallback, useState } from "react";
import { getAllLogs, clearAllDataInternal, putLogInternal } from "@/lib/db/indexedDb";
import type { LogCandidate } from "@/lib/logCandidates";
import { makeLog } from "@/lib/testFixtures";
import type { RawLog } from "@/lib/types";
import { usePendingWrites } from "@/lib/usePendingWrites";
import type { ItemType } from "@/taxonomy/categories";
import type { UndoOffer } from "./UndoToast";
import { useTrackerTaps } from "./useTrackerTaps";

vi.mock("@/lib/haptic", () => ({ haptic: () => {} }));

const DAY = "2026-06-15";
const MORNING = "2026-06-15T07:00:00.000Z";
const candidate = (id: string, itemType: ItemType): LogCandidate => ({ key: id, item: id, itemType, category: "C", itemIdentity: id, count: 0 });
const headache = candidate("Headache", "outcome");
const zinc = candidate("Zinc", "supplement");
const read = candidate("Read", "habit");
const sleep = candidate("Sleep", "habit");

/** The page's wiring over a real local database. */
async function setup(rows: RawLog[] = []) {
  for (const row of rows) await putLogInternal(row);
  const offers: UndoOffer[] = [];
  const hook = renderHook(
    ({ date }) => {
      const [logs, setLogs] = useState(rows);
      const refresh = useCallback(async () => setLogs(await getAllLogs()), []);
      const { isBusy, run } = usePendingWrites({ onFailure: refresh });
      return useTrackerTaps({
        logs,
        date,
        time: "12:00",
        readOnly: false,
        onSignIn: () => {},
        isBusy,
        run,
        afterWrite: refresh,
        offerUndo: (o) => void offers.push(o),
        dismissUndo: () => {},
      });
    },
    { initialProps: { date: DAY } },
  );
  const saved = async () => (await getAllLogs()).map((l) => ({ id: l.identity, item: l.itemIdentity, date: l.date, value: l.value, at: l.updatedAt })).sort((a, b) => a.id.localeCompare(b.id));
  return { ...hook, offers, saved, undo: () => act(() => offers.at(-1)!.undo()) };
}
const row = (id: string, c: LogCandidate, value = 1, at = MORNING) => makeLog({ identity: id, itemIdentity: c.itemIdentity, itemType: c.itemType, date: DAY, value, updatedAt: at });
const snap = (l: RawLog) => ({ id: l.identity, item: l.itemIdentity, date: l.date, value: l.value, at: l.updatedAt });
/** Past the pause that groups quick taps, and the write after it. */
const settle = () => act(() => new Promise((r) => setTimeout(r, 650)));

beforeEach(async () => {
  await clearAllDataInternal();
});
afterEach(cleanup);

describe("useTrackerTaps: Undo", () => {
  it("removes only the symptom entry just added", async () => {
    const other = row("kept", candidate("Fatigue", "outcome"), 2);
    const { result, saved, undo, offers } = await setup([other]);
    act(() => result.current.cycleSymptom(headache));
    expect(result.current.levelOf("Headache")).toBe(1);
    expect(offers.at(-1)!.message).toBe("Headache, level 1");
    await settle();
    expect(await saved()).toHaveLength(2);
    await undo();
    expect(result.current.levelOf("Headache")).toBeNull();
    await waitFor(async () => expect(await saved()).toEqual([snap(other)]));
  });

  it("takes back one tap of several, before anything was saved", async () => {
    const { result, saved, undo } = await setup();
    act(() => result.current.cycleSymptom(headache));
    act(() => result.current.cycleSymptom(headache));
    await undo();
    await settle();
    expect((await saved()).map((l) => l.value)).toEqual([1]);
    expect(result.current.levelOf("Headache")).toBe(1);
  });

  it("puts a cleared symptom back with its own entry and time", async () => {
    const before = row("h1", headache, 3);
    const { result, saved, undo } = await setup([before]);
    act(() => result.current.cycleSymptom(headache));
    await settle();
    expect(await saved()).toEqual([]);
    await undo();
    await settle();
    expect(await saved()).toEqual([snap(before)]);
    expect(result.current.levelOf("Headache")).toBe(3);
  });

  it("returns a raised level without touching the entry's time", async () => {
    const before = row("h1", headache, 1);
    const { result, saved, undo } = await setup([before]);
    act(() => result.current.cycleSymptom(headache));
    await settle();
    expect((await saved())[0]).toMatchObject({ id: "h1", value: 2 });
    await undo();
    await settle();
    expect(await saved()).toEqual([snap(before)]);
  });

  it("removes the added dose and keeps the earlier ones, and restores cleared ones", async () => {
    const doses = [row("d1", zinc), row("d2", zinc, 1, "2026-06-15T19:00:00.000Z")];
    const { result, saved, undo } = await setup(doses);
    act(() => result.current.cycleDose(zinc));
    await settle();
    expect(await saved()).toHaveLength(3);
    await undo();
    await settle();
    expect(await saved()).toEqual(doses.map(snap));

    act(() => result.current.cycleDose(zinc));
    await settle();
    act(() => result.current.cycleDose(zinc));
    await settle();
    expect(await saved()).toEqual([]);
    await undo();
    await settle();
    expect((await saved()).filter((l) => ["d1", "d2"].includes(l.id))).toEqual(doses.map(snap));
    expect(result.current.dosesOf("Zinc")).toBe(3);
  });

  it("leaves a dose that arrived from another device meanwhile", async () => {
    const { result, saved, undo } = await setup();
    act(() => result.current.cycleDose(zinc));
    await settle();
    const synced = row("synced", zinc);
    await putLogInternal(synced);
    await undo();
    await waitFor(async () => expect(await saved()).toEqual([snap(synced)]));
  });

  it("puts a cleared habit back exactly, and takes a new tick away", async () => {
    const before = row("r1", read);
    const { result, saved, undo, offers } = await setup([before]);
    act(() => result.current.toggle(read));
    await waitFor(() => expect(offers).toHaveLength(1));
    expect(await saved()).toEqual([]);
    await undo();
    await waitFor(async () => expect(await saved()).toEqual([snap(before)]));
  });

  it("returns a Sleep band to the exact minutes logged before", async () => {
    const before = row("s1", sleep, 437);
    const { result, saved, undo, offers } = await setup([before]);
    act(() => result.current.setBand(sleep, 330, false));
    await waitFor(() => expect(offers).toHaveLength(1));
    expect((await saved())[0].value).toBe(330);
    await undo();
    await waitFor(async () => expect(await saved()).toEqual([snap(before)]));
  });
});

describe("useTrackerTaps: changing day", () => {
  it("saves a tap, and undoes it, on the day it was made", async () => {
    const { result, rerender, saved, undo } = await setup();
    act(() => result.current.cycleSymptom(headache));
    rerender({ date: "2026-06-14" });
    expect(result.current.levelOf("Headache")).toBeNull();
    await settle();
    expect((await saved()).map((l) => l.date)).toEqual([DAY]);
    await undo();
    await waitFor(async () => expect(await saved()).toEqual([]));
  });
});
