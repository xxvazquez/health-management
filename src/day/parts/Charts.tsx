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
const NUMBERED = 7;
const BARS = { floor: 66, top: 16 };
/** In the row of what it is about. */
const SMALL_BARS = { floor: 30, top: 2 };
/** The names below the floor. */
const NAMED = 22;

/** How many of something in each stretch of time, one after the other. One without a record is null, and has only a short line. With `full` that is the height of all of it, whatever the most is.
 * A `line` over them is their trend. */
export function Columns({ label, groups, names = [], full = 0, line, small }: { label: string; groups: (Column[] | null)[]; names?: Name[]; full?: number; line?: [Dot, Dot]; small?: boolean }) {
  const [box, wide] = useWide<SVGSVGElement>();
  const { floor, top } = small ? SMALL_BARS : BARS;
  const most = Math.max(1, full, ...groups.flatMap((group) => group?.map(({ n }) => n) ?? []));
  const room = wide / groups.length;
  const numbered = !small && groups.length <= NUMBERED;
  const x = (at: number) => room * (at + 0.5);
  const y = (n: number) => floor - ((floor - top) * Math.min(n, most)) / most;
  return (
    <svg ref={box} className="graph columns" height={names.length ? floor + NAMED : floor + 1} role="img" aria-label={label}>
      {groups.map((group, i) => {
        const bars = group ?? [{ n: 0 }];
        const bar = Math.min(18, (room * 0.76) / bars.length);
        const left = x(i) - (bar * bars.length) / 2;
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
      {line && <line className="trend" x1={x(line[0].at)} y1={y(line[0].value)} x2={x(line[1].at)} y2={y(line[1].value)} />}
      <Names names={names} x={x} y={floor} wide={wide} />
    </svg>
  );
}

/** How often something was so at each of these places: a line for each thing, and a box for each place with more colour the larger its share. */
export const Often = ({ names, lines }: { names: string[]; lines: { id: string; name: string; note?: string; parts: { share: number; says: string }[] }[] }) => (
  <dl className="often">
    <div aria-hidden="true">
      <dt />
      {names.map((name) => (
        <small key={name}>{name}</small>
      ))}
    </div>
    {lines.map(({ id, name, note, parts }) => (
      <div key={id}>
        <dt>
          {name}
          {note && <small>{note}</small>}
        </dt>
        {parts.map(({ share, says }) => (
          <dd key={says} role="img" aria-label={says} style={{ opacity: 0.08 + 0.9 * share }} />
        ))}
      </div>
    ))}
  </dl>
);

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
export function Graph({ label, dots, from, to, names, line, chosen, says, onChoose }: { label: string; dots: Dot[]; from: number; to: number; names: Name[]; line?: [Dot, Dot]; chosen: Dot; says: string; onChoose: (dot: Dot) => void }) {
  const [box, wide] = useWide<HTMLDivElement>();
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
        <line className="tick" x2={end} y1={floor} y2={floor} />
        <Names names={names} x={x} y={floor} wide={wide} />
        {line && <line className="trend" x1={x(line[0].at)} y1={y(line[0].value)} x2={x(line[1].at)} y2={y(line[1].value)} />}
        <polyline points={dots.map(({ at, value }) => `${x(at)},${y(value)}`).join(" ")} />
        {dots.length < DOTS && dots.map(({ at, value }) => <circle key={at} cx={x(at)} cy={y(value)} r={1.5} />)}
        <line className="tick" x1={x(chosen.at)} x2={x(chosen.at)} y1={TOP - 8} y2={floor} />
        <circle className="chosen" cx={x(chosen.at)} cy={y(chosen.value)} r={3} />
      </svg>
    </div>
  );
}

/** One record, in the colours of everything it was. */
export interface Block {
  id: string;
  tones: string[];
  /** Steps back behind the others. */
  quiet?: boolean;
}
/** As high as all blocks of a column may be together, and one by itself. */
const PILE = { high: 200, block: 16, top: 16 };

/** Every single record as a block, piled up in the day, week or month it is from, with the number of those that don't step back above. One of two kinds has both colours. A tap or the arrow keys choose one, and the screen says which. */
export function Piles({ label, piles, names, chosen, says, onChoose }: { label: string; piles: Block[][]; names: Name[]; chosen?: string; says: string; onChoose: (id: string) => void }) {
  const [box, wide] = useWide<HTMLDivElement>();
  const most = Math.max(1, ...piles.map((pile) => pile.length));
  const block = Math.min(PILE.block, PILE.high / most);
  const floor = PILE.top + block * most;
  const room = wide / piles.length;
  const across = Math.min(36, room * 0.82);
  const x = (at: number) => room * (at + 0.5);
  const all = piles.flat();
  const place = all.findIndex(({ id }) => id === chosen);
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const area = event.currentTarget.getBoundingClientRect();
    const [left, up] = [event.clientX - area.left, floor - (event.clientY - area.top)];
    const near = piles.flatMap((pile, at) => pile.map((one, i) => ({ ...one, far: Math.hypot(x(at) - left, block * (i + 0.5) - up) }))).filter(({ quiet }) => !quiet);
    if (near.length) onChoose(near.reduce((a, b) => (b.far < a.far ? b : a)).id);
  };
  const step = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    const next = by > 0 ? all.slice(place + 1).find(({ quiet }) => !quiet) : (place < 0 ? all : all.slice(0, place)).findLast(({ quiet }) => !quiet);
    if (next) onChoose(next.id);
  };
  return (
    <div ref={box} className="graph" role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={all.length - 1} aria-valuenow={Math.max(0, place)} aria-valuetext={says} onPointerDown={pick} onKeyDown={step}>
      <svg width={wide} height={floor + BOTTOM} aria-hidden="true">
        {piles.map((pile, at) => (
          <g key={at}>
            {pile.map(({ id, tones, quiet }, i) => (
              <g key={id} className={quiet ? "block behind" : "block"}>
                {tones.map((tone, k) => (
                  <rect key={tone} className={tone} x={x(at) - across / 2 + (across * k) / tones.length} y={floor - block * (i + 1) + 0.5} width={across / tones.length} height={block - 1} />
                ))}
                {id === chosen && <rect className="picked" x={x(at) - across / 2 - 1} y={floor - block * (i + 1) - 0.5} width={across + 2} height={block + 1} rx={2} />}
              </g>
            ))}
            {pile.length > 0 && room >= 13 && (
              <text x={x(at)} y={floor - block * pile.length - 4} textAnchor="middle">
                {pile.filter(({ quiet }) => !quiet).length}
              </text>
            )}
          </g>
        ))}
        <line className="tick" x2={wide} y1={floor} y2={floor} />
        <Names names={names} x={x} y={floor} wide={wide} />
      </svg>
    </div>
  );
}
