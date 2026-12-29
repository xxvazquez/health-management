import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";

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
