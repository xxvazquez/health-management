"use client";

import { Across, BOTTOM, Here, HIGH, Names, NUMBERS, Slide, useWide, type Name } from "./Charts";

const TOP = 6;

/** One record: its place along the bottom and the steps of the scale it was on. */
export interface Point {
  at: number;
  steps: number[];
}

/** Every record on a scale from 1 to `steps`, joined by a line in their order. One on two steps has a point on each. `toneOf` gives a step its colour, with `behind` for one that steps back.
 * A finger or the arrow keys choose one of `count` places, and the screen says what was in it. */
export function Points({ label, steps, count, points, toneOf, names, chosen, says, onChoose }: { label: string; steps: number; count: number; points: Point[]; toneOf: (step: number) => string; names: Name[]; chosen: number; says: string; onChoose: (at: number) => void }) {
  const [box, wide] = useWide<HTMLDivElement>();
  const floor = HIGH - BOTTOM;
  const high = (floor - TOP) / steps;
  const y = (step: number) => floor - high * (step - 0.5);
  const end = wide - NUMBERS;
  const room = end / count;
  const x = (at: number) => room * (at + 0.5);
  const dots = points.flatMap(({ at, steps }) => steps.map((step) => ({ at, step })));
  const line = dots
    .map(({ at, step }, i) => {
      if (i === 0) return `M${x(at)} ${y(step)}`;
      const before = dots[i - 1];
      const middle = (x(before.at) + x(at)) / 2;
      return `C${middle} ${y(before.step)} ${middle} ${y(step)} ${x(at)} ${y(step)}`;
    })
    .join("");
  return (
    <Slide box={box} look="points" label={label} count={count} place={chosen} says={says} onRead={(left) => onChoose(Math.min(count - 1, Math.max(0, Math.floor(left / room))))} onPlace={onChoose} high={HIGH} wide={wide}>
      <Across numbers={Array.from({ length: steps }, (_, i) => i + 1)} wide={wide} y={y} />
      <Here x={x(chosen)} from={TOP} to={floor} />
      <path d={line} />
      {dots.map(({ at, step }, i) => (
        <circle key={i} className={toneOf(step)} cx={x(at)} cy={y(step)} r={4.5} />
      ))}
      <Names names={names} x={x} y={floor} wide={end} />
    </Slide>
  );
}
