"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronIcon } from "@/components/ui/icons";

/** A section's colours: `fill` for marks and the legend, `ink` for its tile and text. */
export type SectionColor = { fill: string; ink: string };

const SHEET_STYLE = { background: "var(--surface-1)", borderColor: "var(--border-hairline)" };

/**
 * One sheet of a desktop overview: a header card over its list, drawn as one
 * card. Placed in a grid of sheets (`OverviewGrid`) the headers share a row,
 * so every list starts on the same line and each sheet ends where its list does.
 */
export function OverviewSheet({ label, header, children }: { label: string; header: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={label} className="row-span-2 grid min-w-0" style={{ gridTemplateRows: "subgrid", rowGap: 0 }}>
      <div className="rounded-t-[var(--radius-xl)] border px-4 pt-4 pb-2.5" style={SHEET_STYLE}>
        {header}
      </div>
      <div className="flex min-w-0 flex-col self-start overflow-hidden rounded-b-[var(--radius-xl)] border border-t-0" style={SHEET_STYLE}>
        {children}
      </div>
    </section>
  );
}

/** Sheets side by side while each keeps at least 22rem, stacked below that. */
export function OverviewGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid items-start gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(22rem, 1fr))" }}>
      {children}
    </div>
  );
}

/** A sheet header's title row: a leading mark, title and subtitle, and a total on the right. */
export function SheetTitle({ lead, title, subtitle, total, unit }: { lead?: ReactNode; title: string; subtitle?: string; total: number; unit: string }) {
  return (
    <div className="flex items-center gap-3">
      {lead}
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-ink">{title}</h3>
        {subtitle && (
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            {subtitle}
          </p>
        )}
      </div>
      <p className="text-right text-xs" style={{ color: "var(--text-muted)" }}>
        <span className="block text-base font-semibold text-ink tabular-nums">{total}</span>
        {unit}
      </p>
    </div>
  );
}

export type LegendEntry = { key: string; label: string; count: number; color: SectionColor };

/**
 * A thin bar of each section's share, over a legend whose entries filter the
 * sheet: none picked shows every section, picked ones show only those.
 */
export function SectionLegend({ label, entries, picked, onPick }: { label: string; entries: LegendEntry[]; picked: ReadonlySet<string>; onPick: (key: string) => void }) {
  if (entries.length === 0) return null;
  const picking = entries.some((e) => picked.has(e.key));
  return (
    <>
      <div className="mt-3.5 mb-2 flex h-1.5 gap-0.75" aria-hidden="true">
        {entries.map((e) => (
          <span key={e.key} className="rounded-xs" style={{ flex: e.count, background: e.color.fill, opacity: picking && !picked.has(e.key) ? 0.35 : 1 }} />
        ))}
      </div>
      <div role="group" aria-label={label} className="-mx-1.5 grid gap-x-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(9.5rem, 1fr))" }}>
        {entries.map((e) => {
          const on = picked.has(e.key);
          const dim = picking && !on;
          return (
            <button
              key={e.key}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(e.key)}
              className="flex min-h-8 min-w-0 items-center gap-2 rounded-lg px-1.5 py-1 text-left text-sm hover:bg-[color-mix(in_oklab,var(--text-primary)_5%,transparent)]"
              style={on ? { background: `color-mix(in oklab, ${e.color.fill} 28%, transparent)` } : undefined}
            >
              <span className="size-2.5 shrink-0 rounded-xs" style={{ background: e.color.fill, opacity: dim ? 0.4 : 1 }} aria-hidden="true" />
              <span className="min-w-0 flex-1 leading-tight font-medium" style={{ color: dim ? "var(--text-muted)" : "var(--text-primary)" }}>
                {e.label}
              </span>
              <span className="shrink-0 text-right tabular-nums" style={{ color: "var(--text-muted)" }}>
                {e.count}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Toggles one key in a set of picked keys; the state behind `SectionLegend`. */
export function usePicked(): [ReadonlySet<string>, (key: string) => void] {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const pick = (key: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  return [picked, pick];
}

/**
 * One section of a sheet's list: a band tinted in the section colour with its
 * icon tile, name, a short summary and count, then its rows joined by a spine.
 * Rows inside start at `pl-14`, past the spine.
 */
export function SectionBand({
  id,
  icon,
  title,
  summary,
  count,
  color,
  first,
  children,
}: {
  id?: string;
  icon: ReactNode;
  title: string;
  summary?: string;
  count: number;
  color: SectionColor;
  first: boolean;
  children: ReactNode;
}) {
  return (
    <div id={id} className="relative scroll-mt-4">
      <h4
        className={`flex min-h-14 items-center gap-3 px-4 py-2 ${first ? "" : "border-t"}`}
        style={{ background: `color-mix(in oklab, ${color.ink} 9%, var(--surface-1))`, borderColor: "var(--border-hairline)" }}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-control" style={{ background: color.ink, color: "var(--on-accent)" }} aria-hidden="true">
          {icon}
        </span>
        <span className="min-w-0 flex-1 text-base font-semibold text-ink">{title}</span>
        {summary && (
          <span className="hidden text-xs font-medium whitespace-nowrap sm:inline" style={{ color: color.ink }}>
            {summary}
          </span>
        )}
        <span className="min-w-6 text-right text-sm font-semibold text-ink tabular-nums">{count}</span>
      </h4>
      <span aria-hidden="true" className="absolute top-16 bottom-3 left-7.5 w-0.75 rounded-full" style={{ background: `color-mix(in oklab, ${color.ink} 45%, var(--surface-1))` }} />
      {children}
    </div>
  );
}

/** A full-width row at the foot of a sheet (Hidden, New …), above a hairline. */
export function SheetFootRow({ children, color = "var(--text-secondary)", expanded, onClick }: { children: ReactNode; color?: string; expanded?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      className="flex min-h-11 items-center gap-2.5 border-t px-4 text-sm"
      style={{ borderColor: "var(--border-hairline)", color }}
    >
      {children}
    </button>
  );
}

/** The configuration bar above an overview's sheets: `SetupLink`s on one track. */
export function SetupBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-0.5 rounded-menu p-0.75" style={{ background: "var(--segment-track)" }}>
      {children}
    </div>
  );
}

/** One setting in a `SetupBar`: its name, its value, a chevron; opens its sheet. */
export function SetupLink({ label, children, onClick }: { label: string; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-8.5 items-center gap-1.5 rounded-control px-2.5 text-sm whitespace-nowrap hover:bg-[var(--surface-1)]"
      style={{ color: "var(--text-muted)" }}
    >
      {label}
      <span className="flex items-center gap-1 font-medium" style={{ color: "var(--text-primary)" }}>
        {children}
      </span>
      <ChevronIcon dir="right" size={12} />
    </button>
  );
}

/** A raised ↑ in the corner once the page is scrolled well down. */
export function BackToTop({ accent }: { accent: string }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const update = () => setShown(window.scrollY > window.innerHeight);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <button
      type="button"
      aria-label="Back to top"
      aria-hidden={!shown}
      tabIndex={shown ? undefined : -1}
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className={`control-surface fixed right-6 bottom-6 z-30 flex size-10 items-center justify-center rounded-control transition-opacity ${shown ? "opacity-100" : "pointer-events-none opacity-0"}`}
      style={{ color: accent }}
    >
      <ChevronIcon dir="up" size={16} />
    </button>
  );
}
