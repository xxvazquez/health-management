import type { ReactNode } from "react";
import type { Boxes } from "../Week";

/** What each area is told about the day that is chosen for it. */
export interface Chosen {
  day: string;
  today: string;
  /** The day that something added at this moment belongs to. */
  dayNow: () => string;
  onTrends: () => void;
  /** Does what records something new. On an earlier day, or for what isn't planned on this one and is `unplanned` by that name, only after asking. */
  record: (then: () => void, unplanned?: string) => void;
  /** The dates to choose from, to stand first in its card, with what each day holds. */
  week: (boxes: Boxes) => ReactNode;
  /** Goes to another day in this card only. */
  onDay: (day: string) => void;
  /** What shows and hides them, for the header of its card. */
  tools: ReactNode;
  /** The earlier day with the way back, for a card without a heading that says it. */
  line?: ReactNode;
  /** The heading above what there is to record: the day, when it isn't today, with the way back. */
  log: { heading: string; end: ReactNode; steady: boolean };
}

/** What each area brings. Its sheets are its own business, and open over any place. */
export interface OnDay {
  card: ReactNode;
  sheets: ReactNode;
}
