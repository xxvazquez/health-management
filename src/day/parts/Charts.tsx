"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

/** Above a graph: the value that is chosen, when it was, and something at the right. */
export const Reading = ({ value, when, children }: { value?: string; when?: string; children?: ReactNode }) => (
  <div className="reading">
    <p>
      {value && (
        <>
          {value} <small>· {when}</small>
        </>
      )}
    </p>
    {children}
  </div>
);

/** One place along the bottom of a graph and its value. */
export interface Dot {
  at: number;
  value: number;
}

type Name = { at: number; text: string };

/** Drawn as wide as it is shown, so that its letters keep their size. */
function useWide<T extends Element>() {
  const box = useRef<T>(null);
  const [wide, setWide] = useState(343);
  useLayoutEffect(() => {
    const measure = () => box.current?.clientWidth && setWide(box.current.clientWidth);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  return [box, wide] as const;
}

/** Half as wide as a name is, about. */
const half = (text: string) => 3.2 * text.length + 1;

/** The names below a graph whose floor is at `y`. One too close to the next has only its line. */
function Names({ names, x, y, wide }: { names: Name[]; x: (at: number) => number; y: number; wide: number }) {
  return names.map(({ at, text }, i) => (
    <g key={at}>
      <line className="tick" x1={x(at)} x2={x(at)} y1={y} y2={y + 4} />
      {(i === names.length - 1 || x(names[i + 1].at) - x(at) > half(text) + half(names[i + 1].text)) && (
        <text className="axis" x={Math.min(Math.max(x(at), half(text)), wide - half(text))} y={y + 17} textAnchor="middle">
          {text}
        </text>
      )}
    </g>
  ));
}

const SMALL = { high: 76, top: 6, floor: 54 };

/** How something went, at a glance: the line over time, filled down to its lowest, with its trend and a ring around its `best`. It is only looked at. */
export function Glance({ dots, from, to, names, line, best }: { dots: Dot[]; from: number; to: number; names: Name[]; line?: [Dot, Dot]; best?: Dot }) {
  const [box, wide] = useWide<SVGSVGElement>();
  const values = [...dots, ...(line ?? [])].map(({ value }) => value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const { top, floor } = SMALL;
  // A dot at either end stays whole.
  const x = (at: number) => (to > from ? 4 + ((wide - 8) * (at - from)) / (to - from) : wide - 4);
  // One that never changed goes through the middle.
  const y = (value: number) => (high > low ? floor - 8 - ((floor - 8 - top) * (value - low)) / (high - low) : (top + floor) / 2);
  const points = dots.map(({ at, value }) => `${x(at)},${y(value)}`).join(" ");
  const [first, last] = [dots[0], dots.at(-1)!];
  return (
    <svg ref={box} className="graph glance" height={SMALL.high} aria-hidden="true">
      <polygon points={`${x(first.at)},${floor} ${points} ${x(last.at)},${floor}`} />
      <line className="tick" x2={wide} y1={floor} y2={floor} />
      <Names names={names} x={x} y={floor} wide={wide} />
      {line && <line className="trend" x1={x(line[0].at)} y1={y(line[0].value)} x2={x(line[1].at)} y2={y(line[1].value)} />}
      <polyline points={points} />
      <circle className="chosen" cx={x(last.at)} cy={y(last.value)} r={3.5} />
      {best && <circle className="best" cx={x(best.at)} cy={y(best.value)} r={4.5} />}
    </svg>
  );
}

/** One column, or some side by side, with its number above it when there are few. */
export interface Column {
  tone?: string;
  n: number;
}
/** With more groups than this the numbers have no room. */
const NUMBERED = 6;
const BARS = { high: 88, floor: 66, top: 16 };

/** How many of something in each stretch of time, one after the other. One without a record is null, and has only a short line. */
export function Columns({ label, groups, names = [] }: { label: string; groups: (Column[] | null)[]; names?: string[] }) {
  const [box, wide] = useWide<SVGSVGElement>();
  const { high, floor, top } = BARS;
  const most = Math.max(1, ...groups.flatMap((group) => group?.map(({ n }) => n) ?? []));
  const room = wide / groups.length;
  const numbered = groups.length <= NUMBERED;
  return (
    <svg ref={box} className="graph columns" height={names.length ? high : floor + 1} role="img" aria-label={label}>
      {groups.map((group, i) => {
        const bars = group ?? [{ n: 0 }];
        const bar = Math.min(18, (room * 0.76) / bars.length);
        const left = room * (i + 0.5) - (bar * bars.length) / 2;
        return bars.map(({ tone, n }, k) => {
          const tall = n ? Math.max(2, ((floor - top) * n) / most) : 0;
          return (
            <g key={`${i} ${k}`} className={tone}>
              {tall > 0 ? <rect x={left + bar * k + 0.5} y={floor - tall} width={bar - 1} height={tall} rx={Math.min(2, bar / 4)} /> : <line className="tick" x1={left + bar * k} x2={left + bar * (k + 1)} y1={floor} y2={floor} />}
              {numbered && n > 0 && (
                <text x={left + bar * (k + 0.5)} y={floor - tall - 4} textAnchor="middle">
                  {n}
                </text>
              )}
            </g>
          );
        });
      })}
      <Names names={names.map((text, at) => ({ at, text }))} x={(at) => room * (at + 0.5)} y={floor} wide={wide} />
    </svg>
  );
}

const HIGH = 220;
const TOP = 16;
/** With seven numbers, which begin with room of their own. */
const TALL = { high: 236, top: 4 };
const BOTTOM = 22;
/** Room for the numbers at the right. */
const NUMBERS = 26;
/** Up to as many as this, every dot can be told from the next. */
const DOTS = 40;

/** Three to five round numbers around everything there is to show. */
export function numbersAround(low: number, high: number): number[] {
  const step = [0.25, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((one) => Math.ceil(high / one) - Math.floor(low / one) <= 4) ?? 5000;
  const first = Math.floor(low / step);
  const last = Math.max(first + 1, Math.ceil(high / step));
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** What a graph of a fixed scale shows besides its line. */
export interface Scale {
  /** The numbers at the right, with some room below the first and above the last. */
  numbers: number[];
  room: number;
  /** The line stops where there is nothing for longer than this. */
  gap: number;
  /** The line steps back while only some of the records show. */
  quiet: boolean;
  /** The coloured part, from one value to another. */
  good: [number, number];
  /** Each single record, in its own colour. A tap on one chooses it. */
  marks: Mark[];
  picked?: string;
  onPick: (id: string) => void;
}
export interface Mark extends Dot {
  id: string;
  tone: string;
  /** Steps back behind the others. */
  quiet?: boolean;
}
/** So near to a record a tap is meant for it. */
const NEAR = 18;

/** Values over time, with both axes. With a `scale` the line stops where there is no record, and a tap can choose a single one. A finger or the arrow keys choose one, and the screen says which. */
export function Graph({ label, dots, from, to, names, line, scale, chosen, says, onChoose }: { label: string; dots: Dot[]; from: number; to: number; names: Name[]; line?: [Dot, Dot]; scale?: Scale; chosen: Dot; says: string; onChoose: (dot: Dot) => void }) {
  const [box, wide] = useWide<HTMLDivElement>();
  const pressed = useRef(0);
  const values = [...dots, ...(line ?? [])].map(({ value }) => value);
  const numbers = scale?.numbers ?? numbersAround(Math.min(...values), Math.max(...values));
  const room = scale?.room ?? 0;
  const [low, high] = [numbers[0] - room, numbers.at(-1)! + room];
  const end = wide - NUMBERS;
  const { high: tall, top } = scale ? TALL : { high: HIGH, top: TOP };
  const floor = tall - BOTTOM;
  const x = (at: number) => (to > from ? (end * (at - from)) / (to - from) : end);
  const y = (value: number) => floor - ((floor - top) * (value - low)) / (high - low);
  const place = dots.indexOf(chosen);
  const picked = scale?.marks.find(({ id }) => id === scale.picked);
  const parts: Dot[][] = [];
  for (const dot of dots) {
    const part = parts.at(-1);
    if (part && !(scale && dot.at - part.at(-1)!.at > scale.gap)) part.push(dot);
    else parts.push([dot]);
  }

  const read = (event: PointerEvent<HTMLDivElement>) => {
    const area = event.currentTarget.getBoundingClientRect();
    const at = event.clientX - area.left;
    if (scale) {
      // A mouse that only passes over leaves the chosen record as it is.
      if (event.type === "pointermove" && !(event.buttons && Math.abs(event.clientX - pressed.current) > 8)) return;
      if (event.type === "pointerdown") {
        pressed.current = event.clientX;
        const far = (mark: Mark) => Math.hypot(x(mark.at) - at, y(mark.value) - (event.clientY - area.top));
        const nearest = scale.marks.filter(({ quiet }) => !quiet).sort((a, b) => far(a) - far(b))[0];
        if (nearest && far(nearest) < NEAR) return scale.onPick(nearest.id);
      }
    }
    onChoose(dots.reduce((a, b) => (Math.abs(x(b.at) - at) < Math.abs(x(a.at) - at) ? b : a)));
  };
  const step = (event: KeyboardEvent) => {
    const next = dots[place + ({ ArrowLeft: -1, ArrowRight: 1 }[event.key] ?? 0)];
    if (next && next !== chosen) onChoose(next);
  };
  return (
    <div ref={box} className="graph" role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={dots.length - 1} aria-valuenow={place} aria-valuetext={says} onPointerDown={read} onPointerMove={read} onKeyDown={step}>
      <svg width={wide} height={tall} aria-hidden="true">
        {scale && <rect className="good" width={end} y={y(scale.good[1])} height={y(scale.good[0]) - y(scale.good[1])} />}
        {numbers.map((number) => (
          <g key={number}>
            <line className="across" x2={end} y1={y(number)} y2={y(number)} />
            <text x={wide} y={y(number) + 4} textAnchor="end">
              {number}
            </text>
          </g>
        ))}
        <line className="tick" x2={end} y1={floor} y2={floor} />
        <Names names={names} x={x} y={floor} wide={wide} />
        {scale?.marks.map(({ id, at, value, tone, quiet }) => <circle key={id} className={`mark ${tone}${quiet ? " behind" : ""}`} cx={x(at)} cy={y(value)} r={scale.marks.length < 100 ? 3 : 2} />)}
        {line && <line className="trend" x1={x(line[0].at)} y1={y(line[0].value)} x2={x(line[1].at)} y2={y(line[1].value)} />}
        {parts.map((part) => <polyline key={part[0].at} className={scale?.quiet ? "behind" : undefined} points={part.map(({ at, value }) => `${x(at)},${y(value)}`).join(" ")} />)}
        {parts.flatMap((part) => (dots.length < DOTS || part.length === 1 ? part : [])).map(({ at, value }) => <circle key={at} cx={x(at)} cy={y(value)} r={1.5} />)}
        {!picked && !scale?.quiet && <line className="tick" x1={x(chosen.at)} x2={x(chosen.at)} y1={scale ? top : top - 8} y2={floor} />}
        {!picked && !scale?.quiet && <circle className="chosen" cx={x(chosen.at)} cy={y(chosen.value)} r={3} />}
        {picked && <circle className={`mark picked ${picked.tone}`} cx={x(picked.at)} cy={y(picked.value)} r={6} />}
      </svg>
    </div>
  );
}
