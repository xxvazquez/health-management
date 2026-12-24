import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import { TABLE_NAMES, type Row } from "@/data/tables";
import { addDays, dayOf, momentOf } from "./time";

const KEY = "lauva-day-trial";
const OWNER = "trial";

/** Invented records, dated back from today. */
function invented(): [string, Row][] {
  const today = dayOf(new Date());
  const stool = (ago: number, clock: string, bristol_scores: number[], more: Row = {}): [string, Row] => {
    const date = addDays(today, -ago);
    const logged_at = momentOf(date, clock);
    return ["stool_logs", { id: `00000000-0000-4000-8000-${String(ago).padStart(4, "0")}${clock.replace(":", "")}0000`, user_id: OWNER, date, logged_at, updated_at: logged_at, bristol_scores, characteristics: [], hygiene: [], symptoms: [], ...more }];
  };
  const period = (ago: number, intensity: string): [string, Row] => {
    const date = addDays(today, -ago);
    return ["period_logs", { id: `00000000-0000-4000-9000-${String(ago).padStart(12, "0")}`, user_id: OWNER, date, intensity, collection_methods: [], updated_at: momentOf(date, "12:00") }];
  };
  const id = (kind: string, n: number) => `00000000-0000-4000-${kind}-${String(n).padStart(12, "0")}`;
  const lists: [string, string[], number[][]][] = [
    ["Head", ["Headache", "Dizziness", "Neck pain"], [[1, 2, 4, 9, 16, 24], [12], [35]]],
    ["Belly", ["Bloating", "Nausea", "Stomach ache"], [[1, 3, 4, 8, 10, 11, 19, 26], [6, 21], [3, 14, 27]]],
    ["Body", ["Tiredness", "Back pain", "Sore throat", "Joint pain"], [[2, 3, 5, 9, 13, 17, 22], [7, 20], [], [40]]],
  ];
  const symptoms = lists.flatMap(([name, names, days], section): [string, Row][] => [
    ["categories", { id: id("a000", section), user_id: OWNER, item_type: "symptom", name, icon: null, color: null, sort_order: section }],
    ...names.flatMap((symptom, i): [string, Row][] => {
      const item = section * 10 + i;
      return [
        ["symptom_items", { id: id("a001", item), user_id: OWNER, name: symptom, item_type: "symptom", category_id: id("a000", section), is_archived: false, created_date: null, updated_at: momentOf(addDays(today, -60), "12:00") }],
        ...days[i].map((ago): [string, Row] => ["symptom_logs", { id: id("a002", item * 1000 + ago), user_id: OWNER, item_id: id("a001", item), date: addDays(today, -ago), value: (ago % 3) + 1, updated_at: momentOf(addDays(today, -ago), "12:00") }]),
      ];
    }),
  ]);
  return [
    ...symptoms,
    stool(1, "08:10", [4], { size: "Medium", color: "Brown" }),
    stool(2, "07:45", [1, 2], { symptoms: ["Incomplete evacuation"], characteristics: ["Straining"], time_on_toilet_minutes: 15, amount: "3–6 pellets" }),
    stool(3, "09:20", [3], {}),
    stool(3, "19:05", [6], { symptoms: ["Urgency", "Mucus"], hygiene: ["Dirty", "Water and soap"] }),
    stool(5, "08:30", [4], { floatation: "Partially Floats", note: "After breakfast" }),
    stool(6, "10:15", [2], { amount: "2–3 pieces" }),
    ...[8, 9, 11, 12, 14, 15, 17, 20, 22, 23, 25, 28, 30, 33, 36, 39].map((ago, i) => stool(ago, i % 3 ? "08:40" : "17:25", [[4], [3], [2, 3], [5], [7], [1]][i % 6])),
    ...["Light", "Medium", "Heavy", "Medium", "Light"].flatMap((intensity, i) => [period(13 - i, intensity), period(41 - i, intensity)]),
  ];
}

/** Day with invented records and an imitated database, both kept in this
 * browser only. It reaches nothing outside it. */
export async function openTrial(): Promise<Source> {
  const saved = window.localStorage.getItem(KEY);
  const far = imitateServer(() => window.localStorage.setItem(KEY, JSON.stringify(TABLE_NAMES.flatMap((table) => far.rows(table).map((row) => [table, row])))));
  const kept = saved ? (JSON.parse(saved) as [string, Row][]) : [];
  // A browser that tried Day before a part was built gets that part's example too.
  const has = new Set(kept.map(([table]) => table));
  const symptoms = new Set(["categories", "symptom_items", "symptom_logs"]);
  const added = invented().filter(([table]) => !saved || (symptoms.has(table) && !has.has("symptom_items")));
  for (const [table, row] of [...kept, ...added]) far.put(table as (typeof TABLE_NAMES)[number], row);
  const follow = () => (far.state.down = !navigator.onLine);
  follow();
  window.addEventListener("online", follow, true);
  window.addEventListener("offline", follow, true);
  return { store: await openStore(KEY), server: far.server, owner: OWNER, example: true };
}
