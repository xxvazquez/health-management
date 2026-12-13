"use client";

import { useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";

const LONG_PRESS_MS = 500;

function isClipped(el: HTMLElement | null): boolean {
  return !!el && el.scrollWidth > el.clientWidth + 1;
}

/** A single line of text that may be clipped by `truncate`, with a way to
 * read the full value only when it is: the native tooltip on desktop hover,
 * and — since touch has no hover — a small popover on a long-press, portalled
 * so a rounded card can't clip it. `className`/`style` style the line itself;
 * the wrapper is a shrinking flex child so it truncates inside a flex row. */
export function TruncatedTooltip({ text, className, style }: { text: string; className?: string; style?: CSSProperties }) {
  const lineRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [popover, setPopover] = useState<{ top: number; left: number; maxWidth: number } | null>(null);

  function start(e: React.PointerEvent) {
    if (e.pointerType === "mouse") return;
    timerRef.current = setTimeout(() => {
      const el = lineRef.current;
      if (!el || !isClipped(el)) return;
      const r = el.getBoundingClientRect();
      setPopover({ top: r.bottom + 4, left: r.left, maxWidth: Math.min(320, window.innerWidth - r.left - 8) });
    }, LONG_PRESS_MS);
  }
  function end() {
    if (timerRef.current) clearTimeout(timerRef.current);
    setPopover(null);
  }

  return (
    <span
      className="block min-w-0 flex-1"
      onPointerDown={start}
      onPointerUp={end}
      onPointerLeave={end}
      onPointerCancel={end}
    >
      <span
        ref={lineRef}
        className={clsx("block truncate", className)}
        style={style}
        onMouseEnter={(e) => {
          const el = e.currentTarget;
          if (isClipped(el)) el.title = text;
          else el.removeAttribute("title");
        }}
      >
        {text}
      </span>
      {popover &&
        createPortal(
          <span
            role="tooltip"
            className="pointer-events-none fixed z-50 rounded-md px-3 py-2 text-sm font-medium shadow-lg"
            style={{ top: popover.top, left: popover.left, maxWidth: popover.maxWidth, background: "var(--text-primary)", color: "var(--surface-1)" }}
          >
            <span className="line-clamp-4">{text}</span>
          </span>,
          document.body,
        )}
    </span>
  );
}
