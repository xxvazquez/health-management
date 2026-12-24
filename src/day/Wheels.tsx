"use client";

import { useEffect, useRef, useState } from "react";

const ROW = 34;
const two = (n: number) => String(n).padStart(2, "0");

/** Hours and minutes to scroll. Without a time yet both start at a dash, and
 * nothing is reported until each has been set. */
export function Wheels({ clock, onChange }: { clock: string; onChange: (clock: string) => void }) {
  const [parts, setParts] = useState<(number | null)[]>(clock ? clock.split(":").map(Number) : [null, null]);
  const latest = useRef(parts);
  const [open] = useState(!clock);
  const set = (index: number, value: number | null) => {
    if (latest.current[index] === value) return;
    latest.current = latest.current.map((part, i) => (i === index ? value : part));
    setParts(latest.current);
    const [h, m] = latest.current;
    if (h !== null && m !== null) onChange(`${two(h)}:${two(m)}`);
  };
  return (
    <div className="wheels">
      <Wheel name="Hours" count={24} dash={open} value={parts[0]} onChange={(value) => set(0, value)} />
      <b>:</b>
      <Wheel name="Minutes" count={60} dash={open} value={parts[1]} onChange={(value) => set(1, value)} />
    </div>
  );
}

function Wheel({ name, count, dash, value, onChange }: { name: string; count: number; dash: boolean; value: number | null; onChange: (value: number | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const settled = useRef(0);
  const values = [...(dash ? [null] : []), ...Array.from({ length: count }, (_, i) => i)];
  const start = useRef(values.indexOf(value));
  const last = values.length - 1;
  useEffect(() => {
    if (box.current) box.current.scrollTop = start.current * ROW;
    return () => window.clearTimeout(settled.current);
  }, []);
  const go = (index: number) => box.current?.scrollTo({ top: Math.min(last, Math.max(0, index)) * ROW });
  return (
    <div
      ref={box}
      className="wheel"
      role="spinbutton"
      tabIndex={0}
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuenow={value ?? undefined}
      aria-valuetext={value === null ? "Not set" : two(value)}
      onScroll={(event) => {
        const index = Math.min(last, Math.max(0, Math.round(event.currentTarget.scrollTop / ROW)));
        window.clearTimeout(settled.current);
        settled.current = window.setTimeout(() => onChange(values[index]), 120);
      }}
      onKeyDown={(event) => {
        const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[event.key];
        if (!step) return;
        event.preventDefault();
        go(values.indexOf(value) + step);
      }}
    >
      {values.map((item, index) => (
        <span key={index} className={item === value ? "on" : undefined} onClick={() => go(index)}>
          {item === null ? "–" : two(item)}
        </span>
      ))}
    </div>
  );
}
