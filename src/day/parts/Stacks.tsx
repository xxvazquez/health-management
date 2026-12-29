"use client";

import { Across, BOTTOM, Floor, HIGH, Names, NUMBERS, numbersAround, Slide, useWide, type Name } from "./Charts";
import type { Slice } from "./Shares";

/** Room above the highest line. */
const TOP = 10;
/** The white between two parts. */
const GAP = 1.5;

const sum = (slices: Slice[]) => slices.reduce((all, { n }) => all + n, 0);

/** How many of each kind over time: a bar for each stretch, with its kinds on top of each other, the first at the bottom. The bar that is chosen is stronger.
 * A finger or the arrow keys choose one, and the screen says what was in it. */
export function Stacks({ label, bars, names, chosen, says, onChoose }: { label: string; bars: Slice[][]; names: Name[]; chosen: number; says: string; onChoose: (at: number) => void }) {
  const [box, wide] = useWide<HTMLDivElement>();
  const most = Math.max(1, ...bars.map(sum));
  // In whole steps, which are easy to read.
  const step = Math.max(1, numbersAround(0, most)[1]);
  const steps = Math.ceil(most / step);
  const floor = HIGH - BOTTOM;
  const y = (n: number) => floor - (n * (floor - TOP)) / (steps * step);
  const end = wide - NUMBERS;
  const room = end / bars.length;
  const bar = Math.min(30, room * 0.64);
  const x = (at: number) => room * (at + 0.5);
  return (
    <Slide box={box} look="stacks" label={label} count={bars.length} place={chosen} says={says} onRead={(left) => onChoose(Math.min(bars.length - 1, Math.max(0, Math.floor(left / room))))} onPlace={onChoose} high={HIGH} wide={wide}>
      <Across numbers={Array.from({ length: steps + 1 }, (_, i) => i * step)} wide={wide} y={y} />
      {bars.map((slices, at) => (
        <g key={at} className={at === chosen ? "now" : undefined}>
          {slices.map(({ tone, n, quiet }, i) => {
            const from = sum(slices.slice(0, i));
            const under = from > 0 ? GAP : 0;
            return n > 0 && <rect key={tone} className={quiet ? `${tone} behind` : tone} x={x(at) - bar / 2} y={y(from + n)} width={bar} height={Math.max(1, y(from) - y(from + n) - under)} />;
          })}
        </g>
      ))}
      <Floor wide={end} y={floor} />
      <Names names={names} x={x} y={floor} wide={end} />
    </Slide>
  );
}
