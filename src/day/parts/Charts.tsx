"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

const RING = 88;
const THICK = 11;
const APART = 3;
/** The least of the ring a part takes with the gap after it, so that one of many can still be seen. */
const LEAST = 6;

/** Parts of a whole as a ring, with something to say in the middle. A `quiet` part steps back. */
export function Ring({ parts, says, children }: { parts: { tone: string; n: number; quiet?: boolean }[]; says: string; children: ReactNode }) {
  const radius = (RING - THICK) / 2;
  const around = 2 * Math.PI * radius;
  const all = parts.reduce((sum, { n }) => sum + n, 0);
  const lengths = parts.map(({ n }) => (n ? Math.max((around * n) / all, LEAST) : 0));
  // The largest part gives what the smallest were given.
  const largest = lengths.indexOf(Math.max(...lengths));
  if (all) lengths[largest] += around - lengths.reduce((sum, one) => sum + one, 0);
  return (
    <div className="ring" role="img" aria-label={says}>
      <svg width={RING} height={RING} aria-hidden="true">
        {!all && <circle className="none" cx={RING / 2} cy={RING / 2} r={radius} strokeWidth={THICK} />}
        {parts.map(({ tone, n, quiet }, i) => (
          <circle key={tone} className={`${tone}${quiet ? " quiet-part" : ""}`} cx={RING / 2} cy={RING / 2} r={radius} strokeWidth={THICK} strokeDasharray={`${n === all ? lengths[i] : Math.max(lengths[i] - APART, 0)} ${around}`} strokeDashoffset={-lengths.slice(0, i).reduce((sum, before) => sum + before, 0)} transform={`rotate(-90 ${RING / 2} ${RING / 2})`} />
        ))}
      </svg>
      <div>{children}</div>
    </div>
  );
}

/** From zero to the higher of then and now: what stayed, and in a stronger colour what was gained, or in grey what was lost. */
export function Change({ from, to }: { from: number; to: number }) {
  const stayed = Math.max(0, Math.min(from, to));
  return (
    <span className="change-bar" aria-hidden="true">
      <i style={{ flexGrow: stayed }} />
      {from !== to && <i className={to > from ? "gained" : "lost"} style={{ flexGrow: Math.max(from, to) - stayed }} />}
    </span>
  );
}

/** Which of the two colours of that bar is which. */
export const Went = ({ up, children }: { up: boolean; children: ReactNode }) => <span className={`went ${up ? "gained" : "lost"}`}>{children}</span>;

/** One place along the bottom of a graph and its value. */
export interface Dot {
  at: number;
  value: number;
}

const HIGH = 220;
const TOP = 16;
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

/** Values over time, with both axes. A finger or the arrow keys choose one, and the screen says which. */
export function Graph({ label, dots, from, to, names, line, chosen, says, onChoose }: { label: string; dots: Dot[]; from: number; to: number; names: { at: number; text: string }[]; line?: [Dot, Dot]; chosen: Dot; says: string; onChoose: (dot: Dot) => void }) {
  const box = useRef<HTMLDivElement>(null);
  // Drawn as wide as it is shown, so that its letters keep their size.
  const [wide, setWide] = useState(343);
  useLayoutEffect(() => {
    const measure = () => box.current?.clientWidth && setWide(box.current.clientWidth);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  const values = [...dots, ...(line ?? [])].map(({ value }) => value);
  const numbers = numbersAround(Math.min(...values), Math.max(...values));
  const [low, high] = [numbers[0], numbers.at(-1)!];
  const end = wide - NUMBERS;
  const floor = HIGH - BOTTOM;
  const x = (at: number) => (to > from ? (end * (at - from)) / (to - from) : end);
  const y = (value: number) => floor - ((floor - TOP) * (value - low)) / (high - low);
  const place = dots.indexOf(chosen);

  const read = (event: PointerEvent<HTMLDivElement>) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left;
    onChoose(dots.reduce((a, b) => (Math.abs(x(b.at) - at) < Math.abs(x(a.at) - at) ? b : a)));
  };
  const step = (event: KeyboardEvent) => {
    const next = dots[place + ({ ArrowLeft: -1, ArrowRight: 1 }[event.key] ?? 0)];
    if (next && next !== chosen) onChoose(next);
  };
  return (
    <div ref={box} className="graph" role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={dots.length - 1} aria-valuenow={place} aria-valuetext={says} onPointerDown={read} onPointerMove={read} onKeyDown={step}>
      <svg width={wide} height={HIGH} aria-hidden="true">
        {numbers.map((number) => (
          <g key={number}>
            <line className="across" x2={end} y1={y(number)} y2={y(number)} />
            <text x={wide} y={y(number) + 4} textAnchor="end">
              {number}
            </text>
          </g>
        ))}
        {names.map(({ at, text }) => (
          <g key={at}>
            <line className="tick" x1={x(at)} x2={x(at)} y1={floor} y2={floor + 4} />
            <text x={Math.max(x(at), 12)} y={HIGH - 5} textAnchor="middle">
              {text}
            </text>
          </g>
        ))}
        {line && <line className="trend" x1={x(line[0].at)} y1={y(line[0].value)} x2={x(line[1].at)} y2={y(line[1].value)} />}
        <polyline points={dots.map(({ at, value }) => `${x(at)},${y(value)}`).join(" ")} />
        {dots.length < DOTS && dots.map(({ at, value }) => <circle key={at} cx={x(at)} cy={y(value)} r={1.5} />)}
        <line className="tick" x1={x(chosen.at)} x2={x(chosen.at)} y1={TOP - 8} y2={floor} />
        <circle className="chosen" cx={x(chosen.at)} cy={y(chosen.value)} r={3} />
      </svg>
    </div>
  );
}
