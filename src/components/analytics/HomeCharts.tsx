"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { niceScale } from "@/components/charts/LabMarkerChart";
import { useIsDesktop } from "@/components/doctors/MedicalSplit";

/** Axis labels for a run of months: short names up to about seven, initials
 * up to about fourteen, then just the year at each January. */
export function monthTick(month: string, index: number, count: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1, 1);
  if (count <= 7) return d.toLocaleDateString(undefined, { month: "short" });
  if (count <= 14) return d.toLocaleDateString(undefined, { month: "narrow" });
  return m === 1 || index === 0 ? String(y) : "";
}

export interface MonthBar {
  /** Stacked bottom to top. */
  segments: { value: number; color: string }[];
}

const CHART_H = 132;

/** Months along the bottom, one or more bars per month (side by side), the
 * scale on the right. A month with no bars was not counted and stays empty.
 * Tapping or hovering a month selects it for the headline above. */
export function MonthBars({
  months,
  columns,
  max,
  format,
  selected,
  onSelect,
  label,
}: {
  months: string[];
  columns: Map<string, MonthBar[]>;
  /** The top of the scale; a fraction chart passes 1. */
  max: number;
  format: (value: number) => string;
  selected: string | null;
  onSelect: (month: string) => void;
  /** Spoken name for each month's column. */
  label: (month: string) => string;
}) {
  const scale = max === 1 ? { ceil: 1, ticks: [0, 0.5, 1] } : niceScale(0, Math.max(1, max));
  const top = scale.ceil || 1;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <div className="relative flex-1" style={{ height: CHART_H }}>
          {scale.ticks.map((t) => (
            <span key={t} className="absolute inset-x-0 border-t" style={{ bottom: `${(t / top) * 100}%`, borderColor: "var(--gridline)" }} aria-hidden="true" />
          ))}
          <div className="absolute inset-0 flex">
            {months.map((m) => {
              const bars = columns.get(m);
              const isSelected = m === selected;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelect(m)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && onSelect(m)}
                  aria-label={label(m)}
                  aria-pressed={isSelected}
                  className="flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 rounded-md px-[12%]"
                  style={{ background: isSelected ? "color-mix(in oklab, var(--text-primary) 5%, transparent)" : undefined }}
                >
                  {bars?.map((bar, i) => {
                    const total = bar.segments.reduce((sum, s) => sum + s.value, 0);
                    return (
                      <span key={i} className="flex max-w-6 flex-1 flex-col-reverse overflow-hidden rounded-t-[3px]" style={{ height: `${Math.min(100, (total / top) * 100)}%` }} aria-hidden="true">
                        {bar.segments.map((s, n) =>
                          s.value > 0 ? <span key={n} style={{ height: `${(s.value / (total || 1)) * 100}%`, background: s.color }} /> : null,
                        )}
                      </span>
                    );
                  })}
                </button>
              );
            })}
          </div>
        </div>
        <div className="relative w-8 shrink-0 text-xs tabular-nums" style={{ height: CHART_H, color: "var(--text-muted)" }} aria-hidden="true">
          {scale.ticks.map((t) => (
            <span key={t} className="absolute left-0 translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
              {format(t)}
            </span>
          ))}
        </div>
      </div>
      <div className="mr-10 flex text-xs" style={{ color: "var(--text-muted)" }} aria-hidden="true">
        {months.map((m, i) => (
          <span key={m} className="min-w-0 flex-1 text-center whitespace-nowrap" style={{ color: m === selected ? "var(--text-primary)" : undefined }}>
            {monthTick(m, i, months.length)}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface GridRow {
  key: string;
  label: ReactNode;
  /** Per month: how full the cell is (0–1) and what it says when read out.
   * A month missing here was not counted. */
  cells: Map<string, { level: number; text: string }>;
  /** Overrides the grid's colour for this row (a routine's own). */
  color?: string;
}

const CELL = 22;
const MIN_CELL = 12;

/** Each task down the side, each month across: a cell shaded by how much of
 * it got done, an outline only where nothing was counted. Cells shrink to
 * fit the card; only when even small cells don't fit does the grid scroll,
 * opening on the latest months with the task names pinned. */
export function TaskMonthGrid({ months, rows, color, selected }: { months: string[]; rows: GridRow[]; color: string; selected?: string | null }) {
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [months.length]);
  const track = `minmax(6.5rem, 1fr) repeat(${months.length}, minmax(${MIN_CELL}px, ${CELL}px))`;
  return (
    <div ref={scroller} className="overflow-x-auto">
      <div className={`grid items-center gap-y-1.5 ${months.length > 14 ? "gap-x-0.5" : "gap-x-1"}`} style={{ gridTemplateColumns: track, minWidth: `calc(6.5rem + ${months.length} * ${MIN_CELL + (months.length > 14 ? 2 : 4)}px)` }} role="table">
        <div role="row" className="contents">
          <span role="columnheader" className="sticky left-0 z-10 self-stretch" style={{ background: "var(--surface-1)" }} />
          {months.map((m, i) => (
            <span key={m} role="columnheader" className="text-center text-xs whitespace-nowrap" style={{ color: m === selected ? "var(--text-primary)" : "var(--text-muted)" }}>
              {monthTick(m, i, months.length)}
            </span>
          ))}
        </div>
        {rows.map((row) => (
          <div key={row.key} role="row" className="contents">
            <span role="rowheader" className="sticky left-0 z-10 flex items-center self-stretch pr-2 text-sm" style={{ color: "var(--text-primary)", background: "var(--surface-1)" }}>
              {row.label}
            </span>
            {months.map((m) => {
              const cell = row.cells.get(m);
              return (
                <span
                  key={m}
                  role="cell"
                  title={cell?.text ?? "Not counted"}
                  aria-label={cell?.text ?? "Not counted"}
                  className="aspect-square w-full rounded-[5px]"
                  style={{
                    background: cell ? `color-mix(in oklab, ${row.color ?? color} ${Math.round(12 + cell.level * 88)}%, transparent)` : undefined,
                    boxShadow: cell ? undefined : "inset 0 0 0 1px var(--gridline)",
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** "Less ▢▢▢▢ More", under a grid. */
export function GridScale({ color }: { color: string }) {
  return (
    <div className="mt-3 flex items-center justify-end gap-1 text-xs" style={{ color: "var(--text-muted)" }} aria-hidden="true">
      Less
      {[0, 0.33, 0.66, 1].map((l) => (
        <span key={l} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: `color-mix(in oklab, ${color} ${Math.round(12 + l * 88)}%, transparent)` }} />
      ))}
      More
    </div>
  );
}

export interface CountRow {
  key: string;
  label: ReactNode;
  /** Per month: the count and what it says when read out. A month missing
   * here was not counted. */
  cells: Map<string, { value: string; text: string }>;
}

/** Each task down the side, each month across, with the plain count in each
 * cell and a dash where nothing was counted. Up to a year sits in two
 * columns on desktop; longer runs scroll sideways like `TaskMonthGrid`. */
export function TaskMonthCounts({ months, rows, selected }: { months: string[]; rows: CountRow[]; selected?: string | null }) {
  const twoColumns = useIsDesktop() && months.length <= 12 && rows.length > 1;
  const half = Math.ceil(rows.length / 2);
  const parts = twoColumns ? [rows.slice(0, half), rows.slice(half)] : [rows];
  return (
    <div className={twoColumns ? "grid grid-cols-2 gap-x-10" : undefined}>
      {parts.map((part) => (
        <CountTable key={part[0].key} months={months} rows={part} selected={selected} />
      ))}
    </div>
  );
}

function CountTable({ months, rows, selected }: { months: string[]; rows: CountRow[]; selected?: string | null }) {
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [months.length]);
  return (
    <div ref={scroller} className="min-w-0 overflow-x-auto">
      <div
        role="table"
        className="grid items-center gap-y-1.5 tabular-nums"
        style={{ gridTemplateColumns: `minmax(6.5rem, 1fr) repeat(${months.length}, minmax(1.75rem, 2.5rem))`, minWidth: `${6.5 + months.length * 1.75}rem` }}
      >
        <div role="row" className="contents">
          <span role="columnheader" className="sticky left-0 z-10 self-stretch" style={{ background: "var(--surface-1)" }} />
          {months.map((m, i) => (
            <span key={m} role="columnheader" className="text-right text-xs whitespace-nowrap" style={{ color: m === selected ? "var(--text-primary)" : "var(--text-muted)" }}>
              {monthTick(m, i, months.length)}
            </span>
          ))}
        </div>
        {rows.map((row) => (
          <div key={row.key} role="row" className="contents">
            <span role="rowheader" className="sticky left-0 z-10 flex items-center self-stretch pr-2 text-sm" style={{ color: "var(--text-primary)", background: "var(--surface-1)" }}>
              <span>{row.label}</span>
            </span>
            {months.map((m) => {
              const cell = row.cells.get(m);
              return (
                <span key={m} role="cell" title={cell?.text ?? "Not counted"} aria-label={cell?.text ?? "Not counted"} className="text-right text-xs" style={{ color: cell ? "var(--text-secondary)" : "var(--text-muted)" }}>
                  {cell?.value ?? "–"}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
