import type { CanonicalEvent, RawItem } from "@/lib/types";
import { ANALYTICS_START_DATE } from "@/lib/config";
import { computeCurrentStreak, pct, trackedCalendarDates } from "./common";

/** Supplements' days entered from the paper sheet (Paper log), by item id,
 * with those supplements' own rows for their name, category and archived
 * state. A paper day is a tracked day, taken only where it has a dose. */
export interface PaperTracking {
  days: ReadonlyMap<string, ReadonlySet<string>>;
  items: readonly RawItem[];
}

export interface ItemStats {
  item: string;
  category: string;
  daysTracked: number;
  daysCompleted: number;
  consistencyPct: number; // of days tracked, % completed
  currentStreak: number;
  firstTrackedDate: string;
  lastTrackedDate: string;
  /** Identity of the underlying item as of its most recent log — the one to
   * act on for rename/archive. In the rare case a canonical name spans
   * more than one raw item identity, this is the most recently touched one. */
  itemIdentity: string;
  isArchived: boolean;
  /** For an archived item, its last log — the course ended there, so
   * nothing after it counts as missed. Null while the item is active. */
  stoppedDate: string | null;
}

/**
 * Per-item adherence stats (used for supplements, habits, and symptom/stool
 * items — same shape, different item_type filter). Grouped by canonical
 * item name.
 *
 * "Tracked" days are every day in `activeDates` (days the app was used at
 * all) from this item's first-ever logged occurrence onward — not just the
 * days this specific item has its own row. That's a deliberate choice: for
 * a consistent logger, a day with no entry for an item that's otherwise
 * part of their routine means it didn't happen, not "unknown". Days before
 * the item's first occurrence are excluded rather than counted as misses,
 * since the item wasn't necessarily part of the routine yet. An archived
 * item stops at its last log the same way — a finished course doesn't keep
 * piling up misses.
 *
 * Days entered from the paper sheet (`paper`) are records too: an item's
 * period runs from its first dose or paper day to, once archived, its last
 * dose or paper day, and its paper days count as tracked. Only doses count
 * as taken. A supplement with paper days and no dose is listed from its
 * own item row; `paperItems` holds the ones to consider.
 */
export function computeItemStats(events: CanonicalEvent[], activeDates: string[], paper?: PaperTracking, paperItems: readonly RawItem[] = []): ItemStats[] {
  const byItem = new Map<string, CanonicalEvent[]>();
  for (const e of events) {
    const list = byItem.get(e.item) ?? [];
    list.push(e);
    byItem.set(e.item, list);
  }
  const paperFor = (identities: Iterable<string>) => {
    const dates = new Set<string>();
    for (const id of identities) for (const d of paper?.days.get(id) ?? []) if (d >= ANALYTICS_START_DATE) dates.add(d);
    return [...dates].sort();
  };

  const stats: ItemStats[] = [];
  const push = (item: string, category: string, itemIdentity: string, isArchived: boolean, recordDates: string[], paperDates: string[], completedDates: Set<string>) => {
    const firstRecord = recordDates[0];
    const lastRecord = recordDates[recordDates.length - 1];
    const stoppedDate = isArchived ? lastRecord : null;
    const inPeriod = (d: string) => d >= firstRecord && (stoppedDate === null || d <= stoppedDate);
    const trackedDates = paperDates.length === 0 ? activeDates.filter(inPeriod) : [...new Set([...activeDates, ...paperDates])].filter(inPeriod).sort();
    stats.push({
      item,
      category,
      daysTracked: trackedDates.length,
      daysCompleted: completedDates.size,
      consistencyPct: pct(completedDates.size, trackedDates.length),
      currentStreak: computeCurrentStreak(trackedDates, completedDates),
      firstTrackedDate: firstRecord,
      lastTrackedDate: lastRecord,
      itemIdentity,
      isArchived,
      stoppedDate,
    });
  };

  for (const [item, itemEvents] of byItem) {
    const sorted = [...itemEvents].sort((a, b) => a.date.localeCompare(b.date));
    const completedDates = new Set(sorted.filter((e) => e.completed).map((e) => e.date));
    const mostRecent = sorted[sorted.length - 1];
    const paperDates = paperFor(new Set(sorted.map((e) => e.itemIdentity)));
    const recordDates = paperDates.length === 0 ? sorted.map((e) => e.date) : [...sorted.map((e) => e.date), ...paperDates].sort();
    push(item, sorted[0].category, mostRecent.itemIdentity, mostRecent.isArchived, recordDates, paperDates, completedDates);
  }

  // Supplements entered from paper that have never had a dose.
  for (const it of paperItems) {
    if (byItem.has(it.rawName)) continue;
    const paperDates = paperFor([it.identity]);
    if (paperDates.length === 0) continue;
    push(it.rawName, it.category, it.identity, it.isArchived, paperDates, paperDates, new Set());
  }

  return stats.sort((a, b) => b.daysCompleted - a.daysCompleted);
}

/** Convenience wrapper for the common case of filtering events to one slice
 * of the dataset, then computing stats against every date the app was used
 * at all (rather than a caller-chosen date list). A paper-only supplement
 * is held to the same filter through its item's type, name and category. */
export function computeItemStatsForFilter(
  events: CanonicalEvent[],
  predicate: (e: CanonicalEvent) => boolean,
  paper?: PaperTracking,
): ItemStats[] {
  const activeDates = Array.from(trackedCalendarDates(events)).sort();
  const paperItems = (paper?.items ?? []).filter((it) =>
    predicate({
      id: "",
      date: "",
      item: it.rawName,
      itemType: it.itemType,
      category: it.category,
      value: null,
      completed: false,
      isArchived: it.isArchived,
      source: "item-log",
      itemIdentity: it.identity,
      note: null,
      updatedAt: null,
      mealTag: null,
    }),
  );
  return computeItemStats(events.filter(predicate), activeDates, paper, paperItems);
}
