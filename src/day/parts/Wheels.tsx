"use client";

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { two } from "../time";
import { STILL_PX } from "./useHold";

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

/** A finger rolls a wheel by itself. This does the same for a mouse, also outside the wheel, and swallows the click that ends it. */
function useMouseDrag() {
  const dragged = useRef(false);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  return {
    onPointerDown: ({ pointerType, button, clientY: from, currentTarget: wheel }: PointerEvent) => {
      dragged.current = false;
      if (pointerType !== "mouse" || button !== 0) return;
      const top = wheel.scrollTop;
      stop.current?.abort();
      const following = new AbortController();
      stop.current = following;
      const { signal } = following;
      const end = () => following.abort();
      const move = ({ clientY }: { clientY: number }) => {
        if (!dragged.current && Math.abs(from - clientY) <= STILL_PX) return;
        dragged.current = true;
        wheel.scrollTo({ top: top + from - clientY });
      };
      window.addEventListener("pointermove", move, { signal });
      window.addEventListener("pointerup", end, { signal });
      window.addEventListener("pointercancel", end, { signal });
    },
    onClickCapture: (event: MouseEvent) => {
      if (dragged.current) event.stopPropagation();
      dragged.current = false;
    },
  };
}

interface OfWheel {
  name: string;
  words: string[];
  value: number;
  onChange: (value: number) => void;
  /** What a tap on the wheel does besides choosing. */
  onTap?: () => void;
}

/** One wheel with the words around the chosen one in sight. */
export const OneWheel = (wheel: OfWheel) => (
  <div className="wheels">
    <Wheel {...wheel} />
  </div>
);

/** A wheel as high as a row, which shows only the chosen one. */
export const RowWheel = (wheel: OfWheel) => (
  <div className="low">
    <Wheel {...wheel} />
  </div>
);

/** One wheel of words. `value` is the place of the chosen one, or -1 for one that isn't on it. The wheel follows when it changes elsewhere. */
function Wheel({ name, words, value, onChange, onTap }: OfWheel) {
  const box = useRef<HTMLDivElement>(null);
  const settled = useRef(0);
  /** Chooses what the wheel shows, also while it still turns. */
  const settle = useRef(() => {});
  const last = words.length - 1;
  // Before it is drawn, so that another list never shows at the wrong place.
  useLayoutEffect(() => {
    if (box.current && value >= 0 && Math.round(box.current.scrollTop / ROW) !== value) box.current.scrollTop = value * ROW;
  }, [value, words]);
  // A sheet opens after what is in it is drawn, and until then a wheel stays at its start.
  const place = useRef(value);
  useLayoutEffect(() => {
    place.current = value;
  }, [value]);
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(() => {
      if (box.current && place.current >= 0) box.current.scrollTop = place.current * ROW;
    });
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  useEffect(() => {
    settle.current = () => {
      window.clearTimeout(settled.current);
      if (!box.current) return;
      const index = Math.min(last, Math.max(0, Math.round(box.current.scrollTop / ROW)));
      if (index === value) return;
      box.current.scrollTop = index * ROW;
      onChange(index);
    };
  });
  // A tap elsewhere, such as on Done, keeps what is seen and never what was there before.
  useEffect(() => {
    const tapped = ({ target }: Event) => !box.current?.contains(target as Node) && settle.current();
    window.addEventListener("pointerdown", tapped, true);
    return () => {
      window.clearTimeout(settled.current);
      window.removeEventListener("pointerdown", tapped, true);
    };
  }, []);
  const drag = useMouseDrag();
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
      onClick={onTap}
      {...drag}
      onScroll={() => {
        window.clearTimeout(settled.current);
        settled.current = window.setTimeout(() => settle.current(), 120);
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
