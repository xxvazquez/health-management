"use client";

import { useRef, type PointerEvent } from "react";
import { DayCell, Weekdays } from "../parts/DayCell";
import { Split } from "../parts/Split";
import { eachOf, isOthers, nextOf, sidesOf, type Who } from "./home";

interface Circle {
  date: string;
  label: string | number;
  says: string;
  /** Who did it, with one for each of its stickers. */
  by: Who[];
  /** Whether a tap can change it. */
  free: boolean;
  /** Recorded before: a tap asks whether to take it away. */
  asks: boolean;
  /** Crossed out: it isn't planned then, and a sliding finger leaves it out. */
  off: boolean;
}

const at = (event: PointerEvent) => document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-circle]")?.dataset.circle;

/** The places of a week that belong to another month. */
const empty = (count: number) => Array.from({ length: count }, (_, i) => <i key={i} />);

/** The circles of one task on paper, with up to `most` stickers in each. Every
 * tap adds one, and the one after the last takes them away. A finger that
 * slides gives the others the same. Days stand below their weekday, after `lead` empty places. One that is `alone` stands at the right of its row, with its name beside it. */
export function Circles({ label, circles, most, lead, alone = false, who, looks, onPut, onAsk }: { label: string; circles: Circle[]; most: number; lead?: number; alone?: boolean; who: Who; looks: Record<Who, Who>; onPut: (date: string, amount: number) => void; onAsk: (date: string) => void }) {
  /** While a finger slides: how many it gives, and whether it began on one of someone else, which it then takes over. The first one waits until the finger lifts or slides on, so that scrolling the page marks nothing. */
  const sliding = useRef<{ amount: number; last: string; swaps: boolean; waits: boolean } | null>(null);
  const others = ({ by }: Circle) => isOthers(by, who, most);
  const next = (circle: Circle) => (others(circle) ? 1 : nextOf(circle.by, who, most));
  const find = (date: string | undefined) => circles.find((circle) => circle.date === date && circle.free);
  const stop = () => void (sliding.current = null);
  const begin = () => {
    const now = sliding.current;
    if (!now?.waits) return;
    now.waits = false;
    onPut(now.last, now.amount);
  };
  return (
    <div
      className={alone ? "circles single" : lead === undefined ? "circles wide" : "circles"}
      role="group"
      aria-label={label}
      onPointerDown={(event) => {
        const circle = find(at(event));
        if (!circle) return;
        sliding.current = { amount: next(circle), last: circle.date, swaps: others(circle), waits: true };
      }}
      onPointerMove={(event) => {
        const now = sliding.current;
        const date = now && at(event);
        if (!date || date === now.last) return;
        begin();
        // A quick finger jumps over some, so all from the last one on are given it.
        const [from, to] = [now.last, date].sort();
        for (const circle of circles) if (circle.free && !circle.off && (now.swaps || !others(circle)) && circle.date !== now.last && circle.date >= from && circle.date <= to) onPut(circle.date, now.amount);
        now.last = date;
      }}
      onPointerUp={() => {
        begin();
        stop();
      }}
      onPointerCancel={stop}
      onPointerLeave={stop}
    >
      {lead !== undefined && <Weekdays />}
      {empty(lead ?? 0)}
      {circles.map((circle) => (
        // A finger is followed above. The click of a keyboard has no detail.
        <button key={circle.date} aria-label={`${circle.says}${most > 1 && circle.by.length ? `, ${circle.by.length} of ${most}` : ""}${circle.off ? ", not planned" : ""}`} aria-pressed={circle.by.length > 0} data-circle={circle.date} className={circle.off ? "off" : undefined} disabled={!circle.free && !circle.asks} onClick={(event) => (circle.asks ? onAsk(circle.date) : event.detail === 0 && onPut(circle.date, next(circle)))}>
          <DayCell day={circle.label}>{circle.by.length > 0 && <Split did={sidesOf(eachOf(circle.by), looks)} />}</DayCell>
        </button>
      ))}
      {lead !== undefined && empty(6 - ((lead + circles.length - 1) % 7))}
    </div>
  );
}
