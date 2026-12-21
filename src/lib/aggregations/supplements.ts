import type { CanonicalEvent } from "@/lib/types";
import { computeItemStatsForFilter, type ItemStats, type PaperTracking } from "./itemStats";

export function supplementStats(events: CanonicalEvent[], paper?: PaperTracking): ItemStats[] {
  return computeItemStatsForFilter(events, (e) => e.itemType === "supplement", paper);
}
