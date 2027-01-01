import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { inOrderOf, savePrefs, withOrder } from "../parts/preferences";
import { sameWord, sortedBy, tidy } from "../parts/words";
import { addDays } from "../time";

export interface Symptom {
  id: string;
  name: string;
  /** The id of its group. */
  group: string;
  on: boolean;
}

export interface Group {
  id: string;
  name: string;
}

const ORDER = "symptoms";

/** The person's groups in their order, and those without a place behind them from A to Z. */
export function groupsFrom(categories: Row[]): Group[] {
  const place = (row: Row) => (typeof row.sort_order === "number" ? row.sort_order : Infinity);
  const mine = sortedBy(categories.filter((row) => row.item_type === "symptom"), (row) => String(row.name));
  return mine.sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b))).map((row) => ({ id: String(row.id), name: String(row.name) }));
}

/** Every symptom in the person's order, the archived ones included. */
export function symptomsFrom(items: Row[], preferences: Row | undefined): Symptom[] {
  const all = items.map((item) => ({ id: String(item.id), name: String(item.name), group: String(item.category_id), on: !item.is_archived }));
  return inOrderOf(preferences, ORDER, sortedBy(all, (symptom) => symptom.name), (symptom) => symptom.id);
}
export const saveSymptomOrder = (preferences: Row | undefined, ids: string[]): Change => savePrefs(preferences, withOrder(preferences, ORDER, ids));

/** The new order of one group. Its symptoms take the places that it had in the whole list. */
export function orderWithin(symptoms: Symptom[], ids: string[]): string[] {
  let next = 0;
  return symptoms.map(({ id }) => (ids.includes(id) ? ids[next++] : id));
}
/** Puts a group right after another one, or first when that one isn't there. */
export function placeGroup(groups: Group[], id: string, after: string): Change[] {
  const ids = groups.map((group) => group.id).filter((other) => other !== id);
  ids.splice(ids.indexOf(after) + 1, 0, id);
  return ids.map((one, place) => ({ table: "categories", edit: { id: one, sort_order: place } }));
}

/** Which symptoms were recorded on each day, each once. A day without one is unknown, never free of symptoms. */
export function recordedByDay(logs: Row[]): Map<string, Set<string>> {
  const days = new Map<string, Set<string>>();
  for (const { date, item_id } of logs) days.set(String(date), (days.get(String(date)) ?? new Set()).add(String(item_id)));
  return days;
}

/** The last day up to this one that a symptom was recorded on. Undefined for one never recorded. */
export const lastDay = (days: Map<string, Set<string>>, id: string, day: string) => [...days].reduce<string | undefined>((last, [date, ids]) => (date <= day && ids.has(id) && (!last || date > last) ? date : last), undefined);

const onDay = (logs: Row[], id: string, day: string) => logs.filter((log) => log.item_id === id && log.date === day);

/** What a tap changes: it records the symptom, or takes it away with every copy of it on that day.
 * How strong it was isn't asked, so the record has no number. `taken` are the records a tap took away before, which come back as they were. */
export function tap(logs: Row[], id: string, day: string, taken: Row[] = []): Change[] {
  const there = onDay(logs, id, day);
  if (there.length) return there.map((log) => ({ table: "symptom_logs", remove: { id: log.id } }));
  const back = taken.filter((log) => log.item_id === id && log.date === day);
  return (back.length ? back : [{ id: crypto.randomUUID(), item_id: id, date: day, value: null }]).map((row) => ({ table: "symptom_logs", row }));
}

/** Up to this day every symptom was stored as a 1, however strong it was. */
const LAST_UNGRADED = "2026-08-28";
/** How strong a symptom was, from 1 to 3, where that was asked. Null when it isn't known. */
export function strengthOf(logs: Row[], id: string, day: string): number | null {
  const most = Math.max(0, ...onDay(logs, id, day).map(({ value }) => Number(value ?? 0)));
  return most > 1 || (most === 1 && day > LAST_UNGRADED) ? most : null;
}

/** With more symptoms than this, those that come up most stand first as well. */
const MANY = 8;
const OFTEN = 5;
/** Those recorded on most of the last 30 days, then the latest, then the most ever. Today is left out, so that none moves while one records. */
export function oftenOf(symptoms: Symptom[], logs: Row[], today: string): Symptom[] {
  const offered = symptoms.filter((symptom) => symptom.on);
  if (offered.length <= MANY) return [];
  const from = addDays(today, -30);
  const counted = offered.map((symptom) => {
    const days = [...new Set(logs.filter((log) => log.item_id === symptom.id && String(log.date) < today).map((log) => String(log.date)))].sort();
    return { symptom, days: days.length, lately: days.filter((day) => day >= from).length, last: days.at(-1) ?? "" };
  });
  return counted
    .filter(({ days }) => days > 0)
    .sort((a, b) => b.lately - a.lately || b.last.localeCompare(a.last) || b.days - a.days)
    .slice(0, OFTEN)
    .map(({ symptom }) => symptom);
}

/** Where another symptom already has this name, or null. A new one may have that of an archived one, which then comes back. */
export function nameTaken(symptoms: Symptom[], name: string, id?: string): string | null {
  const there = symptoms.find((symptom) => symptom.id !== id && sameWord(symptom.name, name));
  if (!there) return null;
  return there.on ? "the list" : id ? "Archived" : null;
}
export const groupTaken = (groups: Group[], name: string, id?: string) => (groups.some((group) => group.id !== id && sameWord(group.name, name)) ? "the list" : null);

/** The group of this name, and what makes it when there is none. */
function groupNamed(groups: Group[], name: string): { id: string; changes: Change[] } {
  const there = groups.find((group) => sameWord(group.name, name));
  if (there) return { id: there.id, changes: [] };
  const id = crypto.randomUUID();
  return { id, changes: [{ table: "categories", row: { id, item_type: "symptom", name: tidy(name), sort_order: groups.length } }] };
}

/** Adds a symptom to a group, or brings back the archived one of that name. */
export function addSymptom(symptoms: Symptom[], groups: Group[], name: string, group: string, today: string): Change[] {
  const { id: category_id, changes } = groupNamed(groups, group);
  const there = symptoms.find((symptom) => sameWord(symptom.name, name));
  if (there) return [...changes, { table: "symptom_items", edit: { id: there.id, is_archived: false, category_id } }];
  return [...changes, { table: "symptom_items", row: { id: crypto.randomUUID(), name: tidy(name), category_id, is_archived: false, created_date: today } }];
}
/** Gives a symptom another name or group. Its records point to it, not to its name. */
export function changeSymptom(id: string, groups: Group[], name: string, group: string): Change[] {
  const { id: category_id, changes } = groupNamed(groups, group);
  return [...changes, { table: "symptom_items", edit: { id, name: tidy(name), category_id } }];
}

/** The note about the symptoms of a day. Without one, null. */
export const noteOf = (checkins: Row[], day: string) => String(checkins.find((row) => row.date === day)?.symptoms_note ?? "");
export const saveNote = (day: string, note: string): Change => ({ table: "checkins", row: { date: day, symptoms_note: note.trim() || null } });
