import type { ReactNode } from "react";

/** The frame for a drawing of Lauva's own, for what no icon set has, or for one made on a square of another `side`. `trim` cuts the empty edge around it, so it is as large as the icons beside it. */
export function Drawing({ size = 24, side = 28, trim = 0, children }: { size?: number; side?: number; trim?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox={`${trim} ${trim} ${side - 2 * trim} ${side - 2 * trim}`} fill="none" stroke="currentColor" strokeWidth={(1.6 / 28) * side} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {children}
    </svg>
  );
}
