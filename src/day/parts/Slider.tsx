"use client";

import { useRef, useState, type PointerEvent } from "react";
import { shadeClass, shadeOf } from "./shade";
import { STILL_PX } from "./useHold";

/** A bar with a part for each number, at the right of a row, filled up to the chosen one and darker the higher that is. A tap or a drag chooses one, and a tap on the chosen one takes it away.
 * While nothing is chosen nothing is filled, so an unanswered one never looks like an answer. */
export function Slider({ label, stops, value, onPick }: { label: string; stops: readonly number[]; value: number | null; onPick: (value: number | null) => void }) {
  const from = useRef<number | null>(null);
  /** After a drag the same finger doesn't tap as well. */
  const dragged = useRef(false);
  const [held, setHeld] = useState<number | null>(null);
  const shown = held ?? value;
  const near = ({ clientX, currentTarget }: PointerEvent) => {
    const { left, width } = currentTarget.getBoundingClientRect();
    return stops[Math.min(stops.length - 1, Math.max(0, Math.floor(((clientX - left) / width) * stops.length)))];
  };
  const drop = () => {
    from.current = null;
    setHeld(null);
  };
  return (
    <div
      className={["slider", shown !== null && shadeClass(shadeOf(shown, stops[0], stops[stops.length - 1]))].filter(Boolean).join(" ")}
      role="group"
      aria-label={label}
      onPointerDown={(event) => {
        dragged.current = false;
        from.current = event.button === 0 ? event.clientX : null;
      }}
      onPointerMove={(event) => {
        if (from.current === null || (!dragged.current && Math.abs(event.clientX - from.current) < STILL_PX)) return;
        if (!dragged.current) event.currentTarget.setPointerCapture(event.pointerId);
        dragged.current = true;
        setHeld(near(event));
      }}
      onPointerUp={(event) => {
        const to = dragged.current && from.current !== null ? near(event) : null;
        drop();
        if (to !== null && to !== value) onPick(to);
      }}
      onPointerCancel={drop}
    >
      {stops.map((stop) => (
        <button key={stop} aria-label={`${label} ${stop}`} aria-pressed={value === stop} onClick={() => !dragged.current && onPick(value === stop ? null : stop)}>
          <i className={shown !== null && stop <= shown ? "full" : undefined}>{shown === stop && stop}</i>
        </button>
      ))}
    </div>
  );
}
