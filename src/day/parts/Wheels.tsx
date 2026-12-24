"use client";

import { useEffect, useRef, useState } from "react";

const ROW = 34;
const two = (n: number) => String(n).padStart(2, "0");

/** Hours and minutes to scroll. */
export function Wheels({ clock, onChange }: { clock: string; onChange: (clock: string) => void }) {
  const [parts, setParts] = useState(clock.split(":").map(Number));
  const latest = useRef(parts);
  const set = (index: number, value: number) => {
    if (latest.current[index] === value) return;
    latest.current = latest.current.map((part, i) => (i === index ? value : part));
    setParts(latest.current);
    onChange(latest.current.map(two).join(":"));
  };
  return (
    <div className="wheels">
      <Wheel name="Hours" count={24} value={parts[0]} onChange={(value) => set(0, value)} />
      <b>:</b>
      <Wheel name="Minutes" count={60} value={parts[1]} onChange={(value) => set(1, value)} />
    </div>
  );
}

function Wheel({ name, count, value, onChange }: { name: string; count: number; value: number; onChange: (value: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const settled = useRef(0);
  const start = useRef(value);
  const last = count - 1;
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
      aria-valuemax={last}
      aria-valuenow={value}
      aria-valuetext={two(value)}
      onScroll={(event) => {
        const index = Math.min(last, Math.max(0, Math.round(event.currentTarget.scrollTop / ROW)));
        window.clearTimeout(settled.current);
        settled.current = window.setTimeout(() => onChange(index), 120);
      }}
      onKeyDown={(event) => {
        const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[event.key];
        if (!step) return;
        event.preventDefault();
        go(value + step);
      }}
    >
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={index === value ? "on" : undefined} onClick={() => go(index)}>
          {two(index)}
        </span>
      ))}
    </div>
  );
}
