"use client";

import { useRef, useState, type PointerEvent } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { RawStoolLog } from "@/lib/types";
import { DAY, toMs, windowAxis } from "./timeAxis";
import { bucketing, iso, monthLabels, windowLabels, type DailyBucket } from "./DailyBarChart";

export interface BristolBucket {
  start: string;
  startMs: number;
  endMs: number;
  kind: DailyBucket["kind"];
  /** Readings in the bucket — one entry can carry several types. */
  readings: number;
  /** Share of readings per type, index 0 = type 1. */
  shares: number[];
}

/** Bristol readings grouped into the same day / week / month bars as the
 * other daily charts. A bucket with no reading is left out, never empty. */
export function bristolBuckets(stoolLogs: RawStoolLog[], start: string, end: string, size?: DailyBucket["kind"]): BristolBucket[] {
  const { minMs, maxMs, kind, bucketStart, nextStart } = bucketing(start, end, size);
  const counts = new Map<number, number[]>();
  for (const s of stoolLogs) {
    const t = toMs(s.date);
    if (t < minMs || t >= maxMs) continue;
    const key = bucketStart(t);
    const c = counts.get(key) ?? [0, 0, 0, 0, 0, 0, 0];
    for (const score of s.bristolScores) if (score >= 1 && score <= 7) c[score - 1]++;
    counts.set(key, c);
  }
  const buckets: BristolBucket[] = [];
  for (let b = bucketStart(minMs); b < maxMs; b = nextStart(b)) {
    const c = counts.get(b);
    const readings = c ? c.reduce((n, v) => n + v, 0) : 0;
    if (!c || readings === 0) continue;
    const startMs = Math.max(b, minMs);
    buckets.push({ start: iso(startMs), startMs, endMs: Math.min(nextStart(b), maxMs), kind, readings, shares: c.map((v) => (v / readings) * 100) });
  }
  return buckets;
}

const mix = (color: string, pct: number) => `color-mix(in oklab, ${color} ${pct}%, var(--surface-1))`;

/** Type 1 → 7: blue for hard, green for normal, red for loose, deeper at the ends. */
export const BRISTOL_TYPE_COLORS = [
  "var(--series-2)",
  mix("var(--series-2)", 50),
  mix("var(--status-good)", 60),
  "var(--status-good)",
  mix("var(--status-critical)", 40),
  mix("var(--status-critical)", 70),
  "var(--status-critical)",
];

const Y_TICKS = [0, 50, 100];

/** How the mix of Bristol types changed: one 100% column per day, week or
 * month, type 1 at the bottom up to type 7, so a shift from hard to normal
 * shows as the blue giving way to green. Dragging or hovering picks a
 * column and reports it; the others fade back. */
export function BristolMixChart({
  buckets,
  start,
  end,
  onScrub,
  height = 180,
}: {
  buckets: BristolBucket[];
  start: string;
  end: string;
  onScrub: (bucket: BristolBucket | null) => void;
  height?: number;
}) {
  const plotRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const minMs = toMs(start);
  const maxMs = toMs(end) + DAY;
  const span = maxMs - minMs;
  const yWidth = 40;
  const labels = monthLabels(buckets, minMs, maxMs) ?? windowLabels(minMs, maxMs);
  const pct = (ms: number) => ((ms - minMs) / span) * 100;

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect) return;
    const t = minMs + ((e.clientX - rect.left) / rect.width) * span;
    let best: BristolBucket | null = null;
    for (const b of buckets) {
      if (!best || Math.abs((b.startMs + b.endMs) / 2 - t) < Math.abs((best.startMs + best.endMs) / 2 - t)) best = b;
    }
    setPicked(best?.start ?? null);
    onScrub(best);
  };
  const clear = () => {
    setPicked(null);
    onScrub(null);
  };

  return (
    <div>
      <div className="flex" style={{ height }}>
        <div
          ref={plotRef}
          className="relative min-w-0 flex-1 border-b"
          style={{ borderColor: "var(--baseline)", touchAction: "pan-y" }}
          onPointerDown={pick}
          onPointerMove={pick}
          onPointerUp={(e) => e.pointerType !== "mouse" && clear()}
          onPointerCancel={clear}
          onPointerLeave={clear}
          role="img"
          aria-label="Share of each Bristol type over time"
        >
          {Y_TICKS.slice(1).map((t) => (
            <span key={t} className="absolute inset-x-0 border-t" style={{ bottom: `${t}%`, borderColor: "var(--gridline)" }} aria-hidden="true" />
          ))}
          {buckets.map((b) => {
            const width = pct(b.endMs) - pct(b.startMs);
            return (
              <span
                key={b.start}
                className="absolute inset-y-0 flex flex-col-reverse overflow-hidden rounded-[2px]"
                style={{
                  left: `calc(${pct(b.startMs)}% + ${width * 0.12}%)`,
                  width: `max(2px, ${width * 0.76}%)`,
                  opacity: picked && picked !== b.start ? 0.35 : 1,
                }}
              >
                {b.shares.map((s, i) => (s > 0 ? <span key={i} style={{ height: `${s}%`, background: BRISTOL_TYPE_COLORS[i] }} /> : null))}
              </span>
            );
          })}
        </div>
        <div className="relative shrink-0 text-xs tabular-nums" style={{ width: yWidth, color: "var(--text-muted)" }} aria-hidden="true">
          {Y_TICKS.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2" style={{ bottom: `${t}%` }}>
              {t}%
            </span>
          ))}
        </div>
      </div>
      <div className="relative h-5 text-xs" style={{ marginRight: yWidth, color: "var(--text-muted)" }} aria-hidden="true">
        {labels.map(({ t, text }) => (
          <span key={t} className="absolute top-1 -translate-x-1/2 whitespace-nowrap" style={{ left: `${pct(t)}%` }}>
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The 1–7 colour key under the chart. */
export function BristolTypeKey() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
      <span>Type</span>
      {BRISTOL_TYPE_COLORS.map((c, i) => (
        <span key={i} className="flex items-center gap-1">
          <span className="size-2.5 rounded-[3px]" style={{ background: c }} aria-hidden="true" />
          {i + 1}
        </span>
      ))}
    </div>
  );
}

/** Hard 1–2, normal 3–4 and loose 5–7 in the same colours as the type key. */
export const BRISTOL_BANDS = [
  { key: "hard", label: "Hard", from: 0, to: 2, color: BRISTOL_TYPE_COLORS[0] },
  { key: "normal", label: "Normal", from: 2, to: 4, color: BRISTOL_TYPE_COLORS[3] },
  { key: "loose", label: "Loose", from: 4, to: 7, color: BRISTOL_TYPE_COLORS[6] },
] as const;

/** Weeks up to about six months, months beyond — never single days, which
 * would only swing between 0 and 100%. */
export function bandTrendSize(start: string, end: string): DailyBucket["kind"] {
  return (toMs(end) - toMs(start)) / DAY < 200 ? "week" : "month";
}

/** The hard / normal / loose share of readings per week or month as three
 * straight lines on a 0–100% scale — the plain-reading version of the mix
 * columns above it. */
export function BristolBandChart({
  buckets,
  start,
  end,
  label,
  height = 180,
}: {
  buckets: BristolBucket[];
  start: string;
  end: string;
  label: (b: BristolBucket) => string;
  height?: number;
}) {
  const rows = buckets.map((b) => ({
    t: (b.startMs + b.endMs) / 2,
    bucket: b,
    ...Object.fromEntries(BRISTOL_BANDS.map((band) => [band.key, Math.round(b.shares.slice(band.from, band.to).reduce((n, v) => n + v, 0))])),
  }));
  const minMs = toMs(start);
  const maxMs = toMs(end) + DAY;
  const axis = windowAxis(minMs, maxMs);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: 4 }}>
        <CartesianGrid vertical={false} stroke="var(--gridline)" strokeOpacity={0.7} />
        <XAxis
          type="number"
          dataKey="t"
          scale="time"
          domain={[minMs, maxMs]}
          ticks={axis.ticks}
          interval={0}
          tickFormatter={axis.format}
          tickLine={false}
          axisLine={{ stroke: "var(--baseline)" }}
          tick={{ fill: "var(--text-muted)", fontSize: 12 }}
          height={24}
          tickMargin={6}
        />
        <YAxis
          type="number"
          orientation="right"
          domain={[0, 100]}
          ticks={Y_TICKS}
          tickFormatter={(v) => `${v}%`}
          tickLine={false}
          axisLine={false}
          tick={{ fill: "var(--text-muted)", fontSize: 12 }}
          width={40}
        />
        <Tooltip
          cursor={{ stroke: "var(--baseline)" }}
          contentStyle={{
            background: "var(--surface-1)",
            border: "1px solid var(--border-hairline)",
            borderRadius: 8,
            fontSize: 12,
            color: "var(--text-primary)",
          }}
          labelFormatter={(_, payload) => {
            const b = payload?.[0]?.payload?.bucket as BristolBucket | undefined;
            return b ? `${label(b)} · ${b.readings} ${b.readings === 1 ? "reading" : "readings"}` : "";
          }}
          formatter={(v, name) => [`${v}%`, BRISTOL_BANDS.find((b) => b.key === name)?.label ?? String(name)]}
          itemSorter={(item) => BRISTOL_BANDS.findIndex((b) => b.key === item.dataKey)}
          separator=" "
        />
        {BRISTOL_BANDS.map((band) => (
          <Line
            key={band.key}
            type="linear"
            dataKey={band.key}
            stroke={band.color}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

/** The hard / normal / loose colour key. */
export function BristolBandKey() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: "var(--text-muted)" }}>
      {BRISTOL_BANDS.map((b) => (
        <span key={b.key} className="flex items-center gap-1">
          <span className="h-0.5 w-3 rounded-full" style={{ background: b.color }} aria-hidden="true" />
          {b.label} {b.from + 1}–{b.to}
        </span>
      ))}
    </div>
  );
}
