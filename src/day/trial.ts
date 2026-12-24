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
  return [
    ["categories", { id: category, user_id: owner, item_type: "workout", name: "Strength Training" }],
    ...exercises.map((name, n): [string, Row] => ["workout_items", { id: id("a000", n + 1), user_id: owner, name, category_id: category, unit: name === "Row Machine" ? "minutes" : "kg", is_archived: false, updated_at: start }]),
    ...[2, 5, 9, 12, 16, 19].flatMap((ago, i) => [lift(ago, 0, 60 - i * 2.5), ...(i ? [] : [lift(ago, 0, 62.5, 1)]), i % 2 ? lift(ago, 2, 80 - i * 2.5) : lift(ago, 1, 42.5 - i * 1.25), ...(i % 3 ? [] : [lift(ago, 4, 15)])]),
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

/** Day with sample data and an imitated database, both kept in this
 * browser only. It reaches nothing outside it. Each day has an owner of its
 * own, so a new day begins with new records and yesterday's stay out of it. */
export async function openTrial(): Promise<Source> {
  const today = dayOf(new Date());
  const owner = `trial ${today}`;
  const kept = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { day?: string; rows: [string, Row][] } | null;
  const far = imitateServer(() => window.localStorage.setItem(KEY, JSON.stringify({ day: today, rows: TABLE_NAMES.flatMap((table) => far.rows(table).map((row) => [table, row])) })));
  for (const [table, row] of kept?.day === today ? kept.rows : sample(today, owner)) far.put(table as (typeof TABLE_NAMES)[number], row);
  const follow = () => (far.state.down = !navigator.onLine);
  follow();
  window.addEventListener("online", follow, true);
  window.addEventListener("offline", follow, true);
  return { store: await openStore(KEY), server: far.server, owner, example: true };
}
