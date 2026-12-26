import type { ReactNode } from "react";

/** What each area is told about the day that is chosen. */
export interface Chosen {
  day: string;
  today: string;
  /** The day that something added at this moment belongs to. */
  dayNow: () => string;
  onTrends: () => void;
}

/** What each area brings. Its sheets are its own business, and open over any place. */
export interface OnDay {
  /** What a day of the week holds. */
  boxes: (date: string) => ReactNode;
  card: ReactNode;
  sheets: ReactNode;
}
