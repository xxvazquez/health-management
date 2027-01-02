import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import type { Symptom } from "./symptoms";

/** What is asked of everyone, each from 1, which is low, to 5. */
export const FEELINGS = [
  { id: "mood", name: "Mood" },
  { id: "energy", name: "Energy" },
  { id: "overwhelm", name: "Overwhelm" },
] as const;
/** The numbers of a slider, and how dark a box is for each. */
export const SCALE = [1, 2, 3, 4, 5];

/** Something answered from 1 to 5: one of those above, or one of the person's own. */
export interface Scale {
  id: string;
  name: string;
  own: boolean;
  /** False once archived. */
  on: boolean;
  /** What was chosen on each day. One without an answer is unknown, never a 1, so it isn't there. */
  byDay: Map<string, number>;
}

/** The answers of one's own slider with the day, the last changed first. Two phones can each have added one to the same day. */
const answersOf = (logs: Row[], id: string) => logs.filter((log) => log.item_id === id && SCALE.includes(Number(log.value))).sort((a, b) => Date.parse(String(b.updated_at ?? "")) - Date.parse(String(a.updated_at ?? "")) || 0);

/** Everything on a slider, those of the person last and in their order. */
export function scalesFrom(checkins: Row[], sliders: Symptom[], logs: Row[]): Scale[] {
  return [
    ...FEELINGS.map(({ id, name }) => ({ id, name, own: false, on: true, byDay: new Map(checkins.flatMap((row) => (typeof row[id] === "number" ? [[String(row.date), row[id]] as const] : []))) })),
    ...sliders.map(({ id, name, on }) => ({ id, name, own: true, on, byDay: new Map(answersOf(logs, id).reverse().map((log) => [String(log.date), Number(log.value)] as const)) })),
  ];
}

/** Keeps what was chosen, or that nothing is. Of one's own a day has one record, and copies of it go. */
export function feel({ id, own }: Pick<Scale, "id" | "own">, day: string, n: number | null, logs: Row[]): Change[] {
  if (!own) return [{ table: "checkins", row: { date: day, [id]: n } }];
  const [last, ...copies] = logs.filter((log) => log.item_id === id && log.date === day);
  const gone = (n === null && last ? [last, ...copies] : copies).map((log): Change => ({ table: "symptom_logs", remove: { id: log.id } }));
  if (n === null) return gone;
  return [last ? { table: "symptom_logs", edit: { id: last.id, value: n } } : { table: "symptom_logs", row: { id: crypto.randomUUID(), item_id: id, date: day, value: n } }, ...gone];
}
