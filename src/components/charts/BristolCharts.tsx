"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { RawStoolLog } from "@/lib/types";
import { bandSplit, movementType, typeShares } from "@/lib/aggregations/digestion";
import { optimalStatusColor } from "@/components/doctors/labStatus";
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
  /** Lowest, usual (median) and highest movement type in the bucket. */
  low: number;
  usual: number;
  high: number;
  /** False when the range cuts the day, week or month short. */
  complete: boolean;
  /** Too few movements for its shares to mean much (`MIN_MOVEMENTS`). */
  thin: boolean;
}

/** Fewest movements a bar can rest on before it's faded. */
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
    const types = logs
      .map((s) => movementType(s.bristolScores))
      .filter((t): t is number => t !== null)
      .sort((x, y) => x - y);
    if (types.length === 0) continue;
    const { movements, shares } = typeShares(logs);
    const startMs = Math.max(b, minMs);
    buckets.push({
      start: iso(startMs),
      startMs,
      endMs: Math.min(nextStart(b), maxMs),
      kind,
      movements,
      shares,
      low: types[0],
      usual: types[Math.floor((types.length - 1) / 2)],
      high: types[types.length - 1],
      complete: b >= minMs && nextStart(b) <= maxMs,
      thin: movements < MIN_MOVEMENTS[kind],
    });
  }
  return buckets;
}

/** Weeks up to about six months, months beyond — never single days, which
 * would only swing between 0 and 100%. */
export function bandTrendSize(start: string, end: string): DailyBucket["kind"] {
  return (toMs(end) - toMs(start)) / DAY < 200 ? "week" : "month";
}

/** The most common type and its share, or null with none. */
export function commonestType(shares: number[]): { type: number; pct: number } | null {
  let best: { type: number; pct: number } | null = null;
  shares.forEach((pct, i) => {
    if (pct > 0 && (!best || pct > best.pct)) best = { type: i + 1, pct };
  });
  return best;
}

/** Blue below the normal 3–4, green inside it, red above — as on every chart. */
export function typeColor(type: number): string {
  return optimalStatusColor(type < 3 ? "low" : type > 4 ? "high" : "in");
}

const Y_WIDTH = 40;

interface YTick {
  /** Height up the plot, 0–100. */
  at: number;
  label: string;
}

/** The shared frame of the Bristol charts: the plot with its scale on the
 * right and labels underneath. Dragging, hovering or the arrow keys pick
 * the nearest bucket and report it; a hidden table carries the numbers for
 * screen readers. */
function ScrubPlot({
  buckets,
  start,
  end,
  yTicks,
  label,
  table,
  height,
  onScrub,
  children,
}: {
  buckets: BristolBucket[];
  start: string;
  end: string;
  yTicks: YTick[];
  label: string;
  table: ReactNode;
  height: number;
  onScrub: (bucket: BristolBucket | null) => void;
  children: (pct: (ms: number) => number, picked: string | null) => ReactNode;
}) {
  const plotRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const minMs = toMs(start);
  const maxMs = toMs(end) + DAY;
  const span = maxMs - minMs;
  const pct = (ms: number) => ((ms - minMs) / span) * 100;
  const mid = (b: BristolBucket) => (b.startMs + b.endMs) / 2;
  const labels = monthLabels(buckets, minMs, maxMs) ?? windowLabels(minMs, maxMs);
  const pick = (b: BristolBucket | null) => {
    setPicked(b?.start ?? null);
    onScrub(b);
  };

  const pointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || buckets.length === 0) return;
    const t = minMs + ((e.clientX - rect.left) / rect.width) * span;
    pick(buckets.reduce((a, b) => (Math.abs(mid(b) - t) < Math.abs(mid(a) - t) ? b : a)));
  };
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = buckets.findIndex((b) => b.start === picked);
    const dir = e.key === "ArrowLeft" ? -1 : 1;
    const next = i < 0 ? (dir < 0 ? buckets.length - 1 : 0) : Math.min(buckets.length - 1, Math.max(0, i + dir));
    pick(buckets[next] ?? null);
  };

  return (
    <div>
      <div className="flex" style={{ height }}>
        <div
          ref={plotRef}
          className="relative min-w-0 flex-1 border-b"
          style={{ borderColor: "var(--baseline)", touchAction: "pan-y" }}
          tabIndex={0}
          role="group"
          aria-label={`${label}. Use the arrow keys to read each period.`}
          onPointerDown={pointer}
          onPointerMove={pointer}
          onPointerUp={(e) => e.pointerType !== "mouse" && pick(null)}
          onPointerCancel={() => pick(null)}
          onPointerLeave={() => pick(null)}
          onKeyDown={step}
          onBlur={() => pick(null)}
        >
          {yTicks
            .filter((t) => t.at > 0)
            .map((t) => (
              <span key={t.at} className="absolute inset-x-0 border-t" style={{ bottom: `${t.at}%`, borderColor: "var(--gridline)" }} aria-hidden="true" />
            ))}
          {children(pct, picked)}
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

/** Faded when another bucket is picked, and more so for a thin one. */
function opacityOf(b: BristolBucket, picked: string | null): number {
  return (picked && picked !== b.start ? 0.35 : 1) * (b.thin ? 0.4 : 1);
}

/** Hard (1–2), normal (3–4) and loose (5–7) in scale order, blue below
 * the normal band, green inside it, red above — as on every chart. */
export const BRISTOL_BANDS = [
  { key: "hard", label: "Hard", range: "1–2", color: "var(--series-2)" },
  { key: "normal", label: "Normal", range: "3–4", color: "var(--status-good)" },
  { key: "loose", label: "Loose", range: "5–7", color: "var(--status-critical)" },
] as const;

/** How each week or month split between hard, normal and loose: one 100%
 * bar per period, hard at the base and loose on top, like the Bristol
 * scale itself. */
export function BristolBandChart({
  buckets,
  start,
  end,
  periodLabel,
  onScrub,
  height = 160,
}: {
  buckets: BristolBucket[];
  start: string;
  end: string;
  periodLabel: (b: BristolBucket) => string;
  onScrub: (bucket: BristolBucket | null) => void;
  height?: number;
}) {
  return (
    <ScrubPlot
      buckets={buckets}
      start={start}
      end={end}
      yTicks={[0, 50, 100].map((v) => ({ at: v, label: `${v}%` }))}
      label="Share of bowel movements that were hard, normal or loose, over time"
      height={height}
      onScrub={onScrub}
      table={
        <>
          <thead>
            <tr>
              <th>Period</th>
              <th>Movements</th>
              {BRISTOL_BANDS.map((band) => (
                <th key={band.key}>{band.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {buckets.map((b) => {
              const s = bandSplit(b.shares);
              return (
                <tr key={b.start}>
                  <td>{periodLabel(b)}</td>
                  <td>{b.movements}</td>
                  {BRISTOL_BANDS.map((band) => (
                    <td key={band.key}>{s[band.key]}%</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </>
      }
    >
      {(pct, picked) =>
        buckets.map((b) => {
          const width = pct(b.endMs) - pct(b.startMs);
          const split = bandSplit(b.shares);
          const shown = BRISTOL_BANDS.filter((band) => split[band.key] > 0);
          return (
            <span
              key={b.start}
              className="absolute inset-y-0 flex flex-col-reverse gap-px overflow-hidden rounded-t-[3px]"
              style={{ left: `calc(${pct(b.startMs)}% + ${width * 0.15}%)`, width: `max(2px, ${width * 0.7}%)`, opacity: opacityOf(b, picked) }}
            >
              {shown.map((band) => (
                <span key={band.key} className="shrink-0" style={{ height: `${split[band.key]}%`, background: band.color }} />
              ))}
            </span>
          );
        })
      }
    </ScrubPlot>
  );
}

/** The three bands' colours, named. */
export function BristolBandKey() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: "var(--text-secondary)" }}>
      {BRISTOL_BANDS.map((band) => (
        <span key={band.key} className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: band.color }} aria-hidden="true" />
          {band.label} {band.range}
        </span>
      ))}
    </div>
  );
}

/** The spread of Bristol types per day, week or month, as Apple Health
 * draws a range: a thin capsule from the lowest to the highest type logged
 * and a dot at the usual one, coloured blue below the shaded normal 3–4
 * band, green inside it, red above. */
export function BristolRangeChart({
  buckets,
  start,
  end,
  periodLabel,
  onScrub,
  height = 160,
}: {
  buckets: BristolBucket[];
  start: string;
  end: string;
  periodLabel: (b: BristolBucket) => string;
  onScrub: (bucket: BristolBucket | null) => void;
  height?: number;
}) {
  // Types 1–7 on a scale with half a type of room at each end.
  const at = (type: number) => ((type - 0.5) / 7) * 100;
  return (
    <ScrubPlot
      buckets={buckets}
      start={start}
      end={end}
      yTicks={[1, 2, 3, 4, 5, 6, 7].map((t) => ({ at: at(t), label: String(t) }))}
      label="Range and usual Bristol type over time"
      height={height}
      onScrub={onScrub}
      table={
        <>
          <thead>
            <tr>
              <th>Period</th>
              <th>Movements</th>
              <th>Usual type</th>
              <th>Lowest</th>
              <th>Highest</th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((b) => (
              <tr key={b.start}>
                <td>{periodLabel(b)}</td>
                <td>{b.movements}</td>
                <td>{b.usual}</td>
                <td>{b.low}</td>
                <td>{b.high}</td>
              </tr>
            ))}
          </tbody>
        </>
      }
    >
      {(pct, picked) => (
        <>
          <span className="absolute inset-x-0" style={{ bottom: `${at(2.5)}%`, height: `${at(4.5) - at(2.5)}%`, background: "var(--band-good)" }} aria-hidden="true" />
          {buckets.map((b) => {
            const x = pct((b.startMs + b.endMs) / 2);
            const color = typeColor(b.usual);
            return (
              <span key={b.start} className="absolute inset-y-0" style={{ left: `${x}%`, opacity: opacityOf(b, picked) }}>
                {b.high > b.low && (
                  <span
                    className="absolute w-1.5 -translate-x-1/2 rounded-full"
                    style={{ bottom: `${at(b.low)}%`, height: `${at(b.high) - at(b.low)}%`, background: color, opacity: 0.35 }}
                  />
                )}
                <span
                  className="absolute size-2 -translate-x-1/2 translate-y-1/2 rounded-full"
                  style={{ bottom: `${at(b.usual)}%`, background: color, boxShadow: "0 0 0 1.5px var(--surface-1)" }}
                />
              </span>
            );
          })}
        </>
      )}
    </ScrubPlot>
  );
}
