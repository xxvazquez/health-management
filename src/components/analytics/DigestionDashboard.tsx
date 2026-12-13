"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useData } from "@/lib/DataContext";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { ChevronIcon } from "@/components/ui/icons";
import { TrendsActions } from "@/components/analytics/TrendsActions";
import { ShowAllRow, TrendCaption, TrendGroup, TrendRow } from "@/components/analytics/TrendList";
import { DEFAULT_PRESETS, DateRangeFilter, describeDateRange } from "@/components/ui/DateRangeFilter";
import {
  BristolBandChart,
  BristolBandKey,
  BristolMixChart,
  BristolTypeChart,
  BristolTypeChartKey,
  BristolTypeKey,
  MIN_MOVEMENTS,
  bandTrendSize,
  bristolBuckets,
  commonestType,
  heroBand,
  BRISTOL_BANDS,
  type BristolBandKey as BristolBandKeyName,
  type BristolBucket,
  type BristolTypeLayer,
} from "@/components/charts/BristolMixChart";
import { toMs } from "@/components/charts/timeAxis";
import { TrendHeadline } from "@/components/charts/TrendCard";
import { DEFAULT_RANGE_DAYS, useDateRangeFilter } from "@/lib/useDateRangeFilter";
import { usePreferences } from "@/lib/usePreferences";
import { useCheckIns } from "@/lib/useCheckIns";
import { addDaysToDate, daysBetween, filterByDateRange, todayLocalISODate, type DateRange } from "@/lib/aggregations/common";
import { cyclePhaseByDate, groupIntoPeriodRuns, type CyclePhase } from "@/lib/aggregations/cycle";
import { generateTopPatterns, patternLinkKey, type AssociationResult } from "@/lib/aggregations/patterns";
import {
  averageTimeOnToiletMinutes,
  bandShares,
  movementType,
  bandSharesByPhase,
  bandSplit,
  typeShares,
  digestiveSymptomDays,
  digestiveSymptomDetail,
  digestiveSymptomStats,
  hygieneDistribution,
  movementSummary,
  previousRange,
  stoolAmountDistribution,
  stoolColorDistribution,
  stoolRegularity,
  stoolSizeDistribution,
  usualStoolTime,
  withMovementStats,
  type SymptomDaysCount,
  type BandSplit,
} from "@/lib/aggregations/digestion";

const ACCENT = "var(--series-indigo)";
const SYMPTOM_COLOR = ACCENT;
const SYMPTOMS_SHOWN = 4;
const MOVEMENT_ROWS_SHOWN = 3;


const PHASES: readonly CyclePhase[] = ["Menstrual", "Follicular", "Ovulation", "Luteal"];

/** "Last 30 days", "All time" or "3 Sept – 1 Oct" — the caption suffix. */
function rangeText(span: DateRange, range: DateRange): string {
  const label = describeDateRange(DEFAULT_PRESETS, span, range);
  return /^\d/.test(label) ? `Last ${label}` : label;
}

/** "was 12 of 30", green when there were fewer symptom days than before, red when more. */
function changeDetail(now: SymptomDaysCount, before: SymptomDaysCount): { detail?: string; detailColor?: string } {
  if (before.trackedDays === 0 || now.trackedDays === 0) return {};
  // Less than a day's difference, scaled to this period's logged days, is no change.
  const diff = now.days - (before.days / before.trackedDays) * now.trackedDays;
  return {
    detail: `was ${before.days} of ${before.trackedDays}`,
    detailColor: diff <= -1 ? "var(--status-good)" : diff >= 1 ? "var(--status-critical)" : undefined,
  };
}

function dayLabel(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDaysToDate(today, -1)) return "Yesterday";
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric" });
}

/** "Brown", or "Mostly brown" when it isn't every time. */
function mostly(entry: { label: string; sharePct: number }): string {
  return entry.sharePct >= 100 ? entry.label : `Mostly ${entry.label.toLowerCase()}`;
}

function oneDecimal(n: number): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

/** A copy of `set` with `key` added or removed. */
function toggled<K>(set: ReadonlySet<K>, key: K): ReadonlySet<K> {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
}

function bandWord(type: number): string {
  return type <= 2 ? "Hard" : type <= 4 ? "Normal" : "Loose";
}

/** "Week of 3 Nov", "November 2026 · so far" for the one still under way. */
function bucketLabel(b: BristolBucket, today: string): string {
  const base =
    b.kind === "day"
      ? dayLabel(b.start, today)
      : b.kind === "week"
        ? `Week of ${dayLabel(b.start, today)}`
        : new Date(`${b.start}T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  if (b.complete) return base;
  return b.startMs <= toMs(today) && toMs(today) < b.endMs ? `${base} · so far` : `${base} · partial`;
}

const THIN_NOTE = "Too few movements to read much into";

/** "More often loose the day after Coffee" / "Less often hard in the luteal phase". */
function stoolLinkText(link: AssociationResult): string {
  const more = link.diffPct > 0 ? "More" : "Less";
  const kind = link.outcomeLabel === "Hard stool" ? "hard" : "loose";
  if (link.causeLabel.endsWith(" phase")) return `${more} often ${kind} in the ${link.causeLabel.toLowerCase()}`;
  const when = link.lagDays === 0 ? "the same day as" : link.lagDays === 1 ? "the day after" : `${link.lagDays} days after`;
  return `${more} often ${kind} ${when} ${link.causeLabel}`;
}

/** A cycle phase's split as one bar — normal, loose, hard from the left in
 * the Bristol colours — with a line at the all-phases normal share, so a
 * phase that runs more or less normal than usual shows at a glance. */
function PhaseRow({ phase, split, baseline, detail }: { phase: string; split: BandSplit; baseline: number; detail: string }) {
  return (
    <div className="flex min-h-11 flex-col justify-center px-3.5 py-2.5">
      <span className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
          {phase}
        </span>
        <span className="shrink-0 text-sm tabular-nums" style={{ color: "var(--text-secondary)" }}>
          {split.normal}% normal
        </span>
      </span>
      <span className="block text-xs" style={{ color: "var(--text-secondary)" }}>
        {detail}
      </span>
      <span className="relative mt-2 block" role="img" aria-label={`Normal ${split.normal}%, loose ${split.loose}%, hard ${split.hard}%`}>
        <span className="flex h-2 overflow-hidden rounded-full">
          {BRISTOL_BANDS.map((b) => (split[b.key] > 0 ? <span key={b.key} style={{ width: `${split[b.key]}%`, background: b.color }} /> : null))}
        </span>
        <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full" style={{ left: `${baseline}%`, background: "var(--text-primary)" }} aria-hidden="true" />
      </span>
    </div>
  );
}

function HealthCard({ caption, children }: { caption: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <TrendCaption>{caption}</TrendCaption>
      <div className="rounded-xl border px-3.5 py-3" style={{ borderColor: "var(--border-hairline)", background: "var(--surface-1)" }}>
        {children}
      </div>
    </section>
  );
}

export function DigestionDashboard() {
  const { status, events, stoolLogs, periodLogs } = useData();
  // The range covers stool history as well as tracked items, which start later.
  const dated = useMemo(() => [...events, ...stoolLogs], [events, stoolLogs]);
  const { span, range, setRange } = useDateRangeFilter(dated, DEFAULT_RANGE_DAYS);
  const filtered = useMemo(() => filterByDateRange(events, range ?? undefined), [events, range]);
  const { checkIns: allCheckIns, loading: checkInsLoading, error: checkInsError } = useCheckIns();
  const checkIns = useMemo(() => (checkInsLoading || checkInsError ? [] : allCheckIns), [allCheckIns, checkInsLoading, checkInsError]);
  const { prefs } = usePreferences();
  const hiddenLinks = prefs.hiddenPatternLinks;
  const [openSymptom, setOpenSymptom] = useState<string | null>(null);
  const [showAllSymptoms, setShowAllSymptoms] = useState(false);
  const [showAllMovement, setShowAllMovement] = useState(false);

  // A symptom opens as its own screen with a history entry, so Back and the
  // edge swipe return to the overview.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => setOpenSymptom(e.state?.digestionSymptom ?? null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  function openDetail(item: string) {
    window.history.pushState({ ...window.history.state, digestionSymptom: item }, "");
    setOpenSymptom(item);
    window.scrollTo(0, 0);
  }

  const today = todayLocalISODate();
  const rangeStools = useMemo(() => filterByDateRange(stoolLogs, range ?? undefined), [stoolLogs, range]);
  const firstStool = useMemo(() => stoolLogs.reduce<string | null>((min, s) => (min === null || s.date < min ? s.date : min), null), [stoolLogs]);
  // The period before is compared only when logging already covered all of it.
  const beforeStools = useMemo(
    () => (range && firstStool && firstStool <= previousRange(range).start ? filterByDateRange(stoolLogs, previousRange(range)) : null),
    [stoolLogs, range, firstStool],
  );
  const mix = useMemo(() => (range ? bristolBuckets(stoolLogs, range.start, range.end) : []), [stoolLogs, range]);
  const rangeTotal = useMemo(() => typeShares(rangeStools), [rangeStools]);
  const bandTrend = useMemo(() => (range ? bristolBuckets(stoolLogs, range.start, range.end, bandTrendSize(range.start, range.end)) : []), [stoolLogs, range]);
  const [scrub, setScrub] = useState<BristolBucket | null>(null);
  const [bandScrub, setBandScrub] = useState<BristolBucket | null>(null);
  const [typeScrub, setTypeScrub] = useState<BristolBucket | null>(null);
  const [hiddenLayers, setHiddenLayers] = useState<ReadonlySet<BristolTypeLayer>>(new Set());
  const [hiddenTypes, setHiddenTypes] = useState<ReadonlySet<number>>(new Set());
  const [hiddenBands, setHiddenBands] = useState<ReadonlySet<BristolBandKeyName>>(new Set());
  const hero = heroBand(hiddenBands);
  const movements = useMemo(() => (range ? movementSummary(stoolLogs, range) : null), [stoolLogs, range]);
  const movementsBefore = useMemo(() => (range && beforeStools ? movementSummary(stoolLogs, previousRange(range)) : null), [stoolLogs, range, beforeStools]);
  const regularity = useMemo(() => (range ? stoolRegularity(stoolLogs, range, today) : null), [stoolLogs, range, today]);
  const usualTime = useMemo(() => usualStoolTime(rangeStools), [rangeStools]);
  const phaseByDate = useMemo(() => cyclePhaseByDate(groupIntoPeriodRuns(periodLogs)), [periodLogs]);
  const byPhase = useMemo(() => bandSharesByPhase(rangeStools, phaseByDate, PHASES), [rangeStools, phaseByDate]);
  // The yardstick for each phase: all movements on days with a known phase.
  const phaseBaseline = useMemo(() => bandShares(rangeStools.filter((s) => phaseByDate.has(s.date))), [rangeStools, phaseByDate]);
  const hidden = useMemo(() => new Set((hiddenLinks ?? []).map((l) => patternLinkKey(l.symptom, l.trigger))), [hiddenLinks]);
  // Links need the whole history, as on Patterns, so they ignore the range.
  const links = useMemo(
    () => generateTopPatterns(events, hidden, periodLogs, checkIns, stoolLogs).filter((l) => l.outcomeLabel === "Hard stool" || l.outcomeLabel === "Loose stool"),
    [events, hidden, periodLogs, checkIns, stoolLogs],
  );
  const symptomDays = useMemo(() => (range ? digestiveSymptomDays(events, range) : null), [events, range]);
  const symptoms = useMemo(() => digestiveSymptomStats(filtered).filter((s) => s.daysCompleted > 0).sort((a, b) => b.daysCompleted - a.daysCompleted || a.item.localeCompare(b.item)), [filtered]);
  const withMovement = useMemo(() => withMovementStats(rangeStools), [rangeStools]);
  const colour = useMemo(() => stoolColorDistribution(rangeStools)[0], [rangeStools]);
  const size = useMemo(() => stoolSizeDistribution(rangeStools)[0], [rangeStools]);
  const amount = useMemo(() => stoolAmountDistribution(rangeStools)[0], [rangeStools]);
  const hygiene = useMemo(() => hygieneDistribution(rangeStools)[0], [rangeStools]);
  const toiletMinutes = useMemo(() => averageTimeOnToiletMinutes(rangeStools), [rangeStools]);
  const detail = useMemo(() => (openSymptom && range ? digestiveSymptomDetail(events, openSymptom, range) : null), [events, openSymptom, range]);

  if (status === "loading") return <PageSkeleton />;
  if (status === "empty") return <EmptyState />;
  if (!span || !range) return null;

  const when = rangeText(span, range);
  const filter = (
    <TrendsActions>
      <DateRangeFilter span={span} value={range} onChange={setRange} accent={ACCENT} />
    </TrendsActions>
  );

  if (openSymptom && detail) {
    const maxBar = Math.max(...detail.bars.map((b) => b.value ?? 0), 0);
    const change = changeDetail(detail.now, detail.before);
    return (
      <div className="flex max-w-2xl flex-col gap-4">
        {filter}
        <div>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="-ml-1 flex min-h-11 items-center gap-0.5 text-sm font-medium"
            style={{ color: "var(--ui-accent)" }}
          >
            <ChevronIcon dir="left" size={16} />
            Digestion
          </button>
          <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            {openSymptom}
          </h2>
        </div>
        <HealthCard caption={when}>
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl leading-tight font-semibold tabular-nums" style={{ color: "var(--text-primary)" }}>
              {detail.now.days}
            </span>
            <span className="text-sm" style={{ color: "var(--text-secondary)" }}>
              {detail.now.days === 1 ? "day" : "days"} of {detail.now.trackedDays}
            </span>
          </p>
          {change.detail && (
            <p className="text-xs" style={{ color: change.detailColor ?? "var(--text-secondary)" }}>
              {change.detail} the previous {daysBetween(range.start, range.end) + 1} days
            </p>
          )}
          <div className="mt-3 flex h-16 items-end gap-px" role="img" aria-label={`${openSymptom} on ${detail.now.days} of ${detail.now.trackedDays} days`}>
            {detail.bars.map((b) => (
              <span
                key={b.date}
                className="min-w-0 flex-1 rounded-[1px]"
                style={
                  b.value === null
                    ? { height: 0 }
                    : b.value > 0
                      ? { height: `${Math.max(20, (b.value / (maxBar || 1)) * 100)}%`, background: SYMPTOM_COLOR }
                      : { height: 3, background: "var(--gridline)" }
                }
              />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
            <span>{dayLabel(range.start, today)}</span>
            <span>{dayLabel(range.end, today)}</span>
          </div>
        </HealthCard>
        <TrendGroup>
          <TrendRow label="Most often" value={detail.mostOften ?? "—"} />
          <TrendRow
            label="Last"
            value={
              detail.last
                ? `${dayLabel(detail.last.date, today)}${detail.last.at ? `, ${new Date(detail.last.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}` : ""}`
                : "—"
            }
          />
        </TrendGroup>
      </div>
    );
  }

  const shownSymptoms = showAllSymptoms ? symptoms : symptoms.slice(0, SYMPTOMS_SHOWN);
  const shownMovement = showAllMovement ? withMovement : withMovement.slice(0, MOVEMENT_ROWS_SHOWN);
  const trackedDays = symptomDays?.now.trackedDays ?? 0;
  const symptomChange = symptomDays ? changeDetail(symptomDays.now, symptomDays.before) : {};
  const details = [
    colour && { label: "Colour", value: mostly(colour) },
    size && { label: "Size", value: mostly(size) },
    amount && { label: "Amount", value: mostly(amount) },
    hygiene && { label: "Hygiene", value: mostly(hygiene) },
    toiletMinutes !== null && { label: "Time on the toilet", value: `${Math.round(toiletMinutes)} min average` },
  ].filter((d): d is { label: string; value: string } => !!d);

  const bandShown = bandScrub ?? rangeTotal;
  const bandNow = bandSplit(bandShown.shares);
  const bandOthers = BRISTOL_BANDS.filter((b) => b.key !== hero.key && !hiddenBands.has(b.key))
    .map((b) => `${b.label} ${bandNow[b.key]}%`)
    .join(" · ");
  const bandThin = bandTrend.some((b) => b.thin);
  // The whole range's usual type: the median movement, as per period.
  const usualType = (() => {
    const types = rangeStools
      .map((s) => movementType(s.bristolScores))
      .filter((t): t is number => t !== null)
      .sort((x, y) => x - y);
    const half = (types.length - 1) / 2;
    return types.length ? movementType([types[Math.floor(half)], types[Math.ceil(half)]]) : null;
  })();
  const typeShown = scrub ?? rangeTotal;
  const common = commonestType(typeShown.shares, hiddenTypes);
  const typeThin = mix.some((b) => b.thin);
  const count = (n: number) => `${n} ${n === 1 ? "movement" : "movements"}`;
  const perDayBefore = movementsBefore?.perDay ?? null;

  return (
    <div className="flex flex-col gap-4">
      {filter}

      <HealthCard caption={`Consistency · ${when}`}>
        {rangeTotal.movements > 0 ? (
          <>
            <TrendHeadline
              caption={bandScrub ? bucketLabel(bandScrub, today) : `${count(rangeTotal.movements)}`}
              value={`${bandNow[hero.key]}%`}
              unit={hero.label.toLowerCase() + (bandScrub ? ` · ${count(bandScrub.movements)}` : "")}
              detail={bandScrub?.thin ? THIN_NOTE : bandOthers || undefined}
            />
            {bandTrend.length >= 2 && (
              <div className="mt-3">
                <BristolBandChart
                  buckets={bandTrend}
                  start={range.start}
                  end={range.end}
                  hidden={hiddenBands}
                  periodLabel={(b) => bucketLabel(b, today)}
                  onScrub={setBandScrub}
                />
              </div>
            )}
            <div className="mt-1 flex flex-col gap-1">
              <BristolBandKey hidden={hiddenBands} onToggle={(b) => setHiddenBands((h) => toggled(h, b))} />
              {bandThin && (
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Gaps: fewer than {MIN_MOVEMENTS[bandTrend[0].kind]} movements that {bandTrend[0].kind}.
                </p>
              )}
            </div>
          </>
        ) : (
          <p className="py-6 text-center text-sm" style={{ color: "var(--text-muted)" }}>
            No bowel movements logged in this range.
          </p>
        )}
      </HealthCard>

      {usualType !== null && bandTrend.length >= 2 && (
        <HealthCard caption={`Bristol type · ${when}`}>
          <TrendHeadline
            caption={typeScrub ? bucketLabel(typeScrub, today) : "Usually"}
            value={`Type ${typeScrub ? typeScrub.usual : usualType}`}
            unit={`${bandWord(typeScrub ? typeScrub.usual : usualType)} · ${count(typeScrub ? typeScrub.movements : rangeTotal.movements)}`}
            detail={typeScrub?.thin ? THIN_NOTE : undefined}
          />
          <div className="mt-3">
            <BristolTypeChart stoolLogs={rangeStools} buckets={bandTrend} hidden={hiddenLayers} start={range.start} end={range.end} periodLabel={(b) => bucketLabel(b, today)} onScrub={setTypeScrub} />
          </div>
          <div className="mt-1">
            <BristolTypeChartKey hidden={hiddenLayers} onToggle={(l) => setHiddenLayers((h) => toggled(h, l))} />
          </div>
        </HealthCard>
      )}

      {rangeTotal.movements > 0 && (
        <HealthCard caption={`Bristol types · by ${mix[0]?.kind ?? "day"}`}>
          <TrendHeadline
            caption={scrub ? bucketLabel(scrub, today) : "Most often"}
            value={common ? `Type ${common.type}` : "—"}
            unit={common ? `${bandWord(common.type)} · ${Math.round(common.pct)}% of ${count(typeShown.movements)}` : undefined}
            detail={scrub?.thin ? THIN_NOTE : undefined}
          />
          <div className="mt-3">
            <BristolMixChart buckets={mix} start={range.start} end={range.end} hidden={hiddenTypes} periodLabel={(b) => bucketLabel(b, today)} onScrub={setScrub} />
          </div>
          <div className="mt-1 flex flex-col gap-1">
            <BristolTypeKey hidden={hiddenTypes} onToggle={(t) => setHiddenTypes((h) => toggled(h, t))} />
            {typeThin && (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Faded: fewer than {MIN_MOVEMENTS[mix[0].kind]} movements that {mix[0].kind}.
              </p>
            )}
          </div>
        </HealthCard>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          {regularity && regularity.days > 0 && movements && (
            <TrendGroup caption="Regularity">
              <TrendRow
                label="Movements a day"
                sublabel={perDayBefore !== null ? `was ${oneDecimal(perDayBefore)} before` : undefined}
                value={movements.perDay !== null ? oneDecimal(movements.perDay) : "—"}
              />
              <TrendRow label="Days without one" value={`${regularity.daysWithout} of ${regularity.days}`} />
              {regularity.longestGap && regularity.longestGap.days > 1 && (
                <TrendRow
                  label="Longest gap"
                  sublabel={`${dayLabel(regularity.longestGap.start, today)} – ${dayLabel(regularity.longestGap.end, today)}`}
                  value={`${regularity.longestGap.days} days`}
                />
              )}
              {usualTime && <TrendRow label="Usually" value={`${usualTime.label} · ${Math.round(usualTime.sharePct)}%`} />}
            </TrendGroup>
          )}

          {byPhase.length >= 2 && (
            <TrendGroup caption="By cycle phase" note={`The line marks your ${phaseBaseline.normal}% normal across all phases.`}>
              {byPhase.map((p) => {
                const diff = p.normal - phaseBaseline.normal;
                return (
                  <PhaseRow
                    key={p.phase}
                    phase={p.phase}
                    split={p}
                    baseline={phaseBaseline.normal}
                    detail={`${count(p.movements)} · ${Math.abs(diff) < 3 ? "about usual" : `${diff > 0 ? "more" : "less"} normal than usual`}`}
                  />
                );
              })}
            </TrendGroup>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <TrendGroup caption="Linked to hard or loose stools" note={links.length > 0 ? "From all your history, tested for chance." : undefined}>
            {links.length > 0 ? (
              links.map((l) => (
                <TrendRow
                  key={patternLinkKey(l.outcomeLabel, l.causeLabel)}
                  label={stoolLinkText(l)}
                  value={`${Math.round(l.withPct)}% vs ${Math.round(l.withoutPct)}%`}
                />
              ))
            ) : (
              <TrendRow label="Nothing stands out yet" />
            )}
          </TrendGroup>

          {withMovement.length > 0 && (
            <TrendGroup caption="With bowel movements">
              {shownMovement.map((m) => (
                <TrendRow
                  key={m.label}
                  label={m.label}
                  sublabel={m.mostlyWith ? `Mostly with ${m.mostlyWith.band} stools (${m.mostlyWith.pct}%)` : undefined}
                  value={`${Math.round((m.count / m.total) * 100)}%`}
                />
              ))}
              {withMovement.length > MOVEMENT_ROWS_SHOWN && <ShowAllRow total={withMovement.length} expanded={showAllMovement} onToggle={() => setShowAllMovement((v) => !v)} />}
            </TrendGroup>
          )}

          {symptomDays && (
            <TrendGroup caption={`Digestive symptoms · ${when}`}>
              <TrendRow
                label="Days with symptoms"
                sublabel={symptomChange.detail && <span style={{ color: symptomChange.detailColor }}>{symptomChange.detail} before</span>}
                value={trackedDays > 0 ? `${symptomDays.now.days} of ${trackedDays}` : "—"}
              />
              {shownSymptoms.map((s) => (
                <TrendRow
                  key={s.item}
                  label={s.item}
                  value={`${s.daysCompleted} ${s.daysCompleted === 1 ? "day" : "days"}`}
                  bar={{ pct: trackedDays > 0 ? (s.daysCompleted / trackedDays) * 100 : 0, color: SYMPTOM_COLOR }}
                  onClick={() => openDetail(s.item)}
                />
              ))}
              {symptoms.length > SYMPTOMS_SHOWN && <ShowAllRow total={symptoms.length} expanded={showAllSymptoms} onToggle={() => setShowAllSymptoms((v) => !v)} />}
            </TrendGroup>
          )}

          {details.length > 0 && (
            <TrendGroup caption="Usually">
              {details.map((d) => (
                <TrendRow key={d.label} label={d.label} value={d.value} />
              ))}
            </TrendGroup>
          )}
        </div>
      </div>
    </div>
  );
}
