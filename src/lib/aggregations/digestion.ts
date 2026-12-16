import type { CanonicalEvent, RawStoolLog } from "@/lib/types";
import { addDaysToDate, daysBetween, listDatesBetween, pct, round1, symptomTrackedDates, type DateRange } from "./common";
import { computeItemStatsForFilter, type ItemStats } from "./itemStats";

/**
 * Dates any bowel movement was logged — "we know the outcome that day" for
 * cross-domain Bristol comparisons. Deliberately every entry, not just a
 * specific type's own dates: using a single type's occurred-dates as its
 * own tracked-set would make tracked ≈ occurred by construction and
 * collapse the comparison toward 0 regardless of the real signal.
 */
export function bristolAssessedDates(stoolLogs: RawStoolLog[]): Set<string> {
  return new Set(stoolLogs.map((s) => s.date));
}

/** A movement's one Bristol type: the average of the types logged for
 * it, a half rounded toward normal (1 and 4 → 3, 4 and 5 → 4), or null
 * with none. */
export function movementType(scores: readonly number[]): number | null {
  const valid = scores.filter((sc) => sc >= 1 && sc <= 7);
  if (valid.length === 0) return null;
  const avg = valid.reduce((n, v) => n + v, 0) / valid.length;
  return avg < 3.5 ? Math.floor(avg + 0.5) : Math.ceil(avg - 0.5);
}

/** Dates with a bowel movement whose type (`movementType`) is one of
 * `types` — the building block for any Bristol comparison. */
export function bristolTypeDates(stoolLogs: RawStoolLog[], types: readonly number[]): Set<string> {
  const wanted = new Set(types);
  return new Set(stoolLogs.filter((s) => wanted.has(movementType(s.bristolScores) ?? 0)).map((s) => s.date));
}

interface StoolDistributionEntry {
  label: string;
  count: number;
  sharePct: number;
}

/** How often each value was logged, as a share of the entries with any set. */
function fieldDistribution(stoolLogs: RawStoolLog[], field: (s: RawStoolLog) => (string | null)[]): StoolDistributionEntry[] {
  const perEntry = stoolLogs.map((s) => field(s).filter((v): v is string => v != null)).filter((values) => values.length > 0);
  const total = perEntry.length;
  if (total === 0) return [];
  const counts = new Map<string, number>();
  for (const v of perEntry.flat()) counts.set(v, (counts.get(v) ?? 0) + 1);
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count, sharePct: pct(count, total) }))
    .sort((a, b) => b.count - a.count);
}

/** Distribution of logged stool color, entries with no color set excluded. */
export function stoolColorDistribution(stoolLogs: RawStoolLog[]): StoolDistributionEntry[] {
  return fieldDistribution(stoolLogs, (s) => [s.color]);
}

export function stoolSizeDistribution(stoolLogs: RawStoolLog[]): StoolDistributionEntry[] {
  return fieldDistribution(stoolLogs, (s) => [s.size]);
}

export function stoolAmountDistribution(stoolLogs: RawStoolLog[]): StoolDistributionEntry[] {
  return fieldDistribution(stoolLogs, (s) => [s.amount, s.pieceAmount]);
}

interface Regularity {
  /** Days counted: from the first movement ever logged, today left out until it has one. */
  days: number;
  /** Of those, days with no bowel movement. */
  daysWithout: number;
  /** The longest run of days without one. */
  longestGap: { days: number; start: string; end: string } | null;
}

/** Days without a bowel movement in `range`. No row means none that day. */
export function stoolRegularity(stoolLogs: RawStoolLog[], range: DateRange, today: string): Regularity {
  const logged = new Set(stoolLogs.map((s) => s.date));
  const first = stoolLogs.reduce<string | null>((min, s) => (min === null || s.date < min ? s.date : min), null);
  if (!first || first > range.end) return { days: 0, daysWithout: 0, longestGap: null };
  const start = first > range.start ? first : range.start;
  let end = range.end > today ? today : range.end;
  if (end === today && !logged.has(today)) end = addDaysToDate(today, -1);
  let days = 0;
  let daysWithout = 0;
  let runStart = "";
  let runDays = 0;
  let longestGap: Regularity["longestGap"] = null;
  for (const d of listDatesBetween(start, end)) {
    days++;
    if (logged.has(d)) {
      runDays = 0;
      continue;
    }
    daysWithout++;
    if (runDays === 0) runStart = d;
    runDays++;
    if (!longestGap || runDays > longestGap.days) longestGap = { days: runDays, start: runStart, end: d };
  }
  return { days, daysWithout, longestGap };
}

/** The time of day most movements were logged at, and its share. */
export function usualStoolTime(stoolLogs: RawStoolLog[]): { label: TimeOfDay; sharePct: number } | null {
  const counts = new Map<TimeOfDay, number>();
  let total = 0;
  for (const s of stoolLogs) {
    const t = new Date(s.loggedAt);
    if (Number.isNaN(t.getTime())) continue;
    const label = timeOfDay(t.getHours());
    counts.set(label, (counts.get(label) ?? 0) + 1);
    total++;
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return top ? { label: top[0], sharePct: pct(top[1], total) } : null;
}

/** Share of bowel movements per Bristol type (index 0 = type 1), each
 * movement counted once at its `movementType`. */
export function typeShares(stoolLogs: RawStoolLog[]): { movements: number; shares: number[] } {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  let movements = 0;
  for (const s of stoolLogs) {
    const type = movementType(s.bristolScores);
    if (type === null) continue;
    movements++;
    counts[type - 1]++;
  }
  return { movements, shares: counts.map((c) => (movements > 0 ? (c / movements) * 100 : 0)) };
}

export interface BandSplit {
  hard: number;
  normal: number;
  loose: number;
}

/** Hard 1–2 / normal 3–4 / loose 5–7 from per-type shares, as whole
 * percentages that add up to exactly 100 (largest remainder). */
export function bandSplit(shares: number[]): BandSplit {
  const sum = (from: number, to: number) => shares.slice(from, to).reduce((n, v) => n + v, 0);
  const raw = { hard: sum(0, 2), normal: sum(2, 4), loose: sum(4, 7) };
  const total = raw.hard + raw.normal + raw.loose;
  if (total === 0) return { hard: 0, normal: 0, loose: 0 };
  const keys = ["hard", "normal", "loose"] as const;
  const out = { hard: Math.floor(raw.hard), normal: Math.floor(raw.normal), loose: Math.floor(raw.loose) };
  let left = Math.round(total) - (out.hard + out.normal + out.loose);
  for (const k of [...keys].sort((x, y) => raw[y] - Math.floor(raw[y]) - (raw[x] - Math.floor(raw[x])))) {
    if (left <= 0) break;
    out[k]++;
    left--;
  }
  return out;
}

export interface BandShares extends BandSplit {
  movements: number;
}

/** Hard / normal / loose as percentages of the bowel movements. */
export function bandShares(stoolLogs: RawStoolLog[]): BandShares {
  const { movements, shares } = typeShares(stoolLogs);
  return { movements, ...bandSplit(shares) };
}

/** As many movements as a month needs before its shares mean anything. */
const MIN_PHASE_MOVEMENTS = 8;

/** Bristol bands in each cycle phase, for phases with enough movements. */
export function bandSharesByPhase<P extends string>(stoolLogs: RawStoolLog[], phases: Map<string, P>, order: readonly P[]): ({ phase: P } & BandShares)[] {
  return order
    .map((phase) => ({ phase, ...bandShares(stoolLogs.filter((s) => phases.get(s.date) === phase)) }))
    .filter((p) => p.movements >= MIN_PHASE_MOVEMENTS);
}

/** Fewer points than this between phases is too small to name a most normal one. */
const MIN_PHASE_GAP_PCT = 15;

/** The most and least normal phases, or null when there are fewer than two
 * or the gap between them is too small to mean anything. */
export function normalPhaseExtremes<P extends string>(byPhase: ({ phase: P } & BandShares)[]): { most: { phase: P } & BandShares; least: { phase: P } & BandShares } | null {
  if (byPhase.length < 2) return null;
  const sorted = [...byPhase].sort((a, b) => b.normal - a.normal);
  const most = sorted[0];
  const least = sorted[sorted.length - 1];
  return most.normal - least.normal >= MIN_PHASE_GAP_PCT ? { most, least } : null;
}

/** Distribution of logged hygiene grades/methods. One entry can record more
 * than one, so shares are out of entries-with-any-hygiene and can sum past
 * 100%. Entries with none set are excluded. */
export function hygieneDistribution(stoolLogs: RawStoolLog[]): StoolDistributionEntry[] {
  const withValue = stoolLogs.filter((s) => s.hygiene.length > 0);
  const total = withValue.length;
  if (total === 0) return [];
  const counts = new Map<string, number>();
  for (const s of withValue) for (const h of s.hygiene) counts.set(h, (counts.get(h) ?? 0) + 1);
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count, sharePct: pct(count, total) }))
    .sort((a, b) => b.count - a.count);
}

/** Average minutes spent on the toilet, across entries that logged a duration. */
export function averageTimeOnToiletMinutes(stoolLogs: RawStoolLog[]): number | null {
  const withDuration = stoolLogs.filter((s) => s.timeOnToiletMinutes != null);
  if (withDuration.length === 0) return null;
  return round1(withDuration.reduce((sum, s) => sum + (s.timeOnToiletMinutes as number), 0) / withDuration.length);
}

export function digestiveSymptomStats(events: CanonicalEvent[]): ItemStats[] {
  return computeItemStatsForFilter(events, (e) => e.category === "Digestive Symptom");
}

/** The same-length period just before `range`. */
export function previousRange(range: DateRange): DateRange {
  const len = daysBetween(range.start, range.end) + 1;
  return { start: addDaysToDate(range.start, -len), end: addDaysToDate(range.start, -1) };
}

function inRange(date: string, range: DateRange): boolean {
  return date >= range.start && date <= range.end;
}

interface MovementSummary {
  count: number;
  /** Bowel movements a day, over the range from the first one ever logged. */
  perDay: number | null;
}

export function movementSummary(stoolLogs: RawStoolLog[], range: DateRange): MovementSummary {
  const first = stoolLogs.reduce<string | null>((min, s) => (min === null || s.date < min ? s.date : min), null);
  const count = stoolLogs.filter((s) => inRange(s.date, range)).length;
  if (!first || first > range.end) return { count, perDay: null };
  const start = first > range.start ? first : range.start;
  return { count, perDay: round1(count / (daysBetween(start, range.end) + 1)) };
}

export interface SymptomDaysCount {
  /** Days with at least one matching symptom. */
  days: number;
  /** Days symptoms were being logged at all — the honest denominator. */
  trackedDays: number;
}

function symptomDays(events: CanonicalEvent[], range: DateRange, tracked: Set<string>, item?: string): SymptomDaysCount {
  const present = new Set(
    events.filter((e) => e.category === "Digestive Symptom" && e.completed && (!item || e.item === item) && inRange(e.date, range)).map((e) => e.date),
  );
  return { days: present.size, trackedDays: [...tracked].filter((d) => inRange(d, range)).length };
}

/** Days with any digestive symptom in `range` and the period before it. */
export function digestiveSymptomDays(events: CanonicalEvent[], range: DateRange): { now: SymptomDaysCount; before: SymptomDaysCount } {
  const tracked = symptomTrackedDates(events);
  return { now: symptomDays(events, range, tracked), before: symptomDays(events, previousRange(range), tracked) };
}

type TimeOfDay = "Morning" | "Afternoon" | "Evening" | "Night";

export function timeOfDay(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 12) return "Morning";
  if (hour >= 12 && hour < 17) return "Afternoon";
  if (hour >= 17 && hour < 22) return "Evening";
  return "Night";
}

interface SymptomPeriodBar {
  date: string;
  /** Share of the bucket's tracked days with the symptom, 0–1; null when
   * symptoms weren't logged at all then. */
  value: number | null;
}

interface DigestiveSymptomDetail {
  now: SymptomDaysCount;
  before: SymptomDaysCount;
  /** One bar a day for ranges up to 92 days, one a week beyond that. */
  bars: SymptomPeriodBar[];
  barUnit: "day" | "week";
  mostOften: TimeOfDay | null;
  /** The most recent occurrence ever: its date and, when known, its log time. */
  last: { date: string; at: string | null } | null;
}

const MAX_DAILY_BARS = 92;

export function digestiveSymptomDetail(events: CanonicalEvent[], item: string, range: DateRange): DigestiveSymptomDetail {
  const tracked = symptomTrackedDates(events);
  const occurrences = events.filter((e) => e.category === "Digestive Symptom" && e.completed && e.item === item);
  const presentDates = new Set(occurrences.map((e) => e.date));

  const dates = listDatesBetween(range.start, range.end);
  const barUnit = dates.length > MAX_DAILY_BARS ? "week" : "day";
  const step = barUnit === "week" ? 7 : 1;
  const bars: SymptomPeriodBar[] = [];
  for (let i = 0; i < dates.length; i += step) {
    const bucket = dates.slice(i, i + step).filter((d) => tracked.has(d));
    bars.push({ date: dates[i], value: bucket.length === 0 ? null : bucket.filter((d) => presentDates.has(d)).length / bucket.length });
  }

  const counts = new Map<TimeOfDay, number>();
  for (const e of occurrences) {
    if (!inRange(e.date, range) || !e.updatedAt) continue;
    const t = timeOfDay(new Date(e.updatedAt).getHours());
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const mostOften = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  const latest = occurrences.reduce<CanonicalEvent | null>(
    (best, e) => (!best || e.date > best.date || (e.date === best.date && (e.updatedAt ?? "") > (best.updatedAt ?? "")) ? e : best),
    null,
  );

  return {
    now: symptomDays(events, range, tracked, item),
    before: symptomDays(events, previousRange(range), tracked, item),
    bars,
    barUnit,
    mostOften,
    last: latest ? { date: latest.date, at: latest.updatedAt } : null,
  };
}

/** Stool characteristics and movement symptoms as one list — how many of
 * the range's bowel movements had each, and the Bristol band it mostly came
 * with when it's mostly hard or mostly loose (at least 60% of 3 or more movements). */
export function withMovementStats(stoolLogs: RawStoolLog[]): { label: string; count: number; total: number; mostlyWith: { band: "hard" | "loose"; pct: number } | null }[] {
  const total = stoolLogs.length;
  const groups = new Map<string, RawStoolLog[]>();
  for (const s of stoolLogs) for (const label of new Set([...s.characteristics, ...s.symptoms])) groups.set(label, [...(groups.get(label) ?? []), s]);
  return [...groups.entries()]
    .map(([label, logs]) => {
      const shares = bandShares(logs);
      const top = (["hard", "loose"] as const).map((band) => ({ band, pct: shares[band] })).sort((a, b) => b.pct - a.pct)[0];
      return { label, count: logs.length, total, mostlyWith: shares.movements >= 3 && top.pct >= 60 ? { band: top.band, pct: Math.round(top.pct) } : null };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
