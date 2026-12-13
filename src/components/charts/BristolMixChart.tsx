"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { RawStoolLog } from "@/lib/types";
import { DAY, toMs } from "./timeAxis";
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
  hidden,
  onScrub,
  height = 180,
}: {
  buckets: BristolBucket[];
  start: string;
  end: string;
  /** Types (1–7) left out; the rest keep their true share. */
  hidden: ReadonlySet<number>;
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
                className="absolute bottom-0 flex flex-col-reverse overflow-hidden rounded-[2px]"
                style={{
                  left: `calc(${pct(b.startMs)}% + ${width * 0.12}%)`,
                  width: `max(2px, ${width * 0.76}%)`,
                  height: `${b.shares.reduce((n, s, i) => (hidden.has(i + 1) ? n : n + s), 0)}%`,
                  opacity: picked && picked !== b.start ? 0.35 : 1,
                }}
              >
                {b.shares.map((s, i) =>
                  s > 0 && !hidden.has(i + 1) ? <span key={i} className="shrink-0" style={{ flexBasis: `${(s / b.shares.reduce((n, v, k) => (hidden.has(k + 1) ? n : n + v), 0)) * 100}%`, background: BRISTOL_TYPE_COLORS[i] }} /> : null,
                )}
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
            <span
              className="size-2.5 rounded-[3px] border"
              style={{ background: off ? "transparent" : item.color, borderColor: item.color }}
              aria-hidden="true"
            />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/** The 1–7 colour key under the chart; tapping a type hides or shows it. */
export function BristolTypeKey({ hidden, onToggle }: { hidden: ReadonlySet<number>; onToggle: (type: number) => void }) {
  const items = BRISTOL_TYPE_COLORS.map((color, i) => ({ key: i + 1, label: String(i + 1), color }));
  return <ToggleKey lead="Type" items={items} hidden={hidden} onToggle={onToggle} />;
}

/** Normal 3–4 is the hero; hard 1–2 and loose 5–7 stay quiet behind it. */
export const BRISTOL_BANDS = [
  { key: "normal", label: "Normal", from: 2, to: 4, color: mix("var(--status-good)", 85) },
  { key: "loose", label: "Loose", from: 4, to: 7, color: mix("var(--status-critical)", 35) },
  { key: "hard", label: "Hard", from: 0, to: 2, color: mix("var(--series-2)", 30) },
] as const;

export type BristolBandKey = (typeof BRISTOL_BANDS)[number]["key"];

const BRISTOL_BAND_LINE: Record<BristolBandKey, string> = {
  normal: "var(--status-good)",
  loose: "var(--status-critical)",
  hard: "var(--series-2)",
};

/** Hard, normal and loose share of one bucket, rounded to sum to 100. */
export function bandSplit(shares: number[]): { hard: number; normal: number; loose: number } {
  const sum = (from: number, to: number) => shares.slice(from, to).reduce((n, v) => n + v, 0);
  const hard = Math.round(sum(0, 2));
  const loose = Math.round(sum(4, 7));
  return { hard, normal: Math.max(0, 100 - hard - loose), loose };
}

/** Weeks up to about six months, months beyond — never single days, which
 * would only swing between 0 and 100%. */
export function bandTrendSize(start: string, end: string): DailyBucket["kind"] {
  return (toMs(end) - toMs(start)) / DAY < 200 ? "week" : "month";
}

/** A smooth curve through `pts` that never overshoots a value (monotone
 * cubic), as SVG commands after the first point. */
function curveThrough(pts: { x: number; y: number }[]): string {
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

/** Runs of back-to-back buckets, so a stretch with nothing logged leaves a gap. */
function runs(buckets: BristolBucket[]): BristolBucket[][] {
  const out: BristolBucket[][] = [];
  for (const b of buckets) {
    const last = out[out.length - 1];
    if (last && last[last.length - 1].endMs === b.startMs) last.push(b);
    else out.push([b]);
  }
  return out;
}

/** The normal / loose / hard share per week or month as one stacked area,
 * normal on the baseline so its height reads straight off the scale. Dragging or hovering picks a
 * week or month and reports it. */
export function BristolBandChart({
  buckets,
  start,
  end,
  hidden,
  onScrub,
  height = 160,
}: {
  buckets: BristolBucket[];
  start: string;
  end: string;
  /** Bands left out; the rest keep their true share, stacked from the baseline. */
  hidden: ReadonlySet<BristolBandKey>;
  onScrub: (bucket: BristolBucket | null) => void;
  height?: number;
}) {
  const plotRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<BristolBucket | null>(null);
  const minMs = toMs(start);
  const maxMs = toMs(end) + DAY;
  const span = maxMs - minMs;
  const yWidth = 40;
  const labels = monthLabels(buckets, minMs, maxMs) ?? windowLabels(minMs, maxMs);
  const pct = (ms: number) => ((ms - minMs) / span) * 100;
  const x = (ms: number) => (pct(ms) / 100) * 1000;
  const y = (share: number) => 100 - share;

  // Each run is drawn from its first bucket's start to its last bucket's end,
  // with a point at every bucket's middle.
  const shownBands = BRISTOL_BANDS.filter((band) => !hidden.has(band.key));
  const areas = runs(buckets).map((run) => {
    // Per point, the top of each shown band, stacked from the baseline.
    const pts = run.map((b) => {
      const split = bandSplit(b.shares);
      let top = 0;
      return { x: x((b.startMs + b.endMs) / 2), tops: shownBands.map((band) => (top += split[band.key])) };
    });
    const line = [{ ...pts[0], x: x(run[0].startMs) }, ...pts, { ...pts[pts.length - 1], x: x(run[run.length - 1].endMs) }];
    const edge = (i: number) => line.map((p) => ({ x: p.x, y: y(i < 0 ? 0 : p.tops[i]) }));
    const curve = (e: { x: number; y: number }[]) => `M${e[0].x},${e[0].y}${curveThrough(e)}`;
    return {
      key: run[0].start,
      bands: shownBands.map((band, i) => {
        const upper = edge(i);
        const lower = edge(i - 1).reverse();
        return { key: band.key, color: band.color, d: `${curve(upper)}L${lower[0].x},${lower[0].y}${curveThrough(lower)}Z` };
      }),
      // The top of the bottom band gets a crisp line, so the hero reads off the scale.
      line: curve(edge(0)),
      lineColor: BRISTOL_BAND_LINE[shownBands[0].key],
    };
  });

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect) return;
    const t = minMs + ((e.clientX - rect.left) / rect.width) * span;
    let best: BristolBucket | null = null;
    for (const b of buckets) {
      if (!best || Math.abs((b.startMs + b.endMs) / 2 - t) < Math.abs((best.startMs + best.endMs) / 2 - t)) best = b;
    }
    setPicked(best);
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
          aria-label="Hard, normal and loose share of readings over time"
        >
          <svg className="absolute inset-0 size-full" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
            {areas.map((a) => (
              <g key={a.key}>
                {a.bands.map((band) => (
                  <path key={band.key} d={band.d} fill={band.color} />
                ))}
                <path d={a.line} fill="none" stroke={a.lineColor} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
          {Y_TICKS.slice(1, -1).map((t) => (
            <span key={t} className="absolute inset-x-0 border-t" style={{ bottom: `${t}%`, borderColor: "var(--gridline)" }} aria-hidden="true" />
          ))}
          {picked && (
            <span
              className="absolute inset-y-0 w-px -translate-x-1/2"
              style={{ left: `${pct((picked.startMs + picked.endMs) / 2)}%`, background: "var(--text-secondary)" }}
              aria-hidden="true"
            />
          )}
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

/** The normal / loose / hard key; tapping a band hides or shows it. */
export function BristolBandKey({ hidden, onToggle }: { hidden: ReadonlySet<BristolBandKey>; onToggle: (band: BristolBandKey) => void }) {
  const items = BRISTOL_BANDS.map((b) => ({ key: b.key, label: `${b.label} ${b.from + 1}–${b.to}`, color: BRISTOL_BAND_LINE[b.key] }));
  return <ToggleKey items={items} hidden={hidden} onToggle={onToggle} />;
}
