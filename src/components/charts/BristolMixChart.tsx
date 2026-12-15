"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { RawStoolLog } from "@/lib/types";
import { bandSplit, movementType, typeShares } from "@/lib/aggregations/digestion";
import { DAY, toMs } from "./timeAxis";
import { axisLabelStyle, bucketing, type AxisLabel, iso, monthLabels, windowLabels, type DailyBucket } from "./DailyBarChart";

export interface BristolBucket {
  start: string;
  startMs: number;
  endMs: number;
  kind: DailyBucket["kind"];
  /** Bowel movements with a Bristol type in the bucket. */
  movements: number;
  /** Share of those movements per type, index 0 = type 1. */
  shares: number[];
  /** The median movement's type, a split median rounded toward normal. */
  usual: number;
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
    const logs = groups.get(b) ?? [];
    const { movements, shares } = typeShares(logs);
    if (movements === 0) continue;
    const types = logs
      .map((s) => movementType(s.bristolScores))
      .filter((t): t is number => t !== null)
      .sort((x, y) => x - y);
    const half = (types.length - 1) / 2;
    const usual = movementType([types[Math.floor(half)], types[Math.ceil(half)]])!;
    const startMs = Math.max(b, minMs);
    const endMs = Math.min(nextStart(b), maxMs);
    buckets.push({ start: iso(startMs), startMs, endMs, kind, movements, shares, usual, complete: b >= minMs && nextStart(b) <= maxMs, thin: movements < MIN_MOVEMENTS[kind] });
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

/** A type's share as shown: "<1%" rather than a misleading "0%". */
const sharePct = (v: number) => (v > 0 && v < 0.5 ? "<1%" : `${Math.round(v)}%`);

const Y_WIDTH = 40;
interface PlotItem {
  key: string;
  startMs: number;
  endMs: number;
}

/** The frame of the Bristol type chart: the scale on the right and labels
 * underneath. Dragging, hovering or the arrow keys pick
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
  yTicks,
  children,
}: {
  minMs: number;
  maxMs: number;
  items: PlotItem[];
  labels: AxisLabel[];
  label: string;
  table: ReactNode;
  picked: string | null;
  onPick: (key: string | null) => void;
  height: number;
  /** Scale marks, `at` 0–100 up the plot. */
  yTicks: { at: number; label: string }[];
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
          {yTicks
            .filter((t) => t.at > 0)
            .map((t) => (
              <span key={t.at} className="absolute inset-x-0 border-t" style={{ bottom: `${t.at}%`, borderColor: "var(--gridline)" }} aria-hidden="true" />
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
          {yTicks.map((t) => (
            <span key={t.at} className="absolute right-0 translate-y-1/2" style={{ bottom: `${t.at}%` }}>
              {t.label}
            </span>
          ))}
        </div>
      </div>
      <div className="relative h-5 text-xs" style={{ marginRight: Y_WIDTH, color: "var(--text-muted)" }} aria-hidden="true">
        {labels.map(({ t, text, align }) => (
          <span key={t} className="absolute top-1 whitespace-nowrap" style={axisLabelStyle(pct(t), align)}>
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

/** Digestion's accent: the trend is the chart's one strong mark. */
const TREND_LINE = "var(--series-indigo)";
/** The movements' key swatch: the Bristol colours from hard to loose. */
const MOVEMENT_SWATCH = `linear-gradient(to right, ${BRISTOL_TYPE_COLORS.join(", ")})`;

export type BristolTypeLayer = "movements" | "trend";

/** A smoothed trend of Bristol type over time: a Gaussian-weighted mean of
 * the movements around each of `samples` points, weighted over about two
 * weeks either side (less on short ranges) so a good or bad month still
 * shows. It breaks where fewer than about one movement sits nearby, so it
 * never bridges a stretch with nothing logged. */
export function bristolTrend(points: { t: number; type: number }[], minMs: number, maxMs: number, samples = 150): { t: number; v: number }[][] {
  const h = Math.min(7 * DAY, Math.max(2 * DAY, (maxMs - minMs) / 12));
  const out: { t: number; v: number }[][] = [];
  let run: { t: number; v: number }[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = minMs + ((maxMs - minMs) * i) / samples;
    let w = 0;
    let sum = 0;
    for (const p of points) {
      const k = Math.exp(-0.5 * ((t - p.t) / h) ** 2);
      w += k;
      sum += k * p.type;
    }
    if (w >= 1) run.push({ t, v: sum / w });
    else if (run.length) {
      out.push(run);
      run = [];
    }
  }
  if (run.length) out.push(run);
  return out.filter((r) => r.length > 1);
}

/** Height up the plot (0–100) of a Bristol type, half a type of room at each end. */
const typeAt = (type: number) => ((type - 0.5) / 7) * 100;

/** Every bowel movement as a dot at its Bristol type (1 at the bottom, 7 at
 * the top) on its day, over the shaded normal 3–4 band, with the smoothed
 * trend (`bristolTrend`) drawn over them. */
export function BristolTypeChart({
  stoolLogs,
  buckets,
  hidden,
  start,
  end,
  periodLabel,
  onScrub,
  height = 180,
}: {
  stoolLogs: RawStoolLog[];
  buckets: BristolBucket[];
  hidden: ReadonlySet<BristolTypeLayer>;
  start: string;
  end: string;
  periodLabel: (b: BristolBucket) => string;
  onScrub: (bucket: BristolBucket | null) => void;
  height?: number;
}) {
  const { picked, onPick } = usePicked(buckets, onScrub);
  const minMs = toMs(start);
  const maxMs = toMs(end) + DAY;
  const x = (ms: number) => ((ms - minMs) / (maxMs - minMs)) * 1000;
  const pickedBucket = buckets.find((b) => b.start === picked) ?? null;

  const points: { t: number; type: number }[] = [];
  for (const s of stoolLogs) {
    const t = toMs(s.date);
    const type = movementType(s.bristolScores);
    if (type !== null && t >= minMs && t < maxMs) points.push({ t: t + DAY / 2, type });
  }
  // One dot per day and type; repeats sit on top of each other.
  const dots = new Map(points.map((p) => [`${p.t}:${p.type}`, p]));
  const lines = bristolTrend(points, minMs, maxMs).map((run) => run.map((p) => ({ x: x(p.t), y: 100 - typeAt(p.v) })));

  return (
    <ScrubPlot
      minMs={minMs}
      maxMs={maxMs}
      items={buckets.map((b) => ({ key: b.start, startMs: b.startMs, endMs: b.endMs }))}
      labels={monthLabels(buckets, minMs, maxMs) ?? windowLabels(minMs, maxMs)}
      label="Bristol type of each bowel movement over time"
      picked={picked}
      onPick={onPick}
      height={height}
      yTicks={[1, 2, 3, 4, 5, 6, 7].map((t) => ({ at: typeAt(t), label: String(t) }))}
      table={
        <>
          <thead>
            <tr>
              <th>Period</th>
              <th>Movements</th>
              <th>Usual type</th>
              <th>Most often</th>
              <th>Normal</th>
              <th>Loose</th>
              <th>Hard</th>
              {BRISTOL_TYPE_COLORS.map((_, i) => (
                <th key={i}>Type {i + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {buckets.map((b) => {
              const split = bandSplit(b.shares);
              return (
                <tr key={b.start}>
                  <td>{periodLabel(b)}</td>
                  <td>{b.movements}</td>
                  <td>{b.usual}</td>
                  <td>{commonestType(b.shares, new Set())?.type}</td>
                  <td>{split.normal}%</td>
                  <td>{split.loose}%</td>
                  <td>{split.hard}%</td>
                  {b.shares.map((v, i) => (
                    <td key={i}>{sharePct(v)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </>
      }
    >
      {(pct) => (
        <>
          <span className="absolute inset-x-0" style={{ bottom: `${typeAt(2.5)}%`, height: `${typeAt(4.5) - typeAt(2.5)}%`, background: "var(--band-good)" }} aria-hidden="true" />
          {!hidden.has("movements") &&
            [...dots.values()].map((d) => {
            const inPicked = pickedBucket && d.t >= pickedBucket.startMs && d.t < pickedBucket.endMs;
            return (
              <span
                key={`${d.t}:${d.type}`}
                className="absolute size-1.5 -translate-x-1/2 translate-y-1/2 rounded-full"
                style={{ left: `${pct(d.t)}%`, bottom: `${typeAt(d.type)}%`, background: BRISTOL_TYPE_COLORS[d.type - 1], opacity: pickedBucket && !inPicked ? 0.2 : 0.75 }}
                aria-hidden="true"
              />
            );
          })}
          <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
            {!hidden.has("trend") &&
              lines.map((pts) => (
              <path key={pts[0].x} d={curve(pts)} fill="none" stroke={TREND_LINE} strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
        </>
      )}
    </ScrubPlot>
  );
}

/** The Bristol type chart's two layers; tapping one hides or shows it. */
export function BristolTypeChartKey({ hidden, onToggle }: { hidden: ReadonlySet<BristolTypeLayer>; onToggle: (layer: BristolTypeLayer) => void }) {
  return (
    <ToggleKey
      items={[
        { key: "trend" as const, label: "Trend", color: TREND_LINE },
        { key: "movements" as const, label: "Each movement", color: MOVEMENT_SWATCH, edge: "var(--bristol-2)" },
      ]}
      hidden={hidden}
      onToggle={onToggle}
    />
  );
}

/** The share of each Bristol type as one thin bar, type 1 on the left to 7
 * on the right in the type colours, so hard, normal and loose read as its
 * blue, green and rose stretches. */
export function BristolShareBar({ shares }: { shares: number[] }) {
  const parts = shares.map((v, i) => ({ type: i + 1, v })).filter((p) => p.v > 0);
  return (
    <span
      className="flex h-[5px] w-full overflow-hidden rounded-full"
      style={{ background: "var(--gridline)" }}
      role="img"
      aria-label={parts.map((p) => `Type ${p.type} ${sharePct(p.v)}`).join(", ")}
    >
      {parts.map((p) => (
        <span key={p.type} className="h-full shrink-0" style={{ width: `${p.v}%`, background: BRISTOL_TYPE_COLORS[p.type - 1] }} title={`Type ${p.type} · ${sharePct(p.v)}`} />
      ))}
    </span>
  );
}

/** A colour key whose entries show or hide their series; the last one
 * showing can't be hidden. */
function ToggleKey<K extends string | number>({
  items,
  hidden,
  onToggle,
}: {
  /** `color` fills the swatch (any CSS background); `edge` outlines it when that isn't a plain colour. */
  items: { key: K; label: string; color: string; edge?: string }[];
  hidden: ReadonlySet<K>;
  onToggle: (key: K) => void;
}) {
  const shownCount = items.filter((i) => !hidden.has(i.key)).length;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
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
            <span className="size-2.5 rounded-[3px] border" style={{ background: off ? "transparent" : item.color, borderColor: item.edge ?? item.color }} aria-hidden="true" />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
