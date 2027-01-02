import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { groupsInOrder, inOrderOf, prefsOf, savePrefs, withOrder } from "../parts/preferences";
import { sameWord, sortedBy, tidy } from "../parts/words";

export interface Symptom {
  id: string;
  name: string;
  /** The id of its group. */
  group: string;
  on: boolean;
  /** Answered from 1 to 5 on a slider, instead of there or not. */
  scale?: true;
  /** Something that happened now and then, kept by its date with a note and never in the rows to tap. */
  once?: true;
}

export interface Group {
  id: string;
  name: string;
}

const ORDER = "symptoms";

/** The two cards that are about how a person is: what they have, and how they feel. Each group stands on one of them.
 * The sliders of How you feel are in a group of their own, and so is what happened now and then. Neither group is ever shown. */
export type SymptomCard = "symptoms" | "feelings";
const FEELING_GROUPS = "feelingGroups";
const SCALES = "scale";
/** The database has each name once, so these aren't words that a person would type for a group. */
const SCALES_NAME = "Sliders (1–5)";
const ONCE_NAME = "One-offs (by date)";
const ONE_OFFS = "oneOffs";
/** What the part of the card for them is called. */
export const ONCE = "One-off symptoms";
const feelingGroups = (preferences: Row | undefined) => (prefsOf(preferences)[FEELING_GROUPS] ?? {}) as Record<string, true | typeof SCALES | undefined>;
const isScales = (preferences: Row | undefined, group: string) => feelingGroups(preferences)[group] === SCALES;
const isOnce = (preferences: Row | undefined, group: string) => prefsOf(preferences)[ONE_OFFS] === group;
export const cardOf = (preferences: Row | undefined, group: string): SymptomCard => (feelingGroups(preferences)[group] ? "feelings" : "symptoms");
/** Puts a group on a card. Only those below How you feel are kept. */
export function putOn(preferences: Row | undefined, group: string, card: SymptomCard): Change {
  const { [group]: _, ...others } = feelingGroups(preferences);
  return savePrefs(preferences, { [FEELING_GROUPS]: card === "feelings" ? { ...others, [group]: true } : others });
}

/** The person's groups on one card, from A to Z or in the person's order. */
export const groupsFrom = (categories: Row[], preferences: Row | undefined, card: SymptomCard): Group[] => groupsInOrder(preferences, card, categories.filter((row) => row.item_type === "symptom" && !isScales(preferences, String(row.id)) && !isOnce(preferences, String(row.id)) && cardOf(preferences, String(row.id)) === card).map((row) => ({ id: String(row.id), name: String(row.name) })), (group) => group.id);

/** Every symptom in the person's order, the archived ones included. */
export function symptomsFrom(items: Row[], preferences: Row | undefined): Symptom[] {
  const all = items.map((item) => ({ id: String(item.id), name: String(item.name), group: String(item.category_id), on: !item.is_archived, ...(isScales(preferences, String(item.category_id)) && { scale: true as const }), ...(isOnce(preferences, String(item.category_id)) && { once: true as const }) }));
  return inOrderOf(preferences, ORDER, sortedBy(all, (symptom) => symptom.name), (symptom) => symptom.id);
}
export const saveSymptomOrder = (preferences: Row | undefined, ids: string[]): Change => savePrefs(preferences, withOrder(preferences, ORDER, ids));

/** The new order of one group. Its symptoms take the places that it had in the whole list. */
export function orderWithin(symptoms: Symptom[], ids: string[]): string[] {
  let next = 0;
  return symptoms.map(({ id }) => (ids.includes(id) ? ids[next++] : id));
}
/** Puts the symptoms in this order, each in the group it stands below now. */
export function arrange(symptoms: Symptom[], preferences: Row | undefined, placed: { id: string; group: string }[]): Change[] {
  const moved = placed.filter(({ id, group }) => symptoms.some((symptom) => symptom.id === id && symptom.group !== group));
  return [...moved.map(({ id, group }): Change => ({ table: "symptom_items", edit: { id, category_id: group } })), saveSymptomOrder(preferences, orderWithin(symptoms, placed.map(({ id }) => id)))];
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

/** Where another symptom already has this name, or null. One on the other card says `elsewhere`. A new one may have that of an archived one, which then comes back, but never as a slider when it was none, or the other way round. */
export function nameTaken(symptoms: Symptom[], name: string, id?: string, elsewhere?: (group: string) => string | undefined, scale = false): string | null {
  const there = symptoms.find((symptom) => symptom.id !== id && sameWord(symptom.name, name));
  if (!there) return null;
  if (there.once) return ONCE;
  return there.on ? (elsewhere?.(there.group) ?? "the list") : id || !!there.scale !== scale ? "Archived" : null;
}

/** The group of this name, and what makes it when there is none. */
function groupNamed(groups: Group[], name: string): { id: string; changes: Change[] } {
  const there = groups.find((group) => sameWord(group.name, name));
  if (there) return { id: there.id, changes: [] };
  const id = crypto.randomUUID();
  return { id, changes: [{ table: "categories", row: { id, item_type: "symptom", name: tidy(name) } }] };
}

/** Adds a symptom to a group, or brings back the archived one of that name. */
export function addSymptom(symptoms: Symptom[], groups: Group[], name: string, group: string, today: string): Change[] {
  const { id: category_id, changes } = groupNamed(groups, group);
  const there = symptoms.find((symptom) => sameWord(symptom.name, name));
  if (there) return [...changes, { table: "symptom_items", edit: { id: there.id, is_archived: false, category_id } }];
  return [...changes, { table: "symptom_items", row: { id: crypto.randomUUID(), name: tidy(name), category_id, is_archived: false, created_date: today } }];
}
/** A group that no screen shows, told apart by a setting, and what makes it when there is none. */
function hiddenGroup(categories: Row[], name: string, is: (id: string) => boolean, mark: (id: string) => Change): { id: string; changes: Change[] } {
  const own = categories.filter((row) => row.item_type === "symptom");
  const there = own.find((row) => is(String(row.id))) ?? own.find((row) => row.name === name);
  const id = String(there?.id ?? crypto.randomUUID());
  return { id, changes: [...(there ? [] : [{ table: "categories", row: { id, item_type: "symptom", name } } satisfies Change]), ...(is(id) ? [] : [mark(id)])] };
}
/** The group of what happened now and then. */
export const onceGroup = (categories: Row[], preferences: Row | undefined) => hiddenGroup(categories, ONCE_NAME, (group) => isOnce(preferences, group), (group) => savePrefs(preferences, { [ONE_OFFS]: group }));

/** Adds a slider of the person's own, or brings back the archived one of that name. */
export function addSlider(symptoms: Symptom[], categories: Row[], preferences: Row | undefined, name: string, today: string): Change[] {
  const there = symptoms.find((symptom) => sameWord(symptom.name, name));
  if (there) return [{ table: "symptom_items", edit: { id: there.id, is_archived: false } }];
  const { id, changes } = hiddenGroup(categories, SCALES_NAME, (group) => isScales(preferences, group), (group) => savePrefs(preferences, { [FEELING_GROUPS]: { ...feelingGroups(preferences), [group]: SCALES } }));
  return [
    ...changes,
    { table: "symptom_items", row: { id: crypto.randomUUID(), name: tidy(name), category_id: id, is_archived: false, created_date: today } },
  ];
}
/** Gives a symptom another name or group. Its records point to it, not to its name. */
export function changeSymptom(id: string, groups: Group[], name: string, group: string): Change[] {
  const { id: category_id, changes } = groupNamed(groups, group);
  return [...changes, { table: "symptom_items", edit: { id, name: tidy(name), category_id } }];
}

/** Gives a group another name. One of `groups` that has it already takes its symptoms in. */
export function renameGroup(symptoms: Symptom[], groups: Group[], id: string, name: string): Change[] {
  const there = groups.find((group) => group.id !== id && sameWord(group.name, name));
  if (!there) return [{ table: "categories", edit: { id, name: tidy(name) } }];
  return symptoms.filter((symptom) => symptom.group === id).map((symptom) => ({ table: "symptom_items", edit: { id: symptom.id, category_id: there.id } }));
}

/** What these changes need so that the group they are about stands on this card. */
export function withCard(changes: Change[], preferences: Row | undefined, card: SymptomCard): Change[] {
  const [last] = changes.slice(-1).map((change) => ("row" in change ? change.row : "edit" in change ? change.edit : {}));
  const group = String(last?.category_id ?? last?.id ?? "");
  return !group || cardOf(preferences, group) === card ? changes : [...changes, putOn(preferences, group, card)];
}

/** Where the note of a day is kept: one about the symptoms, and one about how it felt. */
const NOTE = { symptoms: "symptoms_note", feelings: "note" } as const satisfies Record<SymptomCard, string>;
export const noteOf = (checkins: Row[], day: string, card: SymptomCard) => String(checkins.find((row) => row.date === day)?.[NOTE[card]] ?? "");
/** Without words it is empty. */
export const saveNote = (day: string, note: string, card: SymptomCard): Change => ({ table: "checkins", row: { date: day, [NOTE[card]]: note.trim() || null } });
