import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";

export const prefsOf = (preferences: Row | undefined) => (preferences?.prefs ?? {}) as Row;

/** Changes some settings and leaves all others as they are. */
export const savePrefs = (preferences: Row | undefined, changed: Row): Change => ({ table: "user_preferences", row: { prefs: { ...prefsOf(preferences), ...changed } } });

const ordersOf = (preferences: Row | undefined) => (prefsOf(preferences).orders ?? {}) as Record<string, string[] | undefined>;

export const saveOrder = (preferences: Row | undefined, list: string, ids: string[]): Change => savePrefs(preferences, { orders: { ...ordersOf(preferences), [list]: ids } });

/** The items in the person's order for that list; those it doesn't name follow as they came. */
export function inOrderOf<T>(preferences: Row | undefined, list: string, items: T[], id: (item: T) => string | null): T[] {
  const order = ordersOf(preferences)[list] ?? [];
  const place = (item: T) => {
    const at = order.indexOf(id(item) ?? "");
    return at < 0 ? order.length : at;
  };
  return [...items].sort((a, b) => place(a) - place(b));
}
