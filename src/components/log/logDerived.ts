import type { CoffeeItem, CoffeeLog } from "@/lib/supabase/coffee";
import type { LogCandidate, TimelineEntry } from "@/lib/logCandidates";
import type { RawCategory, RawDiaryEntry, RawItem, RawLog, RawPeriodLog, RawStoolLog, RawWorkoutLog, WorkoutExercise } from "@/lib/types";
import { addDaysToDate } from "@/lib/aggregations/common";
import { currentCycleStatus, groupIntoPeriodRuns } from "@/lib/aggregations/cycle";
import { categoryComparator } from "@/lib/categoryOrder";
import { bristolHeadline } from "@/components/log/stoolText";
import { normalizeName } from "@/taxonomy/normalizeName";
import { effectiveCategoryList, type ItemType } from "@/taxonomy/categories";
import { POLAND_FOOD_CATALOG } from "@/taxonomy/polandFoodCatalog";

/** How far back "Usual" looks first when ranking a meal's foods. */
export const USUAL_RECENT_DAYS = 60;

/** A row of the day's timeline: one entry, a meal's foods folded into
 * one row, or a coffee cup. */
export type TimelineRow =
  | { kind: "entry"; entry: TimelineEntry }
  | { kind: "meal"; mealTag: string; entries: TimelineEntry[] }
  | { kind: "coffee"; key: string; at: string; time: string; name: string };

/** The logged value per item on `date` — what a duration or band row shows,
 * where a tap count means nothing. */
export function valuesForDate(logs: readonly RawLog[], date: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const l of logs) {
    if (l.date !== date || l.value == null) continue;
    map.set(l.itemIdentity, l.value);
  }
  return map;
}

/** Food's "Usual" list: the foods eaten at `meal` lately first, then at that
 * meal ever, then overall, then A–Z; at most eight, only foods ever logged. */
export function usualFoodsAtMeal(candidates: readonly LogCandidate[], logs: readonly RawLog[], meal: string, date: string): LogCandidate[] {
  const recentFrom = addDaysToDate(date, -USUAL_RECENT_DAYS);
  const recent = new Map<string, number>();
  const atMeal = new Map<string, number>();
  for (const l of logs) {
    if (l.mealTag !== meal) continue;
    atMeal.set(l.itemIdentity, (atMeal.get(l.itemIdentity) ?? 0) + 1);
    if (l.date >= recentFrom && l.date <= date) recent.set(l.itemIdentity, (recent.get(l.itemIdentity) ?? 0) + 1);
  }
  return candidates
    .filter((c) => c.itemType === "food" && c.count > 0)
    .sort(
      (a, b) =>
        (recent.get(b.itemIdentity) ?? 0) - (recent.get(a.itemIdentity) ?? 0) ||
        (atMeal.get(b.itemIdentity) ?? 0) - (atMeal.get(a.itemIdentity) ?? 0) ||
        b.count - a.count ||
        a.item.localeCompare(b.item),
    )
    .slice(0, 8);
}

/** The day's bowel movements, latest first. */
export function stoolEntriesOn(stoolLogs: readonly RawStoolLog[], date: string): RawStoolLog[] {
  return stoolLogs.filter((s) => s.date === date).sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
}

/** The day's workout entries, most recently changed first. */
export function workoutEntriesOn(workoutLogs: readonly RawWorkoutLog[], date: string): RawWorkoutLog[] {
  return workoutLogs.filter((g) => g.date === date).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** An item logged on the day, as a section's summary lists it. */
export interface LoggedItem {
  identity: string;
  name: string;
  /** A symptom's level, a supplement's doses, or a habit's value. */
  value: number;
}

/**
 * What's logged on `date` in Symptoms, Supplements or Habits, in the order
 * the section lists it: the user's category order, then A–Z. An item
 * archived since still counts. `shown` gives the value a row shows while a
 * tap is being saved.
 */
export function loggedItemsOn({
  items,
  logs,
  date,
  itemType,
  categoryNames,
  shown = (_id, saved) => saved,
}: {
  items: readonly RawItem[];
  logs: readonly RawLog[];
  date: string;
  itemType: ItemType;
  categoryNames: readonly string[];
  shown?: (itemIdentity: string, saved: number | null) => number | null;
}): LoggedItem[] {
  const saved = new Map<string, number>();
  for (const l of logs) {
    if (l.itemType !== itemType || l.date !== date || (l.value ?? 0) <= 0) continue;
    saved.set(l.itemIdentity, itemType === "supplement" ? (saved.get(l.itemIdentity) ?? 0) + 1 : l.value!);
  }
  const rank = (category: string) => {
    const i = categoryNames.indexOf(category);
    return i < 0 ? categoryNames.length : i;
  };
  return items
    .filter((i) => i.itemType === itemType)
    .map((item) => ({ item, value: shown(item.identity, saved.get(item.identity) ?? null) }))
    .filter((r): r is { item: RawItem; value: number } => r.value != null)
    .sort(
      (a, b) =>
        rank(a.item.category) - rank(b.item.category) ||
        a.item.category.localeCompare(b.item.category) ||
        a.item.rawName.localeCompare(b.item.rawName, undefined, { sensitivity: "base" }),
    )
    .map(({ item, value }) => ({ identity: item.identity, name: item.rawName, value }));
}

/** Cycle's summary for the day: the period day while on one, and the flow logged. */
export function cycleSummary(periodLogs: RawPeriodLog[], date: string): { figure: string | null; text: string } {
  const status = currentCycleStatus(groupIntoPeriodRuns(periodLogs), date);
  const flow = periodLogs.find((p) => p.date === date)?.intensity;
  return {
    figure: status.onPeriod ? `Day ${status.periodDay}` : null,
    text: flow ? `${flow.charAt(0)}${flow.slice(1).toLowerCase()} flow` : "No bleeding logged",
  };
}

/** The weight on each exercise's latest day across all history — Workout's
 * prefill. */
export function lastWeightByExercise(workoutLogs: readonly RawWorkoutLog[]): Partial<Record<WorkoutExercise, number>> {
  const map: Partial<Record<WorkoutExercise, number>> = {};
  const seenAt: Partial<Record<WorkoutExercise, string>> = {};
  for (const g of workoutLogs) {
    if (!seenAt[g.exercise] || g.date > seenAt[g.exercise]!) {
      seenAt[g.exercise] = g.date;
      map[g.exercise] = g.weightKg;
    }
  }
  return map;
}

/** A type's categories — the user's rows, or the built-in defaults as a
 * bootstrap seed — in the order arranged in Settings. */
export function categoryNamesFor(categories: readonly RawCategory[], itemType: ItemType): string[] {
  const custom = categories.filter((c) => c.itemType === itemType).map((c) => c.name);
  return [...effectiveCategoryList(itemType, custom)].sort(categoryComparator(categories, itemType));
}

/**
 * A tab's items grouped by category, each group A–Z (case-insensitive, then
 * exact, so near-duplicates keep one order) and the groups in the user's
 * category order. Search narrows the items and drops emptied groups. With
 * `withCatalog`, Food folds in the Poland catalog: an untracked name gets an
 * `itemIdentity` of "" (tapping it creates the item first); any food item,
 * archived included, keeps its name from coming back as a catalog entry.
 */
export function groupByCategory({
  candidates,
  items,
  withCatalog,
  search,
  categoryNames,
  compareCategory,
}: {
  candidates: readonly LogCandidate[];
  items: readonly RawItem[];
  withCatalog: boolean;
  search: string;
  categoryNames: readonly string[];
  compareCategory: (a: string, b: string) => number;
}): { category: string; items: LogCandidate[] }[] {
  const byCategory = new Map<string, LogCandidate[]>();
  for (const c of candidates) {
    const list = byCategory.get(c.category) ?? [];
    list.push(c);
    byCategory.set(c.category, list);
  }
  if (withCatalog) {
    const known = new Set(items.filter((i) => i.itemType === "food").map((i) => normalizeName(i.rawName)));
    for (const [category, names] of Object.entries(POLAND_FOOD_CATALOG)) {
      for (const name of names) {
        const norm = normalizeName(name);
        if (known.has(norm)) continue;
        known.add(norm);
        const list = byCategory.get(category) ?? [];
        list.push({ key: `catalog|${category}|${name}`, item: name, itemType: "food", category, itemIdentity: "", count: 0 });
        byCategory.set(category, list);
      }
    }
  }
  for (const list of byCategory.values()) {
    list.sort((a, b) => a.item.localeCompare(b.item, undefined, { sensitivity: "base" }) || a.item.localeCompare(b.item));
  }
  const query = search.trim().toLowerCase();
  if (query) {
    for (const [category, list] of byCategory) {
      byCategory.set(
        category,
        list.filter((c) => c.item.toLowerCase().includes(query)),
      );
    }
  }
  // A category found on an item is kept even when it isn't in the list.
  const allCategoryNames = new Set([...categoryNames, ...byCategory.keys()]);
  return Array.from(allCategoryNames)
    .map((category) => ({ category, items: byCategory.get(category) ?? [] }))
    .filter((group) => group.items.length > 0)
    .sort((a, b) => compareCategory(a.category, b.category));
}

/** Active exercises grouped by category for the Workout picker: A–Z within
 * a group, groups in the user's category order, empty groups dropped. */
export function groupWorkoutItems<Chrome>(
  workoutItems: readonly RawItem[],
  categories: readonly RawCategory[],
  chrome: (category: string) => Chrome,
): { category: string; items: RawItem[]; chrome: Chrome }[] {
  const activeWorkoutItems = workoutItems.filter((i) => !i.isArchived);
  const customCategories = categories.filter((c) => c.itemType === "workout").map((c) => c.name);
  const categoryNames = effectiveCategoryList("workout", customCategories);
  const byCategory = new Map<string, RawItem[]>();
  for (const item of activeWorkoutItems) {
    const list = byCategory.get(item.category) ?? [];
    list.push(item);
    byCategory.set(item.category, list);
  }
  for (const list of byCategory.values()) {
    list.sort((a, b) => a.rawName.localeCompare(b.rawName, undefined, { sensitivity: "base" }) || a.rawName.localeCompare(b.rawName));
  }
  const compareWorkoutCategory = categoryComparator(categories, "workout");
  const allCategoryNames = new Set([...categoryNames, ...byCategory.keys()]);
  return Array.from(allCategoryNames)
    .map((category) => ({ category, items: byCategory.get(category) ?? [], chrome: chrome(category) }))
    .filter((group) => group.items.length > 0)
    .sort((a, b) => compareWorkoutCategory(a.category, b.category));
}

const clockTime = (at: string | number) => new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/**
 * The day's tracked entries merged with its bowel movements and workouts in
 * one shape, latest first (ties by key, latest first). A workout links to its
 * exercise item by name, which gives it its category, unit (kg when unknown)
 * and the day's note for that exercise.
 */
export function mergeDayTimeline({
  dayTimeline,
  stoolEntries,
  workoutEntries,
  diary,
  date,
  workoutItemIdByName,
  workoutItemById,
}: {
  dayTimeline: readonly TimelineEntry[];
  stoolEntries: readonly RawStoolLog[];
  workoutEntries: readonly RawWorkoutLog[];
  diary: readonly RawDiaryEntry[];
  date: string;
  workoutItemIdByName: ReadonlyMap<string, string>;
  workoutItemById: ReadonlyMap<string, RawItem>;
}): TimelineEntry[] {
  const stoolAsTimeline: TimelineEntry[] = stoolEntries.map((s) => ({
    key: s.id,
    item: bristolHeadline(s.bristolScores),
    itemType: "stool",
    itemIdentity: s.id,
    time: clockTime(s.loggedAt),
    updatedAt: s.loggedAt,
    mealTag: null,
    productId: null,
    value: null,
    note: s.note,
    category: null,
    unit: null,
  }));
  const workoutNotesByItemIdentity = new Map(
    diary.filter((d) => d.itemType === "workout" && d.date === date && d.content).map((d) => [d.itemIdentity, d.content as string]),
  );
  const workoutAsTimeline: TimelineEntry[] = workoutEntries.map((g) => {
    const itemIdentity = workoutItemIdByName.get(normalizeName(g.exercise)) ?? "";
    const workoutItem = itemIdentity ? workoutItemById.get(itemIdentity) : undefined;
    return {
      key: g.id,
      item: g.exercise,
      itemType: "workout",
      itemIdentity,
      time: clockTime(g.updatedAt),
      updatedAt: new Date(g.updatedAt).toISOString(),
      mealTag: null,
      productId: null,
      value: g.weightKg,
      note: itemIdentity ? (workoutNotesByItemIdentity.get(itemIdentity) ?? null) : null,
      category: workoutItem?.category ?? null,
      unit: workoutItem?.unit ?? "kg",
    };
  });
  return [...dayTimeline, ...stoolAsTimeline, ...workoutAsTimeline].sort((a, b) => {
    const byTime = b.updatedAt.localeCompare(a.updatedAt);
    return byTime !== 0 ? byTime : b.key.localeCompare(a.key);
  });
}

/**
 * Timeline's rows: each meal's foods folded into one row placed at
 * its latest food, other entries one row each. With `coffee`, the day's cups
 * join by time (a cup whose coffee is gone reads "Coffee").
 */
export function timelineRowsFor(
  timeline: readonly TimelineEntry[],
  coffee: { items: readonly CoffeeItem[]; logs: readonly CoffeeLog[]; date: string } | null,
): TimelineRow[] {
  const rows: TimelineRow[] = [];
  const mealRows = new Map<string, TimelineEntry[]>();
  for (const entry of timeline) {
    if (entry.itemType !== "food" || !entry.mealTag) {
      rows.push({ kind: "entry", entry });
      continue;
    }
    const existing = mealRows.get(entry.mealTag);
    if (existing) existing.push(entry);
    else {
      const entries = [entry];
      mealRows.set(entry.mealTag, entries);
      rows.push({ kind: "meal", mealTag: entry.mealTag, entries });
    }
  }
  if (!coffee) return rows;
  const coffeeNames = new Map(coffee.items.map((c) => [c.id, c.name]));
  const at = (r: TimelineRow) => (r.kind === "entry" ? r.entry.updatedAt : r.kind === "meal" ? r.entries[0].updatedAt : r.at);
  const cups: TimelineRow[] = coffee.logs
    .filter((c) => c.date === coffee.date)
    .map((c) => ({
      kind: "coffee",
      key: c.id,
      at: new Date(c.loggedAt).toISOString(),
      time: clockTime(c.loggedAt),
      name: coffeeNames.get(c.itemId) ?? "Coffee",
    }));
  return [...rows, ...cups].sort((a, b) => at(b).localeCompare(at(a)));
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The month seasonal picks are for: the calendar month of `today` (1–12)
 * and its short name. */
export function seasonalMonth(today: string): { month: number; short: string } {
  const month = Number(today.slice(5, 7));
  return { month, short: MONTH_SHORT[month - 1] };
}
