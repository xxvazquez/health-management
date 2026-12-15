import { wantsReminderToday } from "./schedule.ts";

function assertEquals(actual: unknown, expected: unknown): void {
  if (actual !== expected) throw new Error(`Expected ${expected}, got ${actual}`);
}

// 2026-12-14 is a Monday.
const MONDAY = "2026-12-14";
const TUESDAY = "2026-12-15";

Deno.test("an item with no schedule entry is reminded every day", () => {
  assertEquals(wantsReminderToday(undefined, MONDAY, 0), true);
  assertEquals(wantsReminderToday(undefined, TUESDAY, 5), true);
});

Deno.test("specific days are reminded only on those days", () => {
  assertEquals(wantsReminderToday({ kind: "days", days: [0] }, MONDAY, 0), true);
  assertEquals(wantsReminderToday({ kind: "days", days: [0] }, TUESDAY, 0), false);
});

Deno.test("N times a week stops once logged N days this week", () => {
  assertEquals(wantsReminderToday({ kind: "weekly", times: 2 }, TUESDAY, 1), true);
  assertEquals(wantsReminderToday({ kind: "weekly", times: 2 }, TUESDAY, 2), false);
});

Deno.test("No schedule and As needed are never reminded", () => {
  for (const day of [MONDAY, TUESDAY]) {
    assertEquals(wantsReminderToday({ kind: "none" }, day, 0), false);
    assertEquals(wantsReminderToday({ kind: "as-needed" }, day, 0), false);
  }
});
