import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { addDays } from "./time";

export interface Symptom {
  id: string;
  name: string;
  /** Null for one without a section. */
  section: string | null;
  archived: boolean;
}

export interface Section {
  id: string;
  name: string;
}

/** What is felt in the mind has a card of its own. */
const MIND = "mind";
const plain = (name: unknown) => String(name).trim().toLowerCase();
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

/** The person's sections in their own order, those never placed last by name. */
export function symptomSections(categories: Row[]): Section[] {
  return categories
    .filter((row) => row.item_type === "symptom" && plain(row.name) !== MIND)
    .map((row) => ({ id: String(row.id), name: String(row.name), place: typeof row.sort_order === "number" ? row.sort_order : Infinity }))
    .sort((a, b) => (a.place === b.place ? byName(a, b) : a.place - b.place))
    .map(({ id, name }) => ({ id, name }));
}

/** Every symptom of the body, archived ones included, section by section. */
export function symptomsFrom(items: Row[], categories: Row[]): Symptom[] {
  const mind = new Set(categories.filter((row) => row.item_type === "symptom" && plain(row.name) === MIND).map((row) => row.id));
  const order = symptomSections(categories).map((section) => section.id);
  const place = (section: string | null) => (section === null ? order.length : order.indexOf(section));
  return items
    .filter((row) => !mind.has(row.category_id))
    .map((row) => ({ id: String(row.id), name: String(row.name), section: order.includes(String(row.category_id)) ? String(row.category_id) : null, archived: Boolean(row.is_archived) }))
    .sort((a, b) => place(a.section) - place(b.section) || byName(a, b));
}

const strongest = (logs: Row[]) => logs.reduce((a, b) => (Number(b.value ?? 1) > Number(a.value ?? 1) ? b : a));
const stored = (log: Row) => Math.min(3, Math.max(1, Math.round(Number(log.value ?? 1))));

/** The last day on which every tap was saved as a 1, whatever the strength. */
const LAST_UNGRADED = "2026-08-28";
/** 1 to 3, or null when it was recorded but how strong isn't known. */
export function strengthOf(log: Row): number | null {
  const value = stored(log);
  return value > 1 || String(log.date) > LAST_UNGRADED ? value : null;
}

/** One day's symptoms by id. A day can hold a symptom twice; the strongest counts. */
export function markedOn(day: string, logs: Row[]): Map<string, Row> {
  const marked = new Map<string, Row>();
  for (const log of logs) {
    if (log.date !== day) continue;
    const id = String(log.item_id);
    const other = marked.get(id);
    marked.set(id, other ? strongest([other, log]) : log);
  }
  return marked;
}

/** What one tap changes: not marked, 1, 2, 3 and not marked again. */
export function tapped(symptom: string, day: string, logs: Row[]): Change[] {
  const mine = logs.filter((log) => log.item_id === symptom && log.date === day);
  if (mine.length === 0) return [{ table: "symptom_logs", row: { id: crypto.randomUUID(), item_id: symptom, date: day, value: 1 } }];
  const top = strongest(mine);
  const value = stored(top);
  if (value < 3) return [{ table: "symptom_logs", edit: { id: top.id, value: value + 1 } }];
  return mine.map((log) => ({ table: "symptom_logs", remove: { id: log.id } }));
}

/** The five marked on most of the last 30 days, then the latest, then the most
 * ever. Today is left out, so nothing moves while marking. */
export function topFive(symptoms: Symptom[], logs: Row[], today: string): string[] {
  const from = addDays(today, -30);
  const days = new Map<string, Set<string>>();
  for (const log of logs) {
    if (String(log.date) >= today) continue;
    const id = String(log.item_id);
    days.set(id, (days.get(id) ?? new Set()).add(String(log.date)));
  }
  const counted = symptoms
    .filter((symptom) => !symptom.archived)
    .map(({ id }) => {
      const all = [...(days.get(id) ?? [])].sort();
      return { id, lately: all.filter((day) => day >= from).length, last: all.at(-1) ?? "", ever: all.length };
    });
  return counted
    .sort((a, b) => b.lately - a.lately || (a.last === b.last ? 0 : b.last < a.last ? -1 : 1) || b.ever - a.ever)
    .slice(0, 5)
    .map((symptom) => symptom.id);
}

export const strengthText = (log: Row) => (strengthOf(log) === null ? "strength not known" : `strength ${strengthOf(log)}`);
