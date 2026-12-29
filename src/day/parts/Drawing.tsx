import type { ReactNode } from "react";

/** How thick a line is on screen: that of a Phosphor icon of 20px, so that a larger drawing isn't bolder. */
const LINE = 1.25;

/** The frame for a drawing of Lauva's own, for what no icon set has, or for one made on a square of another `side`. `trim` cuts the empty edge around it, so it is as large as the icons beside it. */
export function Drawing({ size = 24, side = 28, trim = 0, children }: { size?: number; side?: number; trim?: number; children: ReactNode }) {
  const shown = side - 2 * trim;
  return (
    <svg width={size} height={size} viewBox={`${trim} ${trim} ${shown} ${shown}`} fill="none" stroke="currentColor" strokeWidth={(LINE * shown) / size} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {children}
    </svg>
  );
}
