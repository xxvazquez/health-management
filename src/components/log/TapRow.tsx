"use client";

import type { ReactNode } from "react";
import { keepFieldFocus } from "@/components/ui/SearchField";
import { CheckIcon } from "@/components/ui/icons";

/** The one tappable list row, Reminders-style: a leading circle that fills
 * in the accent with a tick once logged (or shows a symptom's 1–3 level),
 * then the name. The circle sits in a 28px slot so names line up with the
 * category name in a grouped list. A busy row ignores taps without dimming,
 * so a tick lands without the row flashing. */
export function TapRow({
  name,
  accent,
  mark,
  onTap,
  label,
  busy = false,
}: {
  name: ReactNode;
  accent: string;
  mark: ReactNode;
  onTap: () => void;
  label?: string;
  busy?: boolean;
}) {
  const on = mark != null && mark !== false;
  return (
    <button
      type="button"
      onMouseDown={keepFieldFocus}
      onClick={onTap}
      disabled={busy}
      aria-pressed={on}
      aria-label={label}
      className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm leading-snug transition-colors hover:bg-black/[0.04] active:bg-black/5 lg:gap-2.5 lg:px-2.5 lg:pointer-fine:min-h-8 lg:pointer-fine:py-1.5"
      style={{ color: "var(--text-primary)" }}
    >
      <span className="flex w-7 shrink-0 justify-center lg:w-auto" aria-hidden="true">
        <span
          className="flex h-[18px] w-[18px] items-center justify-center rounded-full border-[1.5px] text-[11px] font-semibold tabular-nums transition-colors"
          style={on ? { background: accent, borderColor: accent, color: "var(--on-accent)" } : { borderColor: "color-mix(in oklab, var(--text-muted) 55%, transparent)" }}
        >
          {on && (mark === "✓" ? <CheckIcon size={11} /> : mark)}
        </span>
      </span>
      <span className="min-w-0">{name}</span>
    </button>
  );
}
