"use client";

import { Across, BOTTOM, Floor, HIGH, Names, NUMBERS, numbersAround, Slide, useWide, type Name } from "./Charts";
import type { Slice } from "./Shares";

/** One stretch of time: what stands above the line and what hangs below it, each from the line outwards. */
export interface Reach {
  above: Slice[];
  below: Slice[];
}

/** Room for a word at the left of each half. */
const WORD = 20;

const sum = (slices: Slice[]) => slices.reduce((all, { n }) => all + n, 0);
/** Where each part begins and ends, counted from the line. */
const layersOf = (slices: Slice[]) => slices.map((_, i) => ({ from: sum(slices.slice(0, i)), to: sum(slices.slice(0, i + 1)) }));

/** How many of each kind over time, one half above a line and the other below. When `joined`, soft bands lead from a kind to itself in the next stretch, unless there is nothing in one of them.
 * A finger or the arrow keys choose a stretch, and the screen says what was in it. */
export function Tide({ label, reaches, words, names, joined, chosen, says, onChoose }: { label: string; reaches: Reach[]; words: [string, string]; names: Name[]; joined: boolean; chosen: number; says: string; onChoose: (at: number) => void }) {
  const [box, wide] = useWide<HTMLDivElement>();
  const [up, down] = [Math.max(...reaches.map(({ above }) => sum(above))), Math.max(...reaches.map(({ below }) => sum(below)))];
  // In whole steps, which are easy to read.
  const step = Math.max(1, numbersAround(0, Math.max(up, down, 1))[1]);
  const [most, least] = [Math.max(1, Math.ceil(up / step)) * step, Math.max(1, Math.ceil(down / step)) * step];
  const floor = HIGH - BOTTOM;
  const unit = (floor - 2 * WORD) / (most + least);
  const zero = WORD + most * unit;
  const end = wide - NUMBERS;
  const room = end / reaches.length;
  const bar = Math.min(26, room * 0.56);
  const x = (at: number) => room * (at + 0.5);
  const halves = [
    { half: "above", way: -1 },
    { half: "below", way: 1 },
  ] as const;
  const numbers = Array.from({ length: (most + least) / step + 1 }, (_, i) => i * step - least);
  const empty = reaches.map(({ above, below }) => sum(above) + sum(below) === 0);
  const inside = (at: number) => Math.min(reaches.length - 1, Math.max(0, at));
  const height = (number: number) => zero - number * unit;
  return (
    <Slide box={box} look="tide" label={label} count={reaches.length} place={chosen} says={says} onRead={(left) => onChoose(inside(Math.floor(left / room)))} onPlace={onChoose} high={HIGH} wide={wide}>
      <rect className="now" x={x(chosen) - room / 2} width={room} height={floor} />
      <Across numbers={numbers} wide={wide} y={height} />
      <Floor wide={end} y={zero} />
      {halves.map(({ half, way }) =>
        reaches.map((reach, at) => {
          const here = layersOf(reach[half]);
          const next = joined && reaches[at + 1] && !empty[at] && !empty[at + 1] ? layersOf(reaches[at + 1][half]) : null;
          const y = (n: number) => zero + way * n * unit;
          const [left, right] = [x(at) + bar / 2, x(at + 1) - bar / 2];
          const mid = (left + right) / 2;
          return reach[half].map(({ tone, quiet }, i) => {
            const { from, to } = here[i];
            const then = next?.[i];
            return (
              <g key={`${half} ${at} ${tone}`} className={quiet ? `${tone} behind` : tone}>
                {then && (to > from || then.to > then.from) && <path d={`M${left} ${y(from)}C${mid} ${y(from)} ${mid} ${y(then.from)} ${right} ${y(then.from)}V${y(then.to)}C${mid} ${y(then.to)} ${mid} ${y(to)} ${left} ${y(to)}Z`} />}
                {to > from && <rect x={x(at) - bar / 2} y={Math.min(y(from), y(to))} width={bar} height={(to - from) * unit} />}
              </g>
            );
          });
        }),
      )}
      <text y={12}>{words[0]}</text>
      <text y={floor - 6}>{words[1]}</text>
      <Names names={names} x={x} y={floor} wide={end} />
    </Slide>
  );
}
