import type { ReactNode } from "react";
import { FEATHER } from "./feather";
import { HOUSE } from "./house";
import { PHOSPHOR } from "./phosphor";

/** Those drawn with lines instead of shapes. */
const LINES = { home: HOUSE, diary: FEATHER };

export type IconName = keyof typeof PHOSPHOR | keyof typeof LINES;

/** An icon of the Phosphor set, or the house of Home or the feather of Diary, with anything drawn over it, or a drawing of our own on the same square.
 * A share makes the drawing smaller in the same space. */
export function Icon({ name, size = 20, share = 1, children }: { name?: IconName; size?: number; share?: number; children?: ReactNode }) {
  const lines = name === "home" || name === "diary" ? LINES[name] : undefined;
  const shapes: readonly string[] = name && name !== "home" && name !== "diary" ? PHOSPHOR[name] : [];
  const side = 256 / share;
  const edge = (256 - side) / 2;
  return (
    <svg width={size} height={size} viewBox={`${edge} ${edge} ${side} ${side}`} fill="currentColor" aria-hidden="true">
      {shapes.map((shape, i) => (
        <path key={i} d={shape} />
      ))}
      {lines && (
        <g transform="scale(10.6667)" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          {lines.map((line) => (
            <path key={line} d={line} />
          ))}
        </g>
      )}
      {children}
    </svg>
  );
}
