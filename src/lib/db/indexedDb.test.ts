import { describe, expect, it } from "vitest";
import {
  withDataLock,
  putItemInternal,
  putLogInternal,
  putDiaryEntryInternal,
  getItem,
  getItemIdentitiesWithHistory,
  deleteItemLocalInternal,
  enqueueOutboxInternal,
  hasOutboxEntriesSinceInternal,
  hasOutboxEntriesForTables,
  putWorkoutLogInternal,
  getAllWorkoutLogs,
  renameWorkoutLogsExerciseInternal,
  decrementDailyLogForMealInternal,
  decrementDailyLogInternal,
  setDailyDurationInternal,
  getAllLogs,
  readSnapshot,
  writeSnapshot,
  clearSnapshots,
  replaceAllDataInternal,
} from "./indexedDb";
import type { RawItem, RawLog, RawWorkoutLog } from "@/lib/types";
import { computeAssociationFromDateSets } from "@/lib/aggregations/patterns";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("withDataLock", () => {
  it("runs a single operation and returns its result", async () => {
    const result = await withDataLock(async () => 42);
    expect(result).toBe(42);
  });

  it("propagates a thrown error to the caller", async () => {
    await expect(
      withDataLock(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });

  it("serializes two operations submitted back-to-back — the second never starts before the first resolves", async () => {
    const order: string[] = [];
    const first = withDataLock(async () => {
      order.push("first:start");
      await sleep(20);
      order.push("first:end");
    });
    const second = withDataLock(async () => {
      order.push("second:start");
      order.push("second:end");
    });
    await Promise.all([first, second]);
    expect(order).toEqual(["first:start", "first:end", "second:start", "second:end"]);
  });

  it("does not jam the queue when an earlier operation rejects", async () => {
    const order: string[] = [];
    const failing = withDataLock(async () => {
      order.push("failing");
      throw new Error("expected failure");
    });
    const next = withDataLock(async () => {
      order.push("next");
      return "ok";
    });
    await expect(failing).rejects.toThrow("expected failure");
    await expect(next).resolves.toBe("ok");
    expect(order).toEqual(["failing", "next"]);
  });
});

function makeItem(identity: string): RawItem {
  return {
    identity,
    itemType: "habit",
    rawName: "Stretching",
    category: "Movement",
    categoryId: null,
    isArchived: false,
    createdDate: "2026-01-01",
    reminderTime: null,
    unit: null,
  };
}

describe("getItemIdentitiesWithHistory / deleteItemLocalInternal", () => {
  it("excludes an item with no logs or diary entries", async () => {
    await putItemInternal(makeItem("habit-no-history"));
    const withHistory = await getItemIdentitiesWithHistory();
    expect(withHistory.has("habit-no-history")).toBe(false);
  });

  it("includes an item with a log entry", async () => {
    await putItemInternal(makeItem("habit-with-log"));
    await putLogInternal({ identity: "log-1", itemIdentity: "habit-with-log", itemType: "habit", date: "2026-01-01", value: 1, updatedAt: "2026-01-01T08:00:00.000Z", mealTag: null, productId: null });
    const withHistory = await getItemIdentitiesWithHistory();
    expect(withHistory.has("habit-with-log")).toBe(true);
  });

  it("includes an item with only a diary entry, no logs", async () => {
    await putItemInternal(makeItem("habit-with-note"));
    await putDiaryEntryInternal({ identity: "diary-1", itemIdentity: "habit-with-note", itemType: "habit", date: "2026-01-01", content: "note", title: null, updatedAt: "2026-01-01T08:00:00.000Z" });
    const withHistory = await getItemIdentitiesWithHistory();
    expect(withHistory.has("habit-with-note")).toBe(true);
  });

  it("deleteItemLocalInternal removes the item's own row", async () => {
    await putItemInternal(makeItem("habit-to-delete"));
    expect(await getItem("habit-to-delete")).toBeDefined();
    await deleteItemLocalInternal("habit-to-delete");
    expect(await getItem("habit-to-delete")).toBeUndefined();
  });
});

// Regression coverage for the pullFromCloud race the app's architecture
// docs call out: a local write can land after pullFromCloud has already
// fetched its cloud snapshot but before it acquires the lock to install it.
// hasOutboxEntriesSinceInternal is how pullFromCloud detects that and
// retries instead of silently installing a stale snapshot over the write.
// See sync.test.ts for the full end-to-end version of this race.
describe("hasOutboxEntriesSinceInternal", () => {
  // Each test uses its own unique userId — the outbox store isn't cleared
  // between tests, so sharing "user-1" across tests would let an earlier
  // test's entry (created in the same millisecond, since Date.now()'s
  // resolution is coarse) leak into a later test's "since cutoff" check.
  it("is false when nothing has been enqueued for this user since the cutoff", async () => {
    const cutoff = Date.now();
    expect(await hasOutboxEntriesSinceInternal("since-cutoff-empty", cutoff)).toBe(false);
  });

  it("is true once an entry for this user is enqueued at/after the cutoff", async () => {
    const cutoff = Date.now();
    await withDataLock(() =>
      enqueueOutboxInternal({ userId: "since-cutoff-hit", table: "food_items", op: "upsert", payload: { id: "x" }, dedupeKey: "food_items:x" }),
    );
    expect(await hasOutboxEntriesSinceInternal("since-cutoff-hit", cutoff)).toBe(true);
  });

  it("ignores entries created before the cutoff", async () => {
    await withDataLock(() =>
      enqueueOutboxInternal({ userId: "since-cutoff-before", table: "food_items", op: "upsert", payload: { id: "y" }, dedupeKey: "food_items:y" }),
    );
    const cutoffAfterThatWrite = Date.now() + 1;
    expect(await hasOutboxEntriesSinceInternal("since-cutoff-before", cutoffAfterThatWrite)).toBe(false);
  });

  it("ignores entries belonging to a different user", async () => {
    const cutoff = Date.now();
    await withDataLock(() =>
      enqueueOutboxInternal({ userId: "since-cutoff-other-user", table: "food_items", op: "upsert", payload: { id: "z" }, dedupeKey: "food_items:z" }),
    );
    expect(await hasOutboxEntriesSinceInternal("since-cutoff-mine", cutoff)).toBe(false);
  });
});

function makeWorkoutLog(id: string, exercise: string): RawWorkoutLog {
  return { id, date: "2026-01-01", exercise, weightKg: 60, updatedAt: Date.now() };
}

// Regression coverage for: renaming a workout item used to silently break
// getItemIdentitiesWithHistory's "has history" match for it (workout logs
// store a denormalized exercise name, matched by normalizeName against the
// item's CURRENT rawName — see renameWorkoutLogsExerciseInternal's own doc
// comment) — which let the Manage page offer a hard delete for an item that
// actually had real logged history, permanently dead-lettering against
// Supabase's FK once synced.
describe("renameWorkoutLogsExerciseInternal", () => {
  it("reproduces the bug when a rename isn't cascaded, and the cascade fixes it", async () => {
    await putItemInternal({
      identity: "workout-item-1",
      itemType: "workout",
      rawName: "Squat",
      category: "Strength Training",
      categoryId: "cat-1",
      isArchived: false,
      createdDate: "2026-01-01",
      reminderTime: null,
      unit: "kg",
    });
    await putWorkoutLogInternal(makeWorkoutLog("workout-log-1", "Squat"));

    expect((await getItemIdentitiesWithHistory()).has("workout-item-1")).toBe(true);

    // Simulate an uncascaded rename (what the bug looked like): only the
    // item's own rawName changes, workoutLogs still say "Squat".
    await putItemInternal({
      identity: "workout-item-1",
      itemType: "workout",
      rawName: "Squats",
      category: "Strength Training",
      categoryId: "cat-1",
      isArchived: false,
      createdDate: "2026-01-01",
      reminderTime: null,
      unit: "kg",
    });
    expect((await getItemIdentitiesWithHistory()).has("workout-item-1")).toBe(false);

    // The fix: cascading the rename onto workoutLogs restores the match.
    await renameWorkoutLogsExerciseInternal("Squat", "Squats");
    const logs = await getAllWorkoutLogs();
    expect(logs.find((l) => l.id === "workout-log-1")?.exercise).toBe("Squats");
    expect((await getItemIdentitiesWithHistory()).has("workout-item-1")).toBe(true);
  });

  it("matches by normalizeName, not exact string equality, so a casing-only rename still cascades", async () => {
    await putWorkoutLogInternal(makeWorkoutLog("workout-log-2", "deadlift"));
    await renameWorkoutLogsExerciseInternal("Deadlift", "Deadlift (Conventional)");
    const logs = await getAllWorkoutLogs();
    expect(logs.find((l) => l.id === "workout-log-2")?.exercise).toBe("Deadlift (Conventional)");
  });

  it("leaves logs for other exercises untouched", async () => {
    await putWorkoutLogInternal(makeWorkoutLog("workout-log-3", "Bench Press"));
    await renameWorkoutLogsExerciseInternal("Squat", "Squats");
    const logs = await getAllWorkoutLogs();
    expect(logs.find((l) => l.id === "workout-log-3")?.exercise).toBe("Bench Press");
  });
});

function makeLog(id: string, overrides: Partial<RawLog> = {}): RawLog {
  return {
    identity: id,
    itemIdentity: "supp-1",
    itemType: "supplement",
    date: "2026-01-01",
    value: 1,
    updatedAt: "2026-01-01T08:00:00.000Z",
    mealTag: null,
    productId: null,
    ...overrides,
  };
}

// Regression coverage for the matching half of the loggedCountsForDate fix
// (src/lib/logCandidates.ts): a legacy untagged row counts as "logged"
// toward every meal tab, so this fallback is what makes tapping that chip
// to un-log it actually remove the right row instead of finding nothing.
describe("decrementDailyLogForMealInternal", () => {
  it("removes the exact tag match when one exists, not an untagged row", async () => {
    await putLogInternal(makeLog("log-exact-untagged", { mealTag: null }));
    await putLogInternal(makeLog("log-exact-morning", { mealTag: "Morning" }));
    const removed = await decrementDailyLogForMealInternal("supp-1", "2026-01-01", "Morning");
    expect(removed?.identity).toBe("log-exact-morning");
  });

  it("falls back to an untagged row when no exact tag match exists", async () => {
    await putLogInternal(makeLog("log-fallback-untagged", { itemIdentity: "supp-2", mealTag: null }));
    const removed = await decrementDailyLogForMealInternal("supp-2", "2026-01-01", "Afternoon");
    expect(removed?.identity).toBe("log-fallback-untagged");
  });

  it("returns null when there's nothing for that item/date at all", async () => {
    const removed = await decrementDailyLogForMealInternal("supp-nonexistent", "2026-01-01", "Morning");
    expect(removed).toBeNull();
  });
});

describe("setDailyDurationInternal keeps an edited entry's time", () => {
  const day = "2026-03-01";
  const symptomAt = `${day}T07:00:00.000Z`;

  it("changing a symptom's level keeps its identity and logged time", async () => {
    await putLogInternal(makeLog("sym-level", { itemIdentity: "sym-c9", itemType: "outcome", date: day, value: 1, updatedAt: symptomAt }));
    const { log, created } = await setDailyDurationInternal("sym-c9", "outcome", day, 3);
    expect(created).toBe(false);
    expect(log).toMatchObject({ identity: "sym-level", value: 3, updatedAt: symptomAt });
    const stored = (await getAllLogs()).filter((l) => l.itemIdentity === "sym-c9");
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ value: 3, updatedAt: symptomAt });
  });

  it("a level change doesn't move the symptom past a cause logged after it", async () => {
    const causeAt = Date.parse(`${day}T08:00:00.000Z`);
    const association = (outcomeAt: number) =>
      computeAssociationFromDateSets(new Set([day]), new Set([day]), new Set([day]), 0, "Cause", "Symptom", {
        causeTimes: new Map([[day, causeAt]]),
        outcomeTimes: new Map([[day, outcomeAt]]),
      });
    const before = association(Date.parse(symptomAt));
    const { log } = await setDailyDurationInternal("sym-c9", "outcome", day, 2);
    const after = association(Date.parse(log.updatedAt!));
    // The symptom came first, so the day can't count as the cause preceding it — before or after the edit.
    expect(before.withTotal).toBe(0);
    expect(after).toEqual(before);
  });

  it("a new entry is reported as created", async () => {
    const { log, created } = await setDailyDurationInternal("sym-c9-new", "outcome", day, 2);
    expect(created).toBe(true);
    expect(log.updatedAt).not.toBeNull();
  });
});

describe("decrementDailyLogInternal", () => {
  it("removes the latest-timed dose so the day's first time stays", async () => {
    const day = "2026-03-02";
    // Created in this order, but the second row was back-dated to earlier in the day.
    await putLogInternal(makeLog("dose-a", { itemIdentity: "supp-c9", date: day, updatedAt: `${day}T12:00:00.000Z` }));
    await putLogInternal(makeLog("dose-b", { itemIdentity: "supp-c9", date: day, updatedAt: `${day}T08:00:00.000Z` }));
    await putLogInternal(makeLog("dose-c", { itemIdentity: "supp-c9", date: day, updatedAt: `${day}T20:00:00.000Z` }));
    expect((await decrementDailyLogInternal("supp-c9", day))?.identity).toBe("dose-c");
    expect((await decrementDailyLogInternal("supp-c9", day))?.identity).toBe("dose-a");
    const left = (await getAllLogs()).filter((l) => l.itemIdentity === "supp-c9");
    expect(left.map((l) => l.updatedAt)).toEqual([`${day}T08:00:00.000Z`]);
  });

  it("breaks a time tie by the later id", async () => {
    const day = "2026-03-03";
    const at = `${day}T09:00:00.000Z`;
    await putLogInternal(makeLog("tie-1", { itemIdentity: "supp-tie", date: day, updatedAt: at }));
    await putLogInternal(makeLog("tie-2", { itemIdentity: "supp-tie", date: day, updatedAt: at }));
    expect((await decrementDailyLogInternal("supp-tie", day))?.identity).toBe("tie-2");
  });
});

describe("snapshot cache", () => {
  it("round-trips a payload for one user + feature", async () => {
    await writeSnapshot("user-snap-1", "doctors", { doctors: [{ id: "d1", name: "Dr A" }] });
    const snap = await readSnapshot("user-snap-1", "doctors");
    expect(snap?.payload).toEqual({ doctors: [{ id: "d1", name: "Dr A" }] });
    expect(typeof snap?.cachedAt).toBe("number");
  });

  it("drops a damaged snapshot row and reports it missing", async () => {
    await writeSnapshot("user-snap-bad", "doctors", { ok: true });
    // Damage the stored envelope directly: no payload, wrong owner.
    const req = indexedDB.open("health-analytics");
    const rawDb = await new Promise<IDBDatabase>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = rawDb.transaction("snapshots", "readwrite");
      tx.objectStore("snapshots").put({ key: "user-snap-bad:doctors", userId: "someone-else", cachedAt: 1 });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    rawDb.close();

    expect(await readSnapshot("user-snap-bad", "doctors")).toBeUndefined();
    await writeSnapshot("user-snap-bad", "doctors", { ok: true });
    expect((await readSnapshot("user-snap-bad", "doctors"))?.payload).toEqual({ ok: true });
  });

  it("keeps a snapshot whose payload isn't an object (a plain count)", async () => {
    await writeSnapshot("user-snap-num", "unreadNoteCount", 3);
    expect((await readSnapshot("user-snap-num", "unreadNoteCount"))?.payload).toBe(3);
  });

  it("overwrites in place — one row per user + feature", async () => {
    await writeSnapshot("user-snap-2", "labs", { markers: [] });
    await writeSnapshot("user-snap-2", "labs", { markers: [{ id: "m1" }] });
    const snap = await readSnapshot("user-snap-2", "labs");
    expect(snap?.payload).toEqual({ markers: [{ id: "m1" }] });
  });

  it("drops a write captured earlier than what's already stored (a slow fetch resolving after a newer one)", async () => {
    const now = Date.now();
    await writeSnapshot("user-snap-race", "doctors", { v: "new" }, now);
    await writeSnapshot("user-snap-race", "doctors", { v: "stale" }, now - 5000);
    const snap = await readSnapshot("user-snap-race", "doctors");
    expect(snap?.payload).toEqual({ v: "new" });
  });

  it("keys are per-user — one user's snapshot never reads as another's", async () => {
    await writeSnapshot("user-snap-a", "vitals", { bp: ["a"] });
    await writeSnapshot("user-snap-b", "vitals", { bp: ["b"] });
    expect((await readSnapshot("user-snap-a", "vitals"))?.payload).toEqual({ bp: ["a"] });
    expect((await readSnapshot("user-snap-b", "vitals"))?.payload).toEqual({ bp: ["b"] });
  });

  it("clearSnapshots(userId) drops only that user's rows", async () => {
    await writeSnapshot("user-snap-keep", "careLog", { entries: [] });
    await writeSnapshot("user-snap-drop", "careLog", { entries: [] });
    await writeSnapshot("user-snap-drop", "labs", { markers: [] });
    await clearSnapshots("user-snap-drop");
    expect(await readSnapshot("user-snap-drop", "careLog")).toBeUndefined();
    expect(await readSnapshot("user-snap-drop", "labs")).toBeUndefined();
    expect(await readSnapshot("user-snap-keep", "careLog")).toBeDefined();
  });

  it("clearSnapshots() with no argument drops everything", async () => {
    await writeSnapshot("user-snap-all-1", "doctors", {});
    await writeSnapshot("user-snap-all-2", "doctors", {});
    await clearSnapshots();
    expect(await readSnapshot("user-snap-all-1", "doctors")).toBeUndefined();
    expect(await readSnapshot("user-snap-all-2", "doctors")).toBeUndefined();
  });
});

describe("hasOutboxEntriesForTables", () => {
  it("is true only when an entry for one of the given tables exists for that user", async () => {
    await enqueueOutboxInternal({
      userId: "user-obt-1",
      dedupeKey: "care_entries:e1",
      table: "care_entries",
      op: "upsert",
      payload: { id: "e1" },
    });
    expect(await hasOutboxEntriesForTables("user-obt-1", ["care_entries", "care_entry_specialties"])).toBe(true);
    expect(await hasOutboxEntriesForTables("user-obt-1", ["lab_results"])).toBe(false);
    expect(await hasOutboxEntriesForTables("user-obt-other", ["care_entries"])).toBe(false);
  });
});

describe("replaceAllDataInternal", () => {
  it("swaps the cached rows for the new set and leaves the outbox alone", async () => {
    const item = makeItem;
    const log = (identity: string, itemIdentity: string) => makeLog(identity, { itemIdentity });
    await withDataLock(async () => {
      await putItemInternal(item("replace-old"));
      await putLogInternal(log("replace-old-log", "replace-old"));
      await enqueueOutboxInternal({ userId: "replace-user", table: "food_logs", op: "upsert", payload: { id: "q" }, dedupeKey: "food_logs:q" });
    });

    await withDataLock(() =>
      replaceAllDataInternal({
        categories: [],
        items: [item("replace-new")],
        logs: [log("replace-new-log", "replace-new")],
        diary: [],
        stoolLogs: [],
        workoutLogs: [makeWorkoutLog("replace-w", "Squat")],
        periodLogs: [],
      }),
    );

    expect(await getItem("replace-old")).toBeUndefined();
    expect(await getItem("replace-new")).toBeDefined();
    expect([...(await getItemIdentitiesWithHistory())]).toEqual(["replace-new"]);
    expect((await getAllWorkoutLogs()).map((w) => w.id)).toEqual(["replace-w"]);
    expect(await hasOutboxEntriesForTables("replace-user", ["food_logs"])).toBe(true);
  });
});
