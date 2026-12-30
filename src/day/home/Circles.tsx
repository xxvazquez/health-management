"use client";

import { useRef, type PointerEvent } from "react";
import { Count } from "../parts/Count";
import { nextOf, whoOf, type Who } from "./home";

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

/** The circles of one task on paper, with up to `most` stickers in each. Every
 * tap adds one, and the one after the last takes them away. A finger that
 * slides gives the others the same. Days stand under each other by weekday, after so many empty places. */
export function Circles({ label, circles, most, lead, who, looks, onPut, onAsk }: { label: string; circles: Circle[]; most: number; lead?: number; who: Who; looks: Record<Who, Who>; onPut: (date: string, amount: number) => void; onAsk: (date: string) => void }) {
  /** While a finger slides: how many it gives. */
  const sliding = useRef<{ amount: number; last: string } | null>(null);
  const next = ({ by }: Circle) => nextOf(by, who, most);
  const find = (date: string | undefined) => circles.find((circle) => circle.date === date && circle.free);
  const stop = () => void (sliding.current = null);
  return (
    <div
      className={lead === undefined ? "circles wide" : "circles"}
      role="group"
      aria-label={label}
      onPointerDown={(event) => {
        const circle = find(at(event));
        if (!circle) return;
        sliding.current = { amount: next(circle), last: circle.date };
        onPut(circle.date, next(circle));
      }}
      onPointerMove={(event) => {
        const now = sliding.current;
        const date = now && at(event);
        if (!date || date === now.last) return;
        // A quick finger jumps over some, so all from the last one on are given it.
        const [from, to] = [now.last, date].sort();
        for (const circle of circles) if (circle.free && !circle.off && circle.date !== now.last && circle.date >= from && circle.date <= to) onPut(circle.date, now.amount);
        now.last = date;
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={stop}
    >
      {circles.map((circle, i) => (
        // A finger is followed above. The click of a keyboard has no detail.
        <button key={circle.date} aria-label={`${circle.says}${most > 1 && circle.by.length ? `, ${circle.by.length} of ${most}` : ""}${circle.off ? ", not planned" : ""}`} aria-pressed={circle.by.length > 0} data-circle={circle.date} className={circle.by.length ? `c-${looks[whoOf(circle.by)!]}` : circle.off ? "off" : undefined} style={i === 0 && lead ? { gridColumnStart: lead + 1 } : undefined} disabled={!circle.free && !circle.asks} onClick={(event) => (circle.asks ? onAsk(circle.date) : event.detail === 0 && onPut(circle.date, next(circle)))}>
          {circle.label}
          <Count n={most > 1 && circle.by.length ? circle.by.length : null} />
        </button>
      ))}
    </div>
  );
}
