import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { sameWord, tidy } from "../parts/words";
import { nameTaken, onceGroup, ONCE, type Symptom } from "./symptoms";

/** A symptom that happened now and then, on one day. Its note is kept beside it, in the table that has a note for each symptom and day. */
export interface OneOff {
  /** Its symptom and its day. */
  id: string;
  item: string;
  name: string;
  date: string;
  note: string;
  /** A note on something else, which can only be read here. */
  older?: true;
}

const idOf = (item: unknown, date: unknown) => `${String(item)} ${String(date)}`;
const textOf = (row: Row) => [row.title, row.content].map((part) => String(part ?? "").trim()).filter(Boolean).join("\n");

/** All of them, and the notes that other symptoms have, the last day first. */
export function oneOffsFrom(symptoms: Symptom[], logs: Row[], notes: Row[]): OneOff[] {
  const byId = new Map(symptoms.map((symptom) => [symptom.id, symptom]));
  const all = new Map<string, OneOff>();
  const put = (row: Row, note: string) => {
    const symptom = byId.get(String(row.item_id));
    if (!symptom || (!symptom.once && !note)) return;
    const id = idOf(row.item_id, row.date);
    all.set(id, { id, item: symptom.id, name: symptom.name, date: String(row.date), note: note || (all.get(id)?.note ?? ""), ...(!symptom.once && { older: true as const }) });
  };
  for (const log of logs) put(log, "");
  for (const note of notes) put(note, textOf(note));
  return [...all.values()].sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
}

/** Why it can't have this name, if so. The same one may come back on another day. */
export function wrongName(symptoms: Symptom[], all: OneOff[], name: string, date: string, where: (group: string) => string, one?: OneOff): string | null {
  const there = symptoms.find((symptom) => sameWord(symptom.name, name));
  if (!there?.once) return nameTaken(symptoms, name, one?.item, where) ?? (there ? "Archived" : null);
  if (there.id === one?.item) return null;
  return one ? ONCE : all.some((other) => other.id === idOf(there.id, date)) ? "One-off symptoms of this day" : null;
}

interface Stored {
  symptoms: Symptom[];
  categories: Row[];
  preferences: Row | undefined;
  notes: Row[];
}
const noteChange = (notes: Row[], item_id: string, date: string, note: string): Change[] => {
  const there = notes.find((row) => row.item_id === item_id && row.date === date);
  const content = note.trim() || null;
  if (there) return [{ table: "symptom_diary", edit: { id: there.id, content, title: null } }];
  return content ? [{ table: "symptom_diary", row: { id: crypto.randomUUID(), item_id, date, content } }] : [];
};

/** Adds one on a day. One of that name from another day is the same symptom. */
export function addOneOff({ symptoms, categories, preferences, notes }: Stored, name: string, date: string, note: string, today: string): Change[] {
  const there = symptoms.find((symptom) => symptom.once && sameWord(symptom.name, name));
  const group = there ? null : onceGroup(categories, preferences);
  const item_id = there?.id ?? crypto.randomUUID();
  return [
    ...(group ? [...group.changes, { table: "symptom_items", row: { id: item_id, name: tidy(name), category_id: group.id, is_archived: false, created_date: today } } satisfies Change] : []),
    { table: "symptom_logs", row: { id: crypto.randomUUID(), item_id, date, value: null } },
    ...noteChange(notes, item_id, date, note),
  ];
}

/** Changes its note, and its name on every day it has. */
export const changeOneOff = ({ notes }: Pick<Stored, "notes">, { item, date, name, note }: OneOff, next: { name: string; note: string }): Change[] => [
  ...(tidy(next.name) === name ? [] : [{ table: "symptom_items", edit: { id: item, name: tidy(next.name) } } satisfies Change]),
  ...(next.note.trim() === note ? [] : noteChange(notes, item, date, next.note)),
];

/** Takes it away from its day with its note, and the symptom too when it has no other day. */
export function removeOneOff(logs: Row[], notes: Row[], { item, date }: OneOff): Change[] {
  const of = (rows: Row[]) => rows.filter((row) => row.item_id === item);
  const here = (rows: Row[]) => of(rows).filter((row) => row.date === date);
  const more = [...of(logs), ...of(notes)].some((row) => row.date !== date);
  return [
    ...here(logs).map((row): Change => ({ table: "symptom_logs", remove: { id: row.id } })),
    ...here(notes).map((row): Change => ({ table: "symptom_diary", remove: { id: row.id } })),
    ...(more ? [] : [{ table: "symptom_items", remove: { id: item } } satisfies Change]),
  ];
}
