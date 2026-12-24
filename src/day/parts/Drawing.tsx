import type { ReactNode } from "react";

/** The frame for a drawing of Lauva's own, for what no icon set has, or for one made on a square of another `side`. */
export function Drawing({ size = 24, side = 28, children }: { size?: number; side?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${side} ${side}`} fill="none" stroke="currentColor" strokeWidth={(1.6 / 28) * side} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {children}
    </svg>
  );
}
