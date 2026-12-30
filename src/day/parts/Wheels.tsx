"use client";

import { useEffect, useRef, useState } from "react";
import { two } from "../time";

const ROW = 34;
const upTo = (count: number) => Array.from({ length: count }, (_, index) => two(index));
const HOURS = upTo(24);
const MINUTES = upTo(60);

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
      <Wheel name="Hours" words={HOURS} value={parts[0]} onChange={(value) => set(0, value)} />
      <b>:</b>
      <Wheel name="Minutes" words={MINUTES} value={parts[1]} onChange={(value) => set(1, value)} />
    </div>
  );
}

interface OfWheel {
  name: string;
  words: string[];
  value: number;
  onChange: (value: number) => void;
}

/** A wheel on its own. */
export const OneWheel = (wheel: OfWheel) => (
  <div className="wheels">
    <Wheel {...wheel} />
  </div>
);

/** One wheel of words. `value` is the place of the chosen one, or -1 for one that isn't on it. The wheel follows when it changes elsewhere. */
function Wheel({ name, words, value, onChange }: OfWheel) {
  const box = useRef<HTMLDivElement>(null);
  const settled = useRef(0);
  const last = words.length - 1;
  useEffect(() => {
    if (box.current && value >= 0 && Math.round(box.current.scrollTop / ROW) !== value) box.current.scrollTop = value * ROW;
  }, [value]);
  useEffect(() => () => window.clearTimeout(settled.current), []);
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
      aria-valuetext={words[value]}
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
      {words.map((word, index) => (
        <span key={word} className={index === value ? "on" : undefined} onClick={() => go(index)}>
          {word}
        </span>
      ))}
    </div>
  );
}
