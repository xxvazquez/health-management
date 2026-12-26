import { openDB } from "idb";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import { TABLE_NAMES, type Row } from "@/data/tables";
import { addDays, dayOf, momentOf } from "./time";

const KEY = "lauva-day-trial";

/** Sample data, dated back from today. */
function sample(today: string, owner: string): [string, Row][] {
  const stool = (ago: number, clock: string, bristol_scores: number[], more: Row = {}): [string, Row] => {
    const date = addDays(today, -ago);
    const logged_at = momentOf(date, clock);
    return ["stool_logs", { id: `00000000-0000-4000-8000-${String(ago).padStart(4, "0")}${clock.replace(":", "")}0000`, user_id: owner, date, logged_at, updated_at: logged_at, bristol_scores, characteristics: [], hygiene: [], symptoms: [], ...more }];
  };
  const period = (ago: number, intensity: string): [string, Row] => {
    const date = addDays(today, -ago);
    return ["period_logs", { id: `00000000-0000-4000-9000-${String(ago).padStart(12, "0")}`, user_id: owner, date, intensity, collection_methods: [], updated_at: momentOf(date, "12:00") }];
  };
  const id = (kind: string, n: number) => `00000000-0000-4000-${kind}-${String(n).padStart(12, "0")}`;
  const start = momentOf(addDays(today, -60), "12:00");
  const category = id("a000", 0);
  const exercises = ["Squat", "Bench Press", "Deadlift", "Overhead Press", "Row Machine"];
  const lift = (ago: number, n: number, weight_kg: number, set = 0): [string, Row] => {
    const date = addDays(today, -ago);
    return ["workout_logs", { id: id("b000", ago * 100 + n * 10 + set), user_id: owner, item_id: id("a000", n + 1), date, weight_kg, updated_at: momentOf(date, `18:${n}${set}`) }];
  };
  // Name, category, how often, times and picture.
  const tasks: [string, string, string, number, string][] = [
    ["Wash the dishes", "Kitchen", "daily", 2, "utensils"],
    ["Wipe the counter", "Kitchen", "daily", 1, "spray-can"],
    ["Make the bed", "Bedroom", "daily", 1, "bed-double"],
    ["Water the herbs", "Kitchen", "daily", 1, "sprout"],
    ["Tidy the living room", "Living room", "daily", 1, "sofa"],
    ["Take out the rubbish", "Kitchen", "weekdays", 1, "trash-2"],
    ["Clean the bathroom", "Bathroom", "weekly", 1, "bath"],
    ["Change the towels", "Bathroom", "weekly", 1, "shower-head"],
    ["Vacuum", "Living room", "weekly", 2, "wind"],
    ["Do the laundry", "Bathroom", "weekly", 2, "washing-machine"],
    ["Buy groceries", "Kitchen", "weekly", 1, "shopping-cart"],
    ["Change the sheets", "Bedroom", "weekly", 1, "bed-double"],
    ["Clean the fridge", "Kitchen", "monthly", 1, "refrigerator"],
    ["Wash the windows", "Living room", "quarterly", 1, "droplets"],
    ["Service the car", "Car", "twice-yearly", 1, "car"],
    ["Rotate the mattress", "Bedroom", "quarterly", 1, "bed-double"],
  ];
  const did = (ago: number, n: number, who: "me" | "partner" | "both", set = 0): [string, Row] => {
    const date = addDays(today, -ago);
    return ["home_task_entries", { id: id("d000", ago * 1000 + n * 10 + set), user_id: owner, task_id: id("c000", n + 1), person_id: who === "me" ? owner : who === "both" ? null : who, month: `${date.slice(0, 7)}-01`, date, covers: "day", amount: 1, added_by: owner, created_at: momentOf(date, "20:00") }];
  };
  const home = [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13].flatMap((ago, i) => [
    did(ago, 0, "me"),
    did(ago, 0, i % 3 ? "partner" : "me", 1),
    did(ago, 1, i % 2 ? "partner" : "me"),
    did(ago, 2, i % 4 ? "me" : "both"),
    ...(i % 2 ? [did(ago, 3, "partner")] : []),
    ...(i % 4 === 1 ? [did(ago, 6 + (i % 5), "both"), did(ago, 8, "partner")] : []),
  ]).concat([did(15, 11, "me"), did(80, 15, "both")]);
  return [
    ["partner_links", { id: id("e000", 0), user_id: owner, user_a_id: owner, user_b_id: "partner" }],
    ["home_settings", { owner_id: owner, user_id: owner, prefs: { started: addDays(today, -60) }, created_at: start, updated_at: start }],
    ...tasks.map(([name, room, repeat, per_period, icon], n): [string, Row] => ["home_tasks", { id: id("c000", n + 1), user_id: owner, name, category: room, is_shared: true, repeat, per_period, ...(name === "Change the sheets" && { every: 2, starts_on: today }), ...(name === "Rotate the mattress" && { remind_from: today }), sort_order: n, is_archived: false, note: "", days: [], page: "", section: "", icon: `lucide:${icon}`, print_only: false, updated_at: start }]),
    ...home,
    ["categories", { id: category, user_id: owner, item_type: "workout", name: "Strength Training" }],
    ...exercises.map((name, n): [string, Row] => ["workout_items", { id: id("a000", n + 1), user_id: owner, name, category_id: category, unit: name === "Row Machine" ? "minutes" : "kg", is_archived: false, updated_at: start }]),
    ...[2, 5, 9, 12, 16, 19].flatMap((ago, i) => [lift(ago, 0, 60 - i * 2.5), ...(i ? [] : [lift(ago, 0, 62.5, 1)]), i % 2 ? lift(ago, 2, 80 - i * 2.5) : lift(ago, 1, 42.5 - i * 1.25), ...(i % 3 ? [] : [lift(ago, 4, 15)])]),
    // Older weeks, for Trends.
    ...Array.from({ length: 36 }, (_, i) => 26 + i * 7).flatMap((ago, i) => [...(i % 7 === 4 ? [] : [lift(ago, 0, 47.5 - Math.floor(i / 3) * 1.25 + (i % 2) * 1.25)]), lift(ago + 2, 2, 67.5 - Math.floor(i / 2) * 1.25), ...(i % 2 ? [] : [lift(ago + 1, 1, 37.5 + (i % 3) * 2.5), lift(ago + 1, 4, 14 - Math.floor(i / 6))])]),
    ...Array.from({ length: 80 }, (_, i) => 43 + i * 3).map((ago, i) => stool(ago, i % 3 ? "08:40" : "17:25", [[4], [2], [3], [5], [1, 2], [4], [6], [3]][i % 8])),
    stool(1, "08:10", [4], { size: "Medium", color: "Brown" }),
    stool(2, "07:45", [1, 2], { symptoms: ["Incomplete evacuation"], characteristics: ["Straining"], time_on_toilet_minutes: 15, amount: "4–6 pellets" }),
    stool(3, "09:20", [3], {}),
    stool(3, "19:05", [6], { symptoms: ["Urgency", "Mucus"], hygiene: ["Dirty", "Water and soap"] }),
    stool(5, "08:30", [4], { floatation: "Partially Floats", note: "After breakfast" }),
    stool(6, "10:15", [2], { amount: "3 pieces" }),
    ...[8, 9, 11, 12, 14, 15, 17, 20, 22, 23, 25, 28, 30, 33, 36, 39].map((ago, i) => stool(ago, i % 3 ? "08:40" : "17:25", [[4], [3], [2, 3], [5], [7], [1]][i % 6])),
    ...["Light", "Medium", "Heavy", "Medium", "Light"].flatMap((intensity, i) => [period(13 - i, intensity), period(41 - i, intensity)]),
  ];
}

const ownerOn = (day: string) => `trial ${day}`;
/** Takes the records of earlier days off the device. */
async function clearBefore(today: string) {
  const db = await openDB(KEY);
  const tx = db.transaction(["records", "counters"], "readwrite");
  await tx.objectStore("records").delete(IDBKeyRange.upperBound([ownerOn(today)], true));
  await tx.objectStore("counters").delete(IDBKeyRange.bound(`arrived ${ownerOn("")}`, `arrived ${ownerOn(today)}`, false, true));
  await tx.done;
  db.close();
}

/** Day with sample data and an imitated database, both kept in this
 * browser only. It reaches nothing outside it. Each day has an owner of its
 * own, so a new day begins with new records. */
export async function openTrial(): Promise<Source> {
  const today = dayOf(new Date());
  const owner = ownerOn(today);
  const kept = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { day?: string; rows: [string, Row][] } | null;
  const far = imitateServer(() => window.localStorage.setItem(KEY, JSON.stringify({ day: today, rows: TABLE_NAMES.flatMap((table) => far.rows(table).map((row) => [table, row])) })));
  for (const [table, row] of kept?.day === today ? kept.rows : sample(today, owner)) far.put(table as (typeof TABLE_NAMES)[number], row);
  const follow = () => (far.state.down = !navigator.onLine);
  follow();
  window.addEventListener("online", follow, true);
  window.addEventListener("offline", follow, true);
  const store = await openStore(KEY);
  await clearBefore(today).catch(() => undefined);
  return { store, server: far.server, owner, example: true };
}
