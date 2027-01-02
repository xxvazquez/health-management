"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";

/** Above a graph: the value that is chosen, when it was, and something at the right. */
export const Reading = ({ value, when, children }: { value?: string; when?: string; children?: ReactNode }) => (
  <div className="reading">
    <p>
      {value && (
        <>
          {value}
          {when && <small>&nbsp;·&nbsp;{when}</small>}
        </>
      )}
    </p>
    {children}
  </div>
);

/** Numbers with their columns, set apart from what follows. */
export const Amounts = ({ children }: { children: ReactNode }) => <div className="amounts">{children}</div>;

/** Names for the columns, one each. */
export const named = (names: string[]) => names.map((text, at) => ({ at, text }));

/** What to know about the numbers above it. Two of them stand at both ends, each in a span. */
export const Footnote = ({ children }: { children: ReactNode }) => (
  <p className="footnote">
    <small>{children}</small>
  </p>
);

/** One place along the bottom of a graph and its value. */
interface Dot {
  at: number;
  value: number;
}

export type Name = { at: number; text: string };

/** Drawn as wide as it is shown, so that its letters keep their size. */
export function useWide<T extends Element>() {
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
export function Names({ names, x, y, wide }: { names: Name[]; x: (at: number) => number; y: number; wide: number }) {
  const place = ({ at, text }: Name) => Math.min(Math.max(x(at), half(text)), wide - half(text));
  return names.map(({ at, text }, i) => (
    <g key={at}>
      <line className="tick" x1={x(at)} x2={x(at)} y1={y} y2={y + 4} />
      {(i === names.length - 1 || place(names[i + 1]) - place(names[i]) > half(text) + half(names[i + 1].text) + 4) && (
        <text className="axis" x={place(names[i])} y={y + 17} textAnchor="middle">
          {text}
        </text>
      )}
    </g>
  ));
}

const SMALL = { top: 6, floor: 54 };

/** How something went, at a glance: the line over time, filled down to its lowest, with its trend. It is only looked at. */
export function Glance({ dots, from, to, names = [], line }: { dots: Dot[]; from: number; to: number; names?: Name[]; line?: [Dot, Dot] }) {
  const [box, wide] = useWide<SVGSVGElement>();
  const values = [...dots, ...(line ?? [])].map(({ value }) => value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const { top, floor } = SMALL;
  // A dot at either end stays whole.
  const x = (at: number) => (to > from ? 4 + ((wide - 8) * (Math.min(at, to) - from)) / (to - from) : wide - 4);
  // One that never changed goes through the middle.
  const y = (value: number) => (high > low ? floor - 8 - ((floor - 8 - top) * (value - low)) / (high - low) : (top + floor) / 2);
  const points = dots.map(({ at, value }) => `${x(at)},${y(value)}`).join(" ");
  const [first, last] = [dots[0], dots.at(-1)!];
  return (
    <svg ref={box} className="graph glance" height={names.length ? SMALL.floor + NAMED : SMALL.floor + 1} aria-hidden="true">
      <polygon points={`${x(first.at)},${floor} ${points} ${x(last.at)},${floor}`} />
      <Floor wide={wide} y={floor} />
      <Names names={names} x={x} y={floor} wide={wide} />
      {line && <line className="trend" x1={x(line[0].at)} y1={y(line[0].value)} x2={x(line[1].at)} y2={y(line[1].value)} />}
      <polyline points={points} />
      <circle className="chosen" cx={x(last.at)} cy={y(last.value)} r={3} />
    </svg>
  );
}

/** One column, or some side by side, with its number above it when there are few. */
interface Column {
  tone?: string;
  n: number;
}
/** With more groups than this the numbers have no room. */
const NUMBERED = 7;
const BARS = { floor: 66, top: 16 };
/** Without numbers above them they need no room there. */
const PLAIN_BARS = { floor: 52, top: 2 };
/** In the row of what it is about. */
const SMALL_BARS = { floor: 30, top: 2 };
/** The names below the floor. */
const NAMED = 22;

/** The room between two weeks of days. */
const APART = 6;
/** One mark for each day, in its full colour when something was recorded and pale when not. A new week `begins` after a little room. */
export function DayMarks({ label, marks, begins, names = [], small }: { label: string; marks: boolean[]; begins: number[]; names?: Name[]; small?: boolean }) {
  const [box, wide] = useWide<SVGSVGElement>();
  const high = small ? 18 : 30;
  const room = (wide - APART * begins.length + 2) / marks.length;
  const left = (at: number) => room * at + APART * begins.filter((one) => one <= at).length;
  return (
    <svg ref={box} className="graph columns of-all" height={names.length ? high + NAMED : high} role="img" aria-label={label}>
      {marks.map((marked, at) => (
        <rect key={at} className={marked ? undefined : "whole"} x={left(at)} y={0} width={room - 2} height={high} rx={Math.min(4, room / 4)} />
      ))}
      <Names names={names} x={(at) => left(at) + (room - 2) / 2} y={high} wide={wide} />
    </svg>
  );
}

/** How many of something in each stretch of time, one after the other. One without a record is null, and has only a short line. With `full` that is the height of all of it, whatever the most is, and each stands on a pale column of that height.
 * A `line` over them is their trend. */
export function Columns({ label, groups, names = [], full = 0, line, small }: { label: string; groups: (Column[] | null)[]; names?: Name[]; full?: number; line?: [Dot, Dot]; small?: boolean }) {
  const [box, wide] = useWide<SVGSVGElement>();
  const numbered = !small && groups.length <= NUMBERED;
  const { floor, top } = small ? SMALL_BARS : numbered ? BARS : PLAIN_BARS;
  const most = Math.max(1, full, ...groups.flatMap((group) => group?.map(({ n }) => n) ?? []));
  const room = wide / groups.length;
  const x = (at: number) => room * (at + 0.5);
  const y = (n: number) => floor - ((floor - top) * Math.min(n, most)) / most;
  return (
    <svg ref={box} className={`graph columns${full ? " of-all" : ""}`} height={names.length ? floor + NAMED : floor + 1} role="img" aria-label={label}>
      {groups.map((group, i) => {
        const bars = group ?? [{ n: 0 }];
        const bar = Math.min(small ? 18 : 30, (room * 0.76) / bars.length);
        const left = x(i) - (bar * bars.length) / 2;
        return bars.map(({ tone, n }, k) => {
          const tall = n ? Math.max(2, ((floor - top) * n) / most) : 0;
          return (
            <g key={`${i} ${k}`} className={tone}>
              {full > 0 && group && <rect className="whole" x={left + bar * k + 0.5} y={top} width={bar - 1} height={floor - top} rx={Math.min(2, bar / 4)} />}
              {tall > 0 ? <rect x={left + bar * k + 0.5} y={floor - tall} width={bar - 1} height={tall} rx={Math.min(2, bar / 4)} /> : full > 0 && group ? null : <line className="tick" x1={left + bar * k} x2={left + bar * (k + 1)} y1={floor} y2={floor} />}
              {numbered && n > 0 && (
                <text x={left + bar * (k + 0.5)} y={floor - tall - 4} textAnchor="middle">
                  {n}
                </text>
              )}
            </g>
          );
        });
      })}
      {!small && <Floor wide={wide} y={floor} />}
      {line && <line className="trend" x1={x(line[0].at)} y1={y(line[0].value)} x2={x(line[1].at)} y2={y(line[1].value)} />}
      <Names names={names} x={x} y={floor} wide={wide} />
    </svg>
  );
}

/** How often something was so at each of these places, seven or four: a line for each thing, and a box for each place with more colour the larger its share. */
export const Often = ({ names, lines }: { names: string[]; lines: { id: string; name: string; parts: { share: number; says: string }[] }[] }) => (
  <dl className="often">
    <div aria-hidden="true">
      <dt />
      {names.map((name) => (
        <small key={name}>{name}</small>
      ))}
    </div>
    {lines.map(({ id, name, parts }) => (
      <div key={id}>
        <dt>{name}</dt>
        {parts.map(({ share, says }) => (
          <dd key={says} role="img" aria-label={says} style={{ opacity: 0.08 + 0.9 * share }} />
        ))}
      </div>
    ))}
  </dl>
);

export const HIGH = 220;
const TOP = 16;
export const BOTTOM = 22;
/** Room for the numbers at the right. */
export const NUMBERS = 26;
/** Up to as many as this, every dot can be told from the next. */
const DOTS = 40;

/** Three to five round numbers around everything there is to show. */
export function numbersAround(low: number, high: number): number[] {
  const step = [0.25, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((one) => Math.ceil(high / one) - Math.floor(low / one) <= 4) ?? 5000;
  const first = Math.floor(low / step);
  const last = Math.max(first + 1, Math.ceil(high / step));
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** The line through what is chosen. */
export const Here = ({ x, from, to }: { x: number; from: number; to: number }) => <line className="tick" x1={x} x2={x} y1={from} y2={to} />;

/** The line a graph stands on. */
export const Floor = ({ wide, y }: { wide: number; y: number }) => <line className="tick" x2={wide} y1={y} y2={y} />;

/** A line across for each number, with the number at the right. */
export const Across = ({ numbers, wide, y }: { numbers: number[]; wide: number; y: (number: number) => number }) =>
  numbers.map((number) => (
    <g key={number}>
      <line className="across" x2={wide - NUMBERS} y1={y(number)} y2={y(number)} />
      <text x={wide} y={y(number) + 4} textAnchor="end">
        {number}
      </text>
    </g>
  ));

/** What a finger slides over, or the arrow keys go through, to choose one of `count`. `onRead` gets how far from the left the finger is, and the screen says what is chosen. */
export function Slide({ box, look = "", label, count, place, says, onRead, onPlace, high, wide, children }: { box: RefObject<HTMLDivElement | null>; look?: string; label: string; count: number; place: number; says: string; onRead: (left: number) => void; onPlace: (place: number) => void; high: number; wide: number; children: ReactNode }) {
  const read = (event: PointerEvent<HTMLDivElement>) => onRead(event.clientX - event.currentTarget.getBoundingClientRect().left);
  const step = (event: KeyboardEvent) => {
    const next = place + ({ ArrowLeft: -1, ArrowRight: 1 }[event.key] ?? 0);
    if (next !== place && next >= 0 && next < count) onPlace(next);
  };
  return (
    <div ref={box} className={`graph ${look}`} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={count - 1} aria-valuenow={place} aria-valuetext={says} onPointerDown={read} onPointerMove={read} onKeyDown={step}>
      <svg width={wide} height={high} aria-hidden="true">
        {children}
      </svg>
    </div>
  );
}

/** Values over time, with both axes. A finger or the arrow keys choose one, and the screen says which. */
export function Graph({ label, dots, from, to, names, line, chosen, says, onChoose }: { label: string; dots: Dot[]; from: number; to: number; names: Name[]; line?: [Dot, Dot]; chosen: Dot; says: string; onChoose: (dot: Dot) => void }) {
  const [box, wide] = useWide<HTMLDivElement>();
  const values = [...dots, ...(line ?? [])].map(({ value }) => value);
  const numbers = numbersAround(Math.min(...values), Math.max(...values));
  const [low, high] = [numbers[0], numbers.at(-1)!];
  const end = wide - NUMBERS;
  const floor = HIGH - BOTTOM;
  const x = (at: number) => (to > from ? (end * (Math.min(at, to) - from)) / (to - from) : end);
  const y = (value: number) => floor - ((floor - TOP) * (value - low)) / (high - low);
  return (
    <Slide box={box} label={label} count={dots.length} place={dots.indexOf(chosen)} says={says} onRead={(left) => onChoose(dots.reduce((a, b) => (Math.abs(x(b.at) - left) < Math.abs(x(a.at) - left) ? b : a)))} onPlace={(place) => onChoose(dots[place])} high={HIGH} wide={wide}>
      <Across numbers={numbers} wide={wide} y={y} />
      <Floor wide={end} y={floor} />
      <Names names={names} x={x} y={floor} wide={wide} />
      {line && <line className="trend" x1={x(line[0].at)} y1={y(line[0].value)} x2={x(line[1].at)} y2={y(line[1].value)} />}
      <polyline points={dots.map(({ at, value }) => `${x(at)},${y(value)}`).join(" ")} />
      {dots.length < DOTS && dots.map(({ at, value }) => <circle key={at} cx={x(at)} cy={y(value)} r={1.5} />)}
      <Here x={x(chosen.at)} from={TOP - 8} to={floor} />
      <circle className="chosen" cx={x(chosen.at)} cy={y(chosen.value)} r={3} />
    </Slide>
  );
}
