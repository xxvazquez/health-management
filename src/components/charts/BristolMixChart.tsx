"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { RawStoolLog } from "@/lib/types";
import { bandSplit, typeShares, type BandSplit } from "@/lib/aggregations/digestion";
import { DAY, toMs } from "./timeAxis";
import { bucketing, iso, monthLabels, windowLabels, type DailyBucket } from "./DailyBarChart";

export interface BristolBucket {
  start: string;
  startMs: number;
  endMs: number;
  kind: DailyBucket["kind"];
  /** Bowel movements with a Bristol type in the bucket. */
  movements: number;
  /** Share of those movements per type, index 0 = type 1. */
  shares: number[];
  /** False when the range cuts the day, week or month short. */
  complete: boolean;
  /** Too few movements for its shares to mean much (`MIN_MOVEMENTS`). */
  thin: boolean;
}

/** Fewest movements a bar can rest on before it's faded or left out. */
export const MIN_MOVEMENTS: Record<DailyBucket["kind"], number> = { day: 1, week: 3, month: 8 };

/** Bowel movements grouped into the same day / week / month bars as the
 * other daily charts. A bucket with no movement is left out, never empty. */
export function bristolBuckets(stoolLogs: RawStoolLog[], start: string, end: string, size?: DailyBucket["kind"]): BristolBucket[] {
  const { minMs, maxMs, kind, bucketStart, nextStart } = bucketing(start, end, size);
  const groups = new Map<number, RawStoolLog[]>();
  for (const s of stoolLogs) {
    const t = toMs(s.date);
    if (t < minMs || t >= maxMs) continue;
    const key = bucketStart(t);
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const buckets: BristolBucket[] = [];
  for (let b = bucketStart(minMs); b < maxMs; b = nextStart(b)) {
    const { movements, shares } = typeShares(groups.get(b) ?? []);
    if (movements === 0) continue;
    const startMs = Math.max(b, minMs);
    const endMs = Math.min(nextStart(b), maxMs);
    buckets.push({ start: iso(startMs), startMs, endMs, kind, movements, shares, complete: b >= minMs && nextStart(b) <= maxMs, thin: movements < MIN_MOVEMENTS[kind] });
  }
  return buckets;
}

/** Weeks up to about six months, months beyond — never single days, which
 * would only swing between 0 and 100%. */
export function bandTrendSize(start: string, end: string): DailyBucket["kind"] {
  return (toMs(end) - toMs(start)) / DAY < 200 ? "week" : "month";
}

/** The most common of the shown types and its share, or null with none shown. */
export function commonestType(shares: number[], hidden: ReadonlySet<number>): { type: number; pct: number } | null {
  let best: { type: number; pct: number } | null = null;
  shares.forEach((pct, i) => {
    if (hidden.has(i + 1) || pct <= 0) return;
    if (!best || pct > best.pct) best = { type: i + 1, pct };
  });
  return best;
}

/** A smooth curve through `pts` that never overshoots a value (monotone
 * cubic), as SVG commands after the first point. */
export function curveThrough(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  if (n < 2) return "";
  const d = pts.slice(1).map((p, i) => (p.y - pts[i].y) / (p.x - pts[i].x || 1));
  const m = pts.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  });
  let out = "";
  for (let i = 0; i < n - 1; i++) {
    const h = (pts[i + 1].x - pts[i].x) / 3;
    out += `C${pts[i].x + h},${pts[i].y + m[i] * h} ${pts[i + 1].x - h},${pts[i + 1].y - m[i + 1] * h} ${pts[i + 1].x},${pts[i + 1].y}`;
  }
  return out;
}

const curve = (pts: { x: number; y: number }[]) => `M${pts[0].x},${pts[0].y}${curveThrough(pts)}`;

/** Type 1 → 7 (`--bristol-*` in globals.css). */
export const BRISTOL_TYPE_COLORS = [1, 2, 3, 4, 5, 6, 7].map((t) => `var(--bristol-${t})`);

/** Normal 3–4 is the hero, on the baseline; loose 5–7 and hard 1–2 stack above it. */
export const BRISTOL_BANDS = [
  { key: "normal", label: "Normal", range: "3–4", color: "var(--bristol-4)" },
  { key: "loose", label: "Loose", range: "5–7", color: "var(--bristol-5)" },
  { key: "hard", label: "Hard", range: "1–2", color: "var(--bristol-2)" },
] as const;

export type BristolBandKey = keyof BandSplit;

/** The band a headline leads with: normal, else hard, else loose — the first one shown. */
export function heroBand(hidden: ReadonlySet<BristolBandKey>): (typeof BRISTOL_BANDS)[number] {
  const order: BristolBandKey[] = ["normal", "hard", "loose"];
  const key = order.find((k) => !hidden.has(k)) ?? "normal";
  return BRISTOL_BANDS.find((b) => b.key === key)!;
}

const Y_TICKS = [0, 50, 100];
const Y_WIDTH = 40;

/** Runs of back-to-back items, so a gap stays a gap. */
function runs<T extends { startMs: number; endMs: number }>(items: T[]): T[][] {
  const out: T[][] = [];
  for (const it of items) {
    const last = out[out.length - 1];
    if (last && last[last.length - 1].endMs === it.startMs) last.push(it);
    else out.push([it]);
  }
  return out;
}

interface PlotItem {
  key: string;
  startMs: number;
  endMs: number;
}

/** The shared frame of the Bristol charts: a 0–100% plot with the scale on
 * the right and labels underneath. Dragging, hovering or the arrow keys pick
 * the nearest item and report it; a hidden table carries the numbers for
 * screen readers. */
function ScrubPlot({
  minMs,
  maxMs,
  items,
  labels,
  label,
  table,
  picked,
  onPick,
  height,
  children,
}: {
  minMs: number;
  maxMs: number;
  items: PlotItem[];
  labels: { t: number; text: string }[];
  label: string;
  table: ReactNode;
  picked: string | null;
  onPick: (key: string | null) => void;
  height: number;
  children: (pct: (ms: number) => number) => ReactNode;
}) {
  const plotRef = useRef<HTMLDivElement>(null);
  const span = maxMs - minMs;
  const pct = (ms: number) => ((ms - minMs) / span) * 100;
  const mid = (it: PlotItem) => (it.startMs + it.endMs) / 2;
  const pickedItem = items.find((it) => it.key === picked) ?? null;

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || items.length === 0) return;
    const t = minMs + ((e.clientX - rect.left) / rect.width) * span;
    const best = items.reduce((a, b) => (Math.abs(mid(b) - t) < Math.abs(mid(a) - t) ? b : a));
    onPick(best.key);
  };
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = items.findIndex((it) => it.key === picked);
    const next = i < 0 ? (e.key === "ArrowLeft" ? items.length - 1 : 0) : Math.min(items.length - 1, Math.max(0, i + (e.key === "ArrowLeft" ? -1 : 1)));
    onPick(items[next]?.key ?? null);
  };

  return (
    <div>
      <div className="flex" style={{ height }}>
        <div
          ref={plotRef}
          className="relative min-w-0 flex-1 rounded-[2px] border-b"
          style={{ borderColor: "var(--baseline)", touchAction: "pan-y" }}
          tabIndex={0}
          role="group"
          aria-label={`${label}. Use the arrow keys to read each period.`}
          onPointerDown={pick}
          onPointerMove={pick}
          onPointerUp={(e) => e.pointerType !== "mouse" && onPick(null)}
          onPointerCancel={() => onPick(null)}
          onPointerLeave={() => onPick(null)}
          onKeyDown={step}
          onBlur={() => onPick(null)}
        >
          {Y_TICKS.slice(1).map((t) => (
            <span key={t} className="absolute inset-x-0 border-t" style={{ bottom: `${t}%`, borderColor: "var(--gridline)" }} aria-hidden="true" />
          ))}
          {children(pct)}
          {pickedItem && (
            <span
              className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2"
              style={{ left: `${pct(mid(pickedItem))}%`, background: "var(--text-secondary)" }}
              aria-hidden="true"
            />
          )}
        </div>
        <div className="relative shrink-0 text-xs tabular-nums" style={{ width: Y_WIDTH, color: "var(--text-muted)" }} aria-hidden="true">
          {Y_TICKS.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2" style={{ bottom: `${t}%` }}>
              {t}%
            </span>
          ))}
        </div>
      </div>
      <div className="relative h-5 text-xs" style={{ marginRight: Y_WIDTH, color: "var(--text-muted)" }} aria-hidden="true">
        {labels.map(({ t, text }) => (
          <span key={t} className="absolute top-1 -translate-x-1/2 whitespace-nowrap" style={{ left: `${pct(t)}%` }}>
            {text}
          </span>
        ))}
      </div>
      <table className="sr-only">{table}</table>
    </div>
  );
}

function usePicked<T extends { start: string }>(buckets: T[], onScrub: (b: T | null) => void) {
  const [picked, setPicked] = useState<string | null>(null);
  return {
    picked,
    onPick: (key: string | null) => {
      setPicked(key);
      onScrub(buckets.find((b) => b.start === key) ?? null);
    },
  };
}

/** The normal / loose / hard share per week or month as one smooth stacked
 * area, normal on the baseline so its height reads straight off the scale.
 * Periods with too few movements are left out as gaps. */
export function BristolBandChart({
  buckets,
  start,
  end,
  hidden,
  periodLabel,
  onScrub,
  height = 160,
}: {
  buckets: BristolBucket[];
  start: string;
  end: string;
  hidden: ReadonlySet<BristolBandKey>;
  periodLabel: (b: BristolBucket) => string;
  onScrub: (bucket: BristolBucket | null) => void;
  height?: number;
}) {
  const { picked, onPick } = usePicked(buckets, onScrub);
  const minMs = toMs(start);
  const maxMs = toMs(end) + DAY;
  const shown = BRISTOL_BANDS.filter((band) => !hidden.has(band.key));
  const x = (ms: number) => ((ms - minMs) / (maxMs - minMs)) * 1000;

  const areas = runs(buckets.filter((b) => !b.thin)).map((run) => {
    const pts = run.map((b) => {
      const split = bandSplit(b.shares);
      let top = 0;
      return { x: x((b.startMs + b.endMs) / 2), tops: shown.map((band) => (top += split[band.key])) };
    });
    // Held flat to the run's outer edges, so a lone period still shows as a block.
    const line = [{ ...pts[0], x: x(run[0].startMs) }, ...pts, { ...pts[pts.length - 1], x: x(run[run.length - 1].endMs) }];
    const edge = (i: number) => line.map((p) => ({ x: p.x, y: 100 - (i < 0 ? 0 : p.tops[i]) }));
    return {
      key: run[0].start,
      bands: shown.map((band, i) => {
        const lower = edge(i - 1).reverse();
        return { key: band.key, color: band.color, d: `${curve(edge(i))}L${lower[0].x},${lower[0].y}${curveThrough(lower)}Z`, edge: curve(edge(i)) };
      }),
    };
  });

  return (
    <ScrubPlot
      minMs={minMs}
      maxMs={maxMs}
      items={buckets.map((b) => ({ key: b.start, startMs: b.startMs, endMs: b.endMs }))}
      labels={monthLabels(buckets, minMs, maxMs) ?? windowLabels(minMs, maxMs)}
      label="Normal, loose and hard share of bowel movements over time"
      picked={picked}
      onPick={onPick}
      height={height}
      table={
        <>
          <thead>
            <tr>
              <th>Period</th>
              <th>Movements</th>
              <th>Normal</th>
              <th>Loose</th>
              <th>Hard</th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((b) => {
              const s = bandSplit(b.shares);
              return (
                <tr key={b.start}>
                  <td>{periodLabel(b)}</td>
                  <td>{b.movements}</td>
                  <td>{s.normal}%</td>
                  <td>{s.loose}%</td>
                  <td>{s.hard}%</td>
                </tr>
              );
            })}
          </tbody>
        </>
      }
    >
      {() => (
        <svg className="absolute inset-0 size-full" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          {areas.map((a) => (
            <g key={a.key}>
              {a.bands.map((band) => (
                <path key={band.key} d={band.d} fill={band.color} />
              ))}
              {/* A 2px surface gap between bands; none along the 100% top. */}
              {a.bands.slice(0, -1).map((band) => (
                <path key={band.key} d={band.edge} fill="none" stroke="var(--surface-1)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          ))}
        </svg>
      )}
    </ScrubPlot>
  );
}

/** How the mix of Bristol types changed: one column per day, week or month,
 * type 1 at the bottom up to type 7, each type at its share of movements.
 * Hidden types drop out without the rest being stretched; columns resting
 * on too few movements are faded. */
export function BristolMixChart({
  buckets,
  start,
  end,
  hidden,
  periodLabel,
  onScrub,
  height = 160,
}: {
  buckets: BristolBucket[];
  start: string;
  end: string;
  hidden: ReadonlySet<number>;
  periodLabel: (b: BristolBucket) => string;
  onScrub: (bucket: BristolBucket | null) => void;
  height?: number;
}) {
  const { picked, onPick } = usePicked(buckets, onScrub);
  const minMs = toMs(start);
  const maxMs = toMs(end) + DAY;
  return (
    <ScrubPlot
      minMs={minMs}
      maxMs={maxMs}
      items={buckets.map((b) => ({ key: b.start, startMs: b.startMs, endMs: b.endMs }))}
      labels={monthLabels(buckets, minMs, maxMs) ?? windowLabels(minMs, maxMs)}
      label="Share of each Bristol type over time"
      picked={picked}
      onPick={onPick}
      height={height}
      table={
        <>
          <thead>
            <tr>
              <th>Period</th>
              <th>Movements</th>
              {BRISTOL_TYPE_COLORS.map((_, i) => (
                <th key={i}>Type {i + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {buckets.map((b) => (
              <tr key={b.start}>
                <td>{periodLabel(b)}</td>
                <td>{b.movements}</td>
                {b.shares.map((s, i) => (
                  <td key={i}>{Math.round(s)}%</td>
                ))}
              </tr>
            ))}
          </tbody>
        </>
      }
    >
      {(pct) =>
        buckets.map((b) => {
          const width = pct(b.endMs) - pct(b.startMs);
          const visible = b.shares.reduce((n, s, i) => (hidden.has(i + 1) ? n : n + s), 0);
          const segments = b.shares.map((s, i) => ({ s, i })).filter(({ s, i }) => s > 0 && !hidden.has(i + 1));
          return (
            <span
              key={b.start}
              className="absolute bottom-0 flex flex-col-reverse overflow-hidden rounded-t-[3px]"
              style={{
                left: `calc(${pct(b.startMs)}% + ${width * 0.12}%)`,
                width: `max(2px, ${width * 0.76}%)`,
                height: `${visible}%`,
                opacity: (picked && picked !== b.start ? 0.35 : 1) * (b.thin ? 0.4 : 1),
              }}
            >
              {segments.map(({ s, i }, k) => (
                <span
                  key={i}
                  className="shrink-0"
                  style={{
                    flexBasis: `${(s / visible) * 100}%`,
                    background: BRISTOL_TYPE_COLORS[i],
                    // A 2px surface gap between stacked types.
                    borderTop: k < segments.length - 1 ? "2px solid var(--surface-1)" : undefined,
                  }}
                />
              ))}
            </span>
          );
        })
      }
    </ScrubPlot>
  );
}

export interface YearRow {
  year: number;
  /** The band's share per month (index 0 = January); null with too few movements. */
  months: (number | null)[];
  movements: number[];
}

/** One band's share of movements per calendar month, a row per year, for
 * a month-by-month comparison across years. */
export function bandByMonthPerYear(stoolLogs: RawStoolLog[], start: string, end: string, band: BristolBandKey): YearRow[] {
  const groups = new Map<number, RawStoolLog[][]>();
  for (const s of stoolLogs) {
    if (s.date < start || s.date > end) continue;
    const year = Number(s.date.slice(0, 4));
    const months = groups.get(year) ?? Array.from({ length: 12 }, () => []);
    months[Number(s.date.slice(5, 7)) - 1].push(s);
    groups.set(year, months);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([year, months]) => {
      const stats = months.map((logs) => typeShares(logs));
      return {
        year,
        movements: stats.map((st) => st.movements),
        months: stats.map((st) => (st.movements < MIN_MOVEMENTS.month ? null : bandSplit(st.shares)[band])),
      };
    })
    .filter((row) => row.months.some((v) => v !== null));
}

const MONTH_INITIALS = Array.from({ length: 12 }, (_, m) => new Date(Date.UTC(2026, m, 1)).toLocaleDateString("en-GB", { month: "narrow", timeZone: "UTC" }));

/** Newest year in the accent; earlier ones step back in grey, and the
 * ones before last year are dashed as well. */
export function yearColor(index: number, count: number): string {
  if (index === count - 1) return "var(--ui-accent)";
  const strength = [85, 60, 45][Math.min(2, count - 2 - index)];
  return `color-mix(in oklab, var(--text-secondary) ${strength}%, var(--surface-1))`;
}

/** One band's share month by month, a smooth line per year on a shared
 * January–December axis. Months with too few movements are gaps. */
export function BristolYearChart({
  rows,
  hidden,
  bandLabel,
  onScrub,
  height = 160,
}: {
  rows: YearRow[];
  hidden: ReadonlySet<number>;
  bandLabel: string;
  onScrub: (month: number | null) => void;
  height?: number;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const items = MONTH_INITIALS.map((_, m) => ({ key: String(m), startMs: m, endMs: m + 1 }));
  const x = (m: number) => ((m + 0.5) / 12) * 1000;
  return (
    <ScrubPlot
      minMs={0}
      maxMs={12}
      items={items}
      labels={MONTH_INITIALS.map((text, m) => ({ t: m + 0.5, text }))}
      label={`${bandLabel} share of bowel movements by month, one line per year`}
      picked={picked}
      onPick={(key) => {
        setPicked(key);
        onScrub(key === null ? null : Number(key));
      }}
      height={height}
      table={
        <>
          <thead>
            <tr>
              <th>Month</th>
              {rows.map((r) => (
                <th key={r.year}>{r.year}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MONTH_INITIALS.map((_, m) => (
              <tr key={m}>
                <td>{new Date(Date.UTC(2026, m, 1)).toLocaleDateString(undefined, { month: "long", timeZone: "UTC" })}</td>
                {rows.map((r) => (
                  <td key={r.year}>{r.months[m] === null ? "—" : `${r.months[m]}%`}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </>
      }
    >
      {() => (
        <svg className="absolute inset-0 size-full" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          {rows.map((r, i) => {
            if (hidden.has(r.year)) return null;
            const color = yearColor(i, rows.length);
            const pts = r.months.flatMap((v, m) => (v === null ? [] : [{ startMs: m, endMs: m + 1, x: x(m), y: 100 - v }]));
            return (
              <g key={r.year}>
                {runs(pts).map((run) =>
                  run.length === 1 ? (
                    <path key={run[0].startMs} d={`M${run[0].x - 12},${run[0].y}L${run[0].x + 12},${run[0].y}`} stroke={color} strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  ) : (
                    <path
                      key={run[0].startMs}
                      d={curve(run)}
                      fill="none"
                      stroke={color}
                      strokeWidth={i === rows.length - 1 ? 2.5 : 2}
                      strokeDasharray={i < rows.length - 2 ? "5 4" : undefined}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  ),
                )}
              </g>
            );
          })}
        </svg>
      )}
    </ScrubPlot>
  );
}

/** A colour key whose entries show or hide their series; the last one
 * showing can't be hidden. */
function ToggleKey<K extends string | number>({
  lead,
  items,
  hidden,
  onToggle,
}: {
  lead?: string;
  items: { key: K; label: string; color: string }[];
  hidden: ReadonlySet<K>;
  onToggle: (key: K) => void;
}) {
  const shownCount = items.filter((i) => !hidden.has(i.key)).length;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
      {lead && <span>{lead}</span>}
      {items.map((item) => {
        const off = hidden.has(item.key);
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={!off}
            disabled={!off && shownCount === 1}
            onClick={() => onToggle(item.key)}
            className="hit-slop flex items-center gap-1 rounded-[4px]"
            style={{ color: off ? "var(--text-muted)" : "var(--text-secondary)", opacity: off ? 0.5 : 1 }}
          >
            <span className="size-2.5 rounded-[3px] border" style={{ background: off ? "transparent" : item.color, borderColor: item.color }} aria-hidden="true" />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/** The 1–7 key under the type chart; tapping a type hides or shows it. */
export function BristolTypeKey({ hidden, onToggle }: { hidden: ReadonlySet<number>; onToggle: (type: number) => void }) {
  const items = BRISTOL_TYPE_COLORS.map((color, i) => ({ key: i + 1, label: String(i + 1), color }));
  return <ToggleKey lead="Type" items={items} hidden={hidden} onToggle={onToggle} />;
}

/** The normal / loose / hard key; tapping a band hides or shows it. */
export function BristolBandKey({ hidden, onToggle }: { hidden: ReadonlySet<BristolBandKey>; onToggle: (band: BristolBandKey) => void }) {
  const items = BRISTOL_BANDS.map((b) => ({ key: b.key, label: `${b.label} ${b.range}`, color: b.color }));
  return <ToggleKey items={items} hidden={hidden} onToggle={onToggle} />;
}

/** The year key under the year-on-year chart; tapping a year hides or shows it. */
export function BristolYearKey({ years, hidden, onToggle }: { years: number[]; hidden: ReadonlySet<number>; onToggle: (year: number) => void }) {
  const items = years.map((year, i) => ({ key: year, label: String(year), color: yearColor(i, years.length) }));
  return <ToggleKey items={items} hidden={hidden} onToggle={onToggle} />;
}
