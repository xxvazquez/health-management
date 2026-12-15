"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { useLabs } from "@/lib/useLabs";
import { useVitals } from "@/lib/useVitals";
import { usePreferences } from "@/lib/usePreferences";
import { labName } from "@/lib/labNames";
import { outOfRangeLabs, type OutOfRangeLab } from "@/lib/aggregations/labs";
import { recentBpFlag, weightGoalFlag } from "@/lib/aggregations/vitals";
import { daysBetween } from "@/lib/aggregations/common";
import { fmtNum } from "@/components/doctors/LabsOverview";
import { optimalStatusColor } from "@/components/doctors/labStatus";
import { formatShortDate, toLocalDateInput } from "@/components/doctors/shared";
import { markerHref, vitalsHref } from "@/lib/healthLinks";
import { ChevronIcon } from "@/components/ui/icons";
import { TrendCaption } from "@/components/analytics/TrendList";

/** Out-of-range lab markers shown before "N more". */
const LAB_COUNT = 2;

/** "today", "12 days ago", "7 months ago" — how old a measurement is. */
function age(date: string, today: string): string {
  const days = daysBetween(date, today);
  if (days <= 0) return "today";
  if (days < 31) return days === 1 ? "yesterday" : `${days} days ago`;
  const months = Math.max(1, Math.round(days / 30.44));
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

function rangeText(lab: OutOfRangeLab): string {
  const label = lab.basis === "optimal" ? "Optimal" : "Range";
  if (lab.low != null && lab.high != null) return `${label} ${fmtNum(lab.low)}–${fmtNum(lab.high)}`;
  if (lab.high != null) return `${label} ≤ ${fmtNum(lab.high)}`;
  return `${label} ≥ ${fmtNum(lab.low!)}`;
}

/** What Highlights shows from Health: the last blood test's results
 * furthest outside their range (within a year), plus one recent vital —
 * blood pressure averaging Low or Stage 1+, else a weight outside the
 * user's own goal. Null while loading or when nothing qualifies. */
export function useHealthFlags(today: string) {
  const rawLabs = useLabs();
  const vitals = useVitals();
  const { prefs } = usePreferences();
  const lang = prefs.labNameLanguage === "en" ? "en" : "pl";
  const labsReady = !rawLabs.loading && !rawLabs.error;
  const vitalsReady = !vitals.loading && !vitals.error;
  const markers = rawLabs.markers.data;
  const bpData = vitals.bp.data;
  const weightData = vitals.weight.data;
  const goal = vitals.weight.target;

  return useMemo(() => {
    const labs = labsReady ? outOfRangeLabs(markers.map((m) => ({ ...m, name: labName(m.name, lang) })), today) : null;
    const bp = vitalsReady ? recentBpFlag(bpData.map((r) => ({ date: toLocalDateInput(r.measuredAt), systolic: r.systolic, diastolic: r.diastolic })), today) : null;
    const weight =
      vitalsReady && !bp ? weightGoalFlag(weightData.map((r) => ({ date: toLocalDateInput(r.measuredAt), kg: r.kg })), goal, today) : null;
    return labs || bp || weight ? { labs, bp, weight } : null;
  }, [labsReady, vitalsReady, markers, lang, bpData, weightData, goal, today]);
}

export type HealthFlags = NonNullable<ReturnType<typeof useHealthFlags>>;

function Row({ href, name, detail, value, unit, status, statusColor, valueColor }: {
  href: string;
  name: string;
  detail: ReactNode;
  value: string;
  unit?: string | null;
  status: string;
  statusColor: string;
  valueColor: string;
}) {
  return (
    <Link href={href} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2.5 text-left">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm" style={{ color: "var(--text-primary)" }}>
          {name}
        </span>
        <span className="text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
          {detail}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className="text-sm tabular-nums">
          <span className="font-semibold" style={{ color: valueColor }}>
            {value}
          </span>
          {unit && (
            <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {" "}
              {unit}
            </span>
          )}
        </span>
        <span className="text-xs" style={{ color: statusColor }}>
          {status}
        </span>
      </span>
      <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
        <ChevronIcon dir="right" size={14} />
      </span>
    </Link>
  );
}

/** The Highlights "Health" card: each row opens its Health detail and
 * carries the date it was measured, so an older result never reads as now. */
export function HealthResultsCard({ flags, today }: { flags: HealthFlags; today: string }) {
  const { labs, bp, weight } = flags;
  const rows: ReactNode[] = [];
  if (labs) {
    const when = `${formatShortDate(labs.date)} · ${age(labs.date, today)}`;
    for (const lab of labs.items.slice(0, LAB_COUNT)) {
      const color = optimalStatusColor(lab.status);
      rows.push(
        <Row
          key={lab.marker.id}
          href={markerHref(lab.marker.id)}
          name={lab.marker.name}
          detail={
            <>
              {rangeText(lab)} · <span className="whitespace-nowrap">{when}</span>
            </>
          }
          value={fmtNum(lab.value)}
          unit={lab.marker.unit}
          status={lab.status === "high" ? "High" : "Low"}
          statusColor={color}
          valueColor={color}
        />,
      );
    }
  }
  if (bp) {
    const span = bp.first === bp.last ? formatShortDate(bp.last) : `${formatShortDate(bp.first)} – ${formatShortDate(bp.last)}`;
    rows.push(
      <Row
        key="bp"
        href={vitalsHref("bp")}
        name="Blood pressure"
        detail={`Average of ${bp.count} readings · ${span}`}
        value={`${bp.systolic}/${bp.diastolic}`}
        unit="mmHg"
        status={bp.category.label}
        statusColor={bp.category.color}
        valueColor={bp.category.color}
      />,
    );
  } else if (weight) {
    rows.push(
      <Row
        key="weight"
        href={vitalsHref("weight")}
        name="Weight"
        detail={`Your goal ${weight.goal.lowKg}–${weight.goal.highKg} kg · ${formatShortDate(weight.date)}`}
        value={fmtNum(weight.kg)}
        unit="kg"
        status={weight.direction === "below" ? "Below your goal" : "Above your goal"}
        statusColor="var(--text-secondary)"
        valueColor="var(--text-primary)"
      />,
    );
  }
  const more = labs ? labs.items.length - LAB_COUNT : 0;

  return (
    <section className="flex flex-col gap-1.5">
      <TrendCaption>Health</TrendCaption>
      <div className="inset-rows grouped-card [--row-inset:0.875rem]">
        {rows}
        {more > 0 && (
          <Link href="/medical" className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm" style={{ color: "var(--text-primary)" }}>
            <span className="flex-1">{more} more outside the range</span>
            <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
              <ChevronIcon dir="right" size={14} />
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}
