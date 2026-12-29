import type { ReactNode } from "react";

/** What each area is told about the day that is chosen. */
export interface Chosen {
  day: string;
  today: string;
  /** The day that something added at this moment belongs to. */
  dayNow: () => string;
  onTrends: () => void;
  /** Does what records something new. On an earlier day, or for what isn't planned on this one and is `unplanned` by that name, only after asking. */
  record: (then: () => void, unplanned?: string) => void;
  /** Its week, to stand first in its card, with what a day holds. */
  week: (area: "stool" | "workout", boxes: (date: string) => ReactNode) => ReactNode;
}

/** What each area brings. Its sheets are its own business, and open over any place. */
export interface OnDay {
  card: ReactNode;
  sheets: ReactNode;
}
