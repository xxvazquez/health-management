import { PHOSPHOR } from "./phosphor";

export type IconName = keyof typeof PHOSPHOR;

/** An icon of the Phosphor set. A share makes the drawing smaller in the same space. */
export function Icon({ name, size = 20, share = 1 }: { name: IconName; size?: number; share?: number }) {
  const shapes: readonly string[] = PHOSPHOR[name];
  const side = 256 / share;
  const edge = (256 - side) / 2;
  return (
    <svg width={size} height={size} viewBox={`${edge} ${edge} ${side} ${side}`} fill="currentColor" aria-hidden="true">
      {shapes.map((shape, i) => (
        <path key={i} d={shape} opacity={shapes.length > 1 && i === 0 ? 0.4 : undefined} />
      ))}
    </svg>
  );
}
