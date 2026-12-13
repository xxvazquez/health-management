"use client";

import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DAY, toMs, tooltipDate, windowAxis } from "./timeAxis";

/**
 * A rolling average Bristol type across the selected window: a straight line
 * over the 1–7 scale with the normal 3–4 band shaded green, so drifting
 * harder or looser reads at a glance. Gaps where nothing was logged.
 */
export function BristolTrendChart({
  data,
  start,
  end,
  color,
  height = 180,
}: {
  data: { date: string; value: number | null }[];
  start: string;
  end: string;
  color: string;
  height?: number;
}) {
  const rows = data.map((d) => ({ t: toMs(d.date) + DAY / 2, value: d.value }));
  const minMs = toMs(start);
  const maxMs = toMs(end) + DAY;
  const axis = windowAxis(minMs, maxMs);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: 4 }}>
        <ReferenceArea y1={2.5} y2={4.5} fill="var(--band-good)" fillOpacity={1} strokeOpacity={0} />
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
          domain={[1, 7]}
          ticks={[1, 2, 3, 4, 5, 6, 7]}
          tickLine={false}
          axisLine={false}
          tick={{ fill: "var(--text-muted)", fontSize: 12 }}
          width={24}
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
          labelFormatter={(t) => tooltipDate(Number(t))}
          formatter={(v) => [`Type ${v}`, "Average"]}
        />
        <Line type="linear" dataKey="value" stroke={color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} connectNulls={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
