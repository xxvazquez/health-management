"use client";

import { CONTROL_CLS, CONTROL_STYLE } from "@/components/ui/Chip";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { DateRange } from "@/lib/aggregations/common";
import { addDaysToDate } from "@/lib/aggregations/common";
import { useDialogA11y } from "./useDialogA11y";
import { DatePicker, MonthPicker } from "@/components/ui/DatePicker";
import { addMonths } from "@/lib/aggregations/home";

export interface DateRangePreset {
  label: string;
  /** How far back the window reaches from the latest date: days, or months
   * with `unit="month"` (1 = just the latest month). */
  days: number | "all";
}

/** Days hold `YYYY-MM-DD`; months hold `YYYY-MM` for data counted by month. */
type Unit = "day" | "month";

interface Props {
  span: DateRange;
  value: DateRange;
  onChange: (range: DateRange) => void;
  /** Defaults to the rolling-window presets — pass a different list to
   * change the wording/granularity for one page without touching the
   * others that share this control. */
  presets?: DateRangePreset[];
  /** Matches whichever page this renders on (its TYPE_ACCENT, or a
   * page-level accent), so the control never clashes with the page's own
   * accent. Defaults to the app's neutral UI accent for call sites that
   * haven't opted in. */
  accent?: string;
  /** An option above the presets that isn't a date window (Results'
   * "Latest"). While it's active the trigger shows its label and no preset
   * is ticked; picking a preset or custom range is the host's cue to clear it. */
  lead?: { label: string; active: boolean; onSelect: () => void };
  unit?: Unit;
}

export const DEFAULT_PRESETS: DateRangePreset[] = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
  { label: "6 months", days: 182 },
  { label: "1 year", days: 365 },
  { label: "All time", days: "all" },
];

const stepBack = (end: string, n: number, unit: Unit) => (unit === "month" ? addMonths(end, -n) : addDaysToDate(end, -n));

function presetRange(preset: DateRangePreset, span: DateRange, unit: Unit): DateRange {
  if (preset.days === "all") return { start: span.start, end: span.end };
  const start = stepBack(span.end, preset.days - 1, unit);
  return { start: start < span.start ? span.start : start, end: span.end };
}

function fmtShort(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** "Oct", "October 2025" for a lone month, a year only where it's needed. */
function fmtMonths(value: DateRange): string {
  const thisYear = String(new Date().getFullYear());
  const fmt = (ym: string, month: "short" | "long", withYear: boolean) => new Date(`${ym}-01T00:00:00`).toLocaleDateString(undefined, withYear ? { month, year: "numeric" } : { month });
  if (value.start === value.end) return fmt(value.start, "long", !value.start.startsWith(thisYear));
  const sameYear = value.start.slice(0, 4) === value.end.slice(0, 4);
  return `${fmt(value.start, "short", !sameYear)} – ${fmt(value.end, "short", !sameYear || !value.end.startsWith(thisYear))}`;
}

/** The presets that cover a different stretch than "All time": a window
 * reaching back past the first entry would only repeat it. A single month
 * always stays, so a page counted by month can still say "This month". */
function fittingPresets(presets: DateRangePreset[], span: DateRange, unit: Unit): DateRangePreset[] {
  return presets.filter((p) => p.days === "all" || stepBack(span.end, p.days - 1, unit) > span.start || (unit === "month" && p.days === 1));
}

/** The label shown on the trigger button — a matching preset's name, or a
 * plain formatted span. Exported so a page can echo the active range in
 * prose ("Showing …") using the exact same wording as the control. */
export function describeDateRange(presets: DateRangePreset[], span: DateRange, value: DateRange, unit: Unit = "day"): string {
  const active = fittingPresets(presets, span, unit).find((p) => {
    const r = presetRange(p, span, unit);
    return r.start === value.start && r.end === value.end;
  });
  if (active) return active.label;
  return unit === "month" ? fmtMonths(value) : `${fmtShort(value.start)} – ${fmtShort(value.end)}`;
}

/** The window a section covers, for its caption: "Last 30 days", "All time"
 * or "3 Sept – 1 Oct", in the control's own wording. */
export function rangeCaption(span: DateRange, value: DateRange): string {
  const label = describeDateRange(DEFAULT_PRESETS, span, value);
  return DEFAULT_PRESETS.some((p) => p.days !== "all" && p.label === label) ? `Last ${label}` : label;
}

/**
 * One compact control: a button showing the current range that opens a
 * popover of presets plus a custom start/end. Replaces the old row of six
 * pills and two always-visible date inputs, which wrapped to two or three
 * lines on every dashboard.
 *
 * The active preset is derived by matching `value` against each preset's
 * computed range (first match wins) rather than tracked as state, so the
 * selection reads correctly even after `useDateRangeFilter` rehydrates a
 * range picked on another dashboard.
 */
export function DateRangeFilter({ span, value, onChange, presets = DEFAULT_PRESETS, accent = "var(--ui-accent)", lead, unit = "day" }: Props) {
  const [open, setOpen] = useState(false);
  // Which edge of the trigger the popover hangs from: the left edge when the
  // trigger sits in the left half of the screen (so it opens into the page,
  // not over the sidebar), the right edge when it sits in a title row's right.
  const [alignLeft, setAlignLeft] = useState(false);
  const POPOVER_WIDTH = 240;
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useDialogA11y(open, () => setOpen(false));

  useLayoutEffect(() => {
    if (!open || !rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    setAlignLeft(rect.right < POPOVER_WIDTH + 8 || (rect.left + rect.right) / 2 < window.innerWidth / 2);
  }, [open]);

  // Escape and Tab-trapping are handled by useDialogA11y (via panelRef) —
  // this only needs the outside-click-to-close behavior it doesn't cover.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const root = rootRef.current;
      if (!root) return;
      // Keep the popover open while a native date picker is being used —
      // focus stays inside our inputs even though the picker overlay is
      // technically outside the root.
      if (root.contains(e.target as Node) || root.contains(document.activeElement)) return;
      // A date-picker sheet opened from the custom range is portalled outside the root.
      if ((e.target as Element).closest?.('[role="dialog"][aria-modal="true"]')) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const shown = fittingPresets(presets, span, unit);
  const activePreset = lead?.active
    ? undefined
    : shown.find((p) => {
        const r = presetRange(p, span, unit);
        return r.start === value.start && r.end === value.end;
      });
  const triggerLabel = lead?.active ? lead.label : describeDateRange(presets, span, value, unit);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={CONTROL_CLS}
        style={open ? { background: `color-mix(in oklab, ${accent} 16%, var(--surface-1))`, color: accent } : CONTROL_STYLE}
      >
        <svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3.5" y="4.5" width="13" height="12" rx="1.5" />
          <path d="M3.5 8h13M7 3v3M13 3v3" />
        </svg>
        <span className="tabular-nums" style={{ color: "var(--text-primary)" }}>{triggerLabel}</span>
        <svg
          width="11"
          height="11"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 150ms" }}
        >
          <path d="M5 7.5 10 12.5 15 7.5" />
        </svg>
      </button>

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Date range"
          className={`menu-surface absolute z-30 mt-1.5 w-60 p-1.5 ${alignLeft ? "left-0" : "right-0"}`}
        >
          <div className="flex flex-col">
            {[...(lead ? [{ label: lead.label, days: "all" as const }] : []), ...shown].map((preset, i) => {
              const isLead = !!lead && i === 0;
              const isActive = isLead ? lead.active : preset.label === activePreset?.label;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    if (isLead) lead.onSelect();
                    else onChange(presetRange(preset, span, unit));
                    setOpen(false);
                  }}
                  className="flex min-h-10 items-center justify-between rounded-lg px-2.5 text-left text-sm transition-colors hover:bg-black/[0.04]"
                  style={{
                    color: isActive ? accent : "var(--text-primary)",
                    fontWeight: isActive ? 500 : 400,
                  }}
                >
                  {preset.label}
                  {isActive && (
                    <svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 10.5 8 14.5 16 5.5" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-1.5 border-t pt-2" style={{ borderColor: "var(--gridline)" }}>
            <p className="mb-1.5 px-2 text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              Custom range
            </p>
            {unit === "month" ? (
              <div className="flex flex-col">
                <div className="flex min-h-11 items-center justify-between gap-3 px-2 text-sm" style={{ color: "var(--text-primary)" }}>
                  From
                  <MonthPicker
                    value={value.start}
                    onChange={(v) => v && onChange({ start: v < span.start ? span.start : v, end: v > value.end ? v : value.end })}
                    max={span.end}
                    title="From"
                    ariaLabel="First month"
                  />
                </div>
                <div className="flex min-h-11 items-center justify-between gap-3 px-2 text-sm" style={{ color: "var(--text-primary)" }}>
                  To
                  <MonthPicker
                    value={value.end}
                    onChange={(v) => v && onChange({ start: v < value.start ? v : value.start, end: v })}
                    max={span.end}
                    title="To"
                    ariaLabel="Last month"
                  />
                </div>
              </div>
            ) : (
            <div className="flex flex-col">
              <div className="flex min-h-11 items-center justify-between gap-3 px-2 text-sm" style={{ color: "var(--text-primary)" }}>
                From
                <DatePicker value={value.start} onChange={(v) => v && onChange({ ...value, start: v })} min={span.start} max={value.end} title="From" ariaLabel="Start date" />
              </div>
              <div className="flex min-h-11 items-center justify-between gap-3 px-2 text-sm" style={{ color: "var(--text-primary)" }}>
                To
                <DatePicker value={value.end} onChange={(v) => v && onChange({ ...value, end: v })} min={value.start} max={span.end} title="To" ariaLabel="End date" />
              </div>
            </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
