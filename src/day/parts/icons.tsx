import type { ReactNode } from "react";
import { FEATHER } from "./feather";
import { HOUSE } from "./house";
import { HUGEICONS } from "./hugeicons";

export type IconName = keyof typeof HUGEICONS | "home" | "diary";
const LINES: Record<IconName, readonly string[]> = { ...HUGEICONS, home: HOUSE, diary: FEATHER };

/** An icon of Hugeicons, with lines of 1.25px at most and anything drawn over it, or a drawing of our own on the same square.
 * A share makes the drawing smaller in the same space. */
export function Icon({ name, size = 20, share = 1, children }: { name?: IconName; size?: number; share?: number; children?: ReactNode }) {
  const side = 256 / share;
  const edge = (256 - side) / 2;
  return (
    <svg width={size} height={size} viewBox={`${edge} ${edge} ${side} ${side}`} fill="currentColor" aria-hidden="true">
      {name && (
        <g transform="scale(10.6667)" fill="none" stroke="currentColor" strokeWidth={Math.min(1.5, 30 / size)} strokeLinecap="round" strokeLinejoin="round">
          {LINES[name].map((line) => (
            <path key={line} d={line} />
          ))}
        </g>
      )}
      {children}
    </svg>
  );
}
