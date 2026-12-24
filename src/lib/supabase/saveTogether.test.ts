// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RawItem, RawStoolLog } from "@/lib/types";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
});
const db = await import("@/lib/db/indexedDb");
const sync = await import("./sync");

const KEY = "sb-example-auth-token";
const DAY = "2026-12-24";
const TIME = "2026-12-24T08:00:00.000Z";

function signIn(expiresAt: number) {
  window.localStorage.setItem(KEY, JSON.stringify({ access_token: "a", refresh_token: "r", expires_at: expiresAt, user: { id: "me" } }));
}
const item = (identity: string, itemType: RawItem["itemType"], rawName = identity): RawItem => ({ identity, itemType, rawName, category: "Other", categoryId: "c1", isArchived: false, createdDate: DAY, reminderTime: null, unit: itemType === "workout" ? "kg" : null });
const log = (identity: string, itemIdentity: string, itemType: "supplement" | "food") => ({ identity, itemIdentity, itemType, date: DAY, value: 1, updatedAt: TIME, mealTag: itemType === "food" ? "lunch" : null, productId: null });
const stool = (id: string): RawStoolLog => ({ id, date: DAY, loggedAt: TIME, bristolScores: [4], color: null, floatation: null, amount: null, pieceAmount: null, size: null, characteristics: [], hygiene: [], symptoms: [], timeOnToiletMinutes: null, note: null, updatedAt: TIME }) as RawStoolLog;
const category = (id: string) => ({ id, itemType: "outcome" as const, name: id, icon: null, color: null, sortOrder: null });
const period = (id: string, date = DAY) => ({ id, date, intensity: "light" as const, collectionMethods: [], updatedAt: TIME }) as never;
const workout = (id: string) => ({ id, date: DAY, exercise: "squat", weightKg: 20, updatedAt: TIME }) as never;

/** Every action that saves through the queue, on the records stored below. */
const ACTIONS: Record<string, () => Promise<unknown>> = {
  "add or change an item": () => sync.putItemAndSync(item("new", "outcome")),
  "delete an item": () => sync.deleteItemAndSync("unused", "supplement"),
  "set an item's reminder": () => sync.setItemReminderTimeAndSync(item("iron", "supplement"), "08:00"),
  "log one more": () => sync.incrementDailyLogAndSync("iron", "supplement", DAY),
  "tick on": () => sync.toggleDailyLogAndSync("walk", "habit", DAY),
  "tick off": () => sync.toggleDailyLogAndSync("iron", "supplement", DAY),
  "set minutes": () => sync.setDailyDurationAndSync("walk", "habit", DAY, 30),
  "copy from paper": () => sync.savePaperLogAndSync([{ itemIdentity: "iron", date: "2026-12-20" }, { itemIdentity: "iron", date: "2026-12-21" }], [{ itemIdentity: "iron", date: "2026-12-20" }]),
  "remove the last one": () => sync.decrementDailyLogAndSync("iron", DAY),
  "remove the last of a meal": () => sync.decrementDailyLogForMealAndSync("milk", DAY, "lunch"),
  "undo a tap": () => sync.restoreDayLogsAndSync("iron", "supplement", DAY, (now) => ({ put: [log("back", "iron", "supplement")], remove: now })),
  "delete one entry": () => sync.deleteLogByIdAndSync("l1", "supplement"),
  "change a meal": () => sync.updateLogMealTagAndSync("l3", "dinner"),
  "change a time": () => sync.updateLogTimeAndSync("l1", "2026-12-24T09:00:00.000Z"),
  "write a note": () => sync.setDiaryNoteAndSync("iron", "supplement", DAY, "with food"),
  "add a category": () => sync.putCategoryAndSync(category("c2")),
  "delete a category": () => sync.deleteCategoryAndSync("c1"),
  "add stool": () => sync.putStoolLogAndSync(stool("s2")),
  "delete stool": () => sync.deleteStoolLogByIdAndSync("s1"),
  "change a stool's time": () => sync.updateStoolLogTimeAndSync("s1", "2026-12-24T10:00:00.000Z"),
  "add a workout": () => sync.putWorkoutLogAndSync(workout("w2")),
  "delete a workout": () => sync.deleteWorkoutLogAndSync("w1"),
  "add a period day": () => sync.putPeriodLogAndSync(period("p2", "2026-12-23")),
  "delete a period day": () => sync.deletePeriodLogAndSync("p1"),
};

async function stored() {
  const [items, logs, diary, categories, stoolLogs, workoutLogs, periodLogs, outbox] = await Promise.all([db.getAllItems(), db.getAllLogs(), db.getAllDiary(), db.getAllCategories(), db.getAllStoolLogs(), db.getAllWorkoutLogs(), db.getAllPeriodLogs(), db.getAllOutboxEntries()]);
  return { records: { items, logs, diary, categories, stoolLogs, workoutLogs, periodLogs }, outbox };
}

/** Makes the nth write to the device's storage fail, as a full phone does. */
function failWrite(n: number) {
  let count = 0;
  for (const method of ["put", "delete"] as const) {
    const real = IDBObjectStore.prototype[method] as (...args: unknown[]) => IDBRequest;
    vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(function (this: IDBObjectStore, ...args: unknown[]) {
      count += 1;
      if (count === n) throw new DOMException("The device is full", "QuotaExceededError");
      return real.apply(this, args);
    } as never);
  }
  return () => count;
}

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  signIn(Math.floor(Date.now() / 1000) + 3600);
  await db.clearAllData();
  for (const e of await db.getAllOutboxEntries()) await db.deleteOutboxEntryById(e.id);
  await db.withDataLock(async () => {
    for (const i of [item("iron", "supplement"), item("unused", "supplement"), item("walk", "habit"), item("milk", "food"), item("squat", "workout")]) await db.putItemInternal(i);
    await db.putLogInternal(log("l1", "iron", "supplement"));
    await db.putLogInternal(log("l2", "iron", "supplement"));
    await db.putLogInternal(log("l3", "milk", "food"));
    await db.putCategoryInternal(category("c1"));
    await db.putStoolLogInternal(stool("s1"));
    await db.putWorkoutLogInternal(workout("w1"));
    await db.putPeriodLogInternal(period("p1"));
  });
});
afterEach(() => vi.restoreAllMocks());

describe.each(Object.entries(ACTIONS))("%s", (_name, act) => {
  it("stores the record and its queued change, or neither, wherever the storage fails", async () => {
    const before = await stored();
    for (let n = 1; ; n++) {
      const count = failWrite(n);
      const failed = await act().then(() => false, () => true);
      vi.restoreAllMocks();
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      if (!failed) {
        expect(count()).toBeGreaterThanOrEqual(2);
        break;
      }
      expect(await stored()).toEqual(before);
    }
    const after = await stored();
    expect(after.records).not.toEqual(before.records);
    expect(after.outbox.length).toBeGreaterThan(0);
  });

  it("is queued at once offline, long after the sign-in expired", async () => {
    signIn(Math.floor(Date.now() / 1000) - 2 * 86400);
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    const start = Date.now();
    await act();
    expect(Date.now() - start).toBeLessThan(1000);
    const { outbox } = await stored();
    expect(outbox.length).toBeGreaterThan(0);
    expect(outbox.every((e) => e.userId === "me" && e.status === "pending")).toBe(true);
    vi.unstubAllGlobals();
  });

  it("stores nothing and says so when nobody is signed in", async () => {
    window.localStorage.clear();
    const before = await stored();
    await expect(act()).rejects.toThrow("Not saved");
    expect(await stored()).toEqual(before);
  });
});
