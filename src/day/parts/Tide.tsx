"use client";

import { useId } from "react";
import { Across, BOTTOM, Here, HIGH, Names, NUMBERS, Slide, useWide, type Name } from "./Charts";

/** Room above the highest step. */
const TOP = 6;
/** The thinnest the band gets, so that it stays in sight. */
const THIN = 6;

/** Where something lay on a scale from 1 to `steps` over time: one band from the lower to the upper end of each stretch, with colour only inside `good`. A stretch without any is null, and the band goes on to the next.
 * A finger or the arrow keys choose a stretch, and the screen says what was in it. */
export function Tide({ label, steps, good, ranges, names, chosen, says, onChoose }: { label: string; steps: number; good: [number, number]; ranges: ([number, number] | null)[]; names: Name[]; chosen: number; says: string; onChoose: (at: number) => void }) {
  const [box, wide] = useWide<HTMLDivElement>();
  const clip = useId();
  const floor = HIGH - BOTTOM;
  const high = (floor - TOP) / steps;
  // Each step is as high as the others, with its line in the middle.
  const y = (value: number) => floor - high * (value - 0.5);
  const end = wide - NUMBERS;
  const room = end / ranges.length;
  const x = (at: number) => room * (at + 0.5);
  const inside = (at: number) => Math.min(ranges.length - 1, Math.max(0, at));
  const points = ranges.flatMap((range, at) => {
    if (!range) return [];
    const [low, up] = [y(range[0]), y(range[1])];
    const more = Math.max(0, THIN - (low - up)) / 2;
    return [{ x: x(at), low: low + more, up: up - more }];
  });
  // One alone is as wide as its stretch.
  const ends = points.length === 1 ? [-1, 1].map((side) => ({ ...points[0], x: points[0].x + (side * room) / 4 })) : points;
  const along = (edge: "low" | "up", way: typeof ends) =>
    way.map((point, i) => {
      const before = way[i - 1];
      const middle = before && (before.x + point.x) / 2;
      return before ? `C${middle} ${before[edge]} ${middle} ${point[edge]} ${point.x} ${point[edge]}` : `${point.x} ${point[edge]}`;
    }).join("");
  const band = ends.length ? `M${along("up", ends)}L${along("low", ends.toReversed())}Z` : "";
  const [from, to] = [y(good[1] + 0.5), y(good[0] - 0.5)];
  return (
    <Slide box={box} look="tide" label={label} count={ranges.length} place={chosen} says={says} onRead={(left) => onChoose(inside(Math.floor(left / room)))} onPlace={onChoose} high={HIGH} wide={wide}>
      <clipPath id={clip}>
        <rect width={end} y={from} height={to - from} />
      </clipPath>
      <rect className="good" width={end} y={from} height={to - from} />
      <Across numbers={Array.from({ length: steps }, (_, i) => i + 1)} wide={wide} y={y} />
      <path d={band} />
      <path className="good" d={band} clipPath={`url(#${clip})`} />
      <Here x={x(chosen)} from={TOP} to={floor} />
      <Names names={names} x={x} y={floor} wide={end} />
    </Slide>
  );
}
