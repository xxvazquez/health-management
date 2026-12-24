"use client";

import { useRef, type PointerEvent } from "react";
import { Count } from "../parts/Count";
import type { Who } from "./home";

interface Circle {
  date: string;
  label: string | number;
  says: string;
  by: Who | null;
  /** How many of its stickers there are. */
  amount: number;
  /** Whether it can be marked: not yet recorded, and not in the future. */
  free: boolean;
}

const at = (event: PointerEvent) => document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-circle]")?.dataset.circle;

/** The circles of one task on paper, with up to `most` stickers in each. Every
 * tap adds one, and the one after the last takes them away. A finger that
 * slides gives the others the same. Days stand under each other by weekday, after so many empty places. */
export function Circles({ label, circles, most, lead, who, onPut }: { label: string; circles: Circle[]; most: number; lead?: number; who: Who; onPut: (date: string, amount: number) => void }) {
  /** While a finger slides: how many it gives. */
  const sliding = useRef<{ amount: number; last: string } | null>(null);
  const next = ({ by, amount }: Circle) => (by !== who ? 1 : amount < most ? amount + 1 : 0);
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
        for (const circle of circles) if (circle.free && circle.date !== now.last && circle.date >= from && circle.date <= to) onPut(circle.date, now.amount);
        now.last = date;
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={stop}
    >
      {circles.map((circle, i) => (
        // A finger is followed above. The click of a keyboard has no detail.
        <button key={circle.date} aria-label={most > 1 && circle.by ? `${circle.says}, ${circle.amount} of ${most}` : circle.says} aria-pressed={circle.by !== null} data-circle={circle.date} className={circle.by ? `c-${circle.by}` : undefined} style={i === 0 && lead ? { gridColumnStart: lead + 1 } : undefined} disabled={!circle.free} onClick={(event) => event.detail === 0 && onPut(circle.date, next(circle))}>
          {circle.label}
          <Count n={most > 1 && circle.by ? circle.amount : null} />
        </button>
      ))}
    </div>
  );
}
