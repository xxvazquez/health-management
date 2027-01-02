import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { isSortedBy, sortedBy } from "./words";

export const prefsOf = (preferences: Row | undefined) => (preferences?.prefs ?? {}) as Row;

/** Changes some settings and leaves all others as they are. */
export const savePrefs = (preferences: Row | undefined, changed: Row): Change => ({ table: "user_preferences", row: { prefs: { ...prefsOf(preferences), ...changed } } });

const ordersOf = (preferences: Row | undefined) => (prefsOf(preferences).orders ?? {}) as Record<string, string[] | undefined>;

/** The setting that keeps the order of one list. */
export const withOrder = (preferences: Row | undefined, list: string, ids: string[]): Row => ({ orders: { ...ordersOf(preferences), [list]: ids } });

const allNames = (preferences: Row | undefined) => (prefsOf(preferences).names ?? {}) as Record<string, Record<string, string> | undefined>;

/** What the person calls the words of one list, by the word as records keep it.
 * For any list whose records hold the word itself: renaming changes none of them. */
export const namesIn = (preferences: Row | undefined, list: string): Record<string, string> => allNames(preferences)[list] ?? {};

/** The setting that keeps those names. */
export const withNames = (preferences: Row | undefined, list: string, names: Record<string, string>): Row => ({ names: { ...allNames(preferences), [list]: names } });

const PARTS = "turned";
/** The groups, cards and calendar headings that are the other way round than they start: closed, or open. Only those are kept, so two devices never disagree about one. */
export const turnedParts = (preferences: Row | undefined) => (prefsOf(preferences)[PARTS] ?? {}) as Record<string, true | undefined>;
export function turnPart(preferences: Row | undefined, name: string, turned: boolean): Change {
  const { [name]: _, ...others } = turnedParts(preferences);
  return savePrefs(preferences, { [PARTS]: turned ? { ...others, [name]: true } : others });
}

/** The items in the person's order for that list; those it doesn't name follow as they came. */
export function inOrderOf<T>(preferences: Row | undefined, list: string, items: T[], id: (item: T) => string | null): T[] {
  const order = ordersOf(preferences)[list] ?? [];
  const place = (item: T) => {
    const at = order.indexOf(id(item) ?? "");
    return at < 0 ? order.length : at;
  };
  return [...items].sort((a, b) => place(a) - place(b));
}

const groupsOf = (list: string) => `${list} groups`;
/** Groups in the order of the person, or as they came. */
export const inGroupOrder = <T>(preferences: Row | undefined, list: string, groups: T[], id: (group: T) => string): T[] => inOrderOf(preferences, groupsOf(list), groups, id);
/** The groups of one list from A to Z, or as the person arranged them. New ones then come last. */
export const groupsInOrder = <T extends { name: string }>(preferences: Row | undefined, list: string, groups: T[], id: (group: T) => string): T[] => inGroupOrder(preferences, list, sortedBy(groups, (group) => group.name), id);
/** Keeps the order of those groups. From A to Z none is kept, so that new ones find their place by themselves, unless the groups start in `another` order. */
export function saveGroupOrder(preferences: Row | undefined, list: string, groups: { key: string; name: string }[], another = false): Change {
  if (another || !isSortedBy(groups, (group) => group.name)) return savePrefs(preferences, withOrder(preferences, groupsOf(list), groups.map((group) => group.key)));
  const { [groupsOf(list)]: _, ...orders } = ordersOf(preferences);
  return savePrefs(preferences, { orders });
}
