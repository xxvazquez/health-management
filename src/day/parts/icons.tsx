import type { ReactNode } from "react";
import { HOUSE } from "./house";
import { PHOSPHOR } from "./phosphor";

export type IconName = keyof typeof PHOSPHOR | "home";

/** An icon of the Phosphor set, or the house of Home, with anything drawn over it, or a drawing of our own on the same square.
 * A share makes the drawing smaller in the same space. */
export function Icon({ name, size = 20, share = 1, children }: { name?: IconName; size?: number; share?: number; children?: ReactNode }) {
  const shapes: readonly string[] = name && name !== "home" ? PHOSPHOR[name] : [];
  const side = 256 / share;
  const edge = (256 - side) / 2;
  return (
    <svg width={size} height={size} viewBox={`${edge} ${edge} ${side} ${side}`} fill="currentColor" aria-hidden="true">
      {shapes.map((shape, i) => (
        <path key={i} d={shape} />
      ))}
      {name === "home" && (
        <g transform="scale(10.6667)" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          {HOUSE.map((line) => (
            <path key={line} d={line} />
          ))}
        </g>
      )}
      {children}
    </svg>
  );
}
