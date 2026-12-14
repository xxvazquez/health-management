"use client";

import { useMemo, useState, type ReactNode } from "react";
import { TrendsActions } from "@/components/analytics/TrendsActions";
import { TrendCaption } from "@/components/analytics/TrendList";
import { GridScale, MonthBars, TaskMonthGrid, type GridRow, type MonthBar } from "@/components/analytics/HomeCharts";
import { DateRangeFilter, type DateRangePreset } from "@/components/ui/DateRangeFilter";
import { Segmented } from "@/components/ui/Segmented";
import { ChevronIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/Sheet";
import { InlineEmpty, ErrorState } from "@/components/ui/EmptyState";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { HOME_ACCENT } from "@/components/log/logSections";
import {
  daysSoFar,
  formatCount,
  historyRange,
  monthLabel,
  monthsIn,
  personalHistory,
  personalStats,
  possibleInMonth,
  possibleInMonths,
  previousRange,
  type MonthRange,
  type PersonalRow,
  sharePct,
  sharedHistory,
  sharedSplitByTask,
  sharedTotals,
  splitByCategory,
  type SharedTotals,
  type TaskSplit,
} from "@/lib/aggregations/home";
import type { HomeCount, HomeTask } from "@/lib/supabase/homeTasks";
import { useHomeTasks, type HomePerson } from "@/lib/useHomeTasks";
import { useToday } from "@/lib/useToday";

type Scope = "shared" | "personal";

/** The Home accent softened for large fills, so charts stay pastel. */
const HOME_SOFT = `color-mix(in oklab, ${HOME_ACCENT} 55%, var(--surface-1))`;

const PRESETS: DateRangePreset[] = [
  { label: "This month", days: 1 },
  { label: "3 months", days: 3 },
  { label: "6 months", days: 6 },
  { label: "1 year", days: 12 },
  { label: "All time", days: "all" },
];

/** "Nov", or "Nov 2025" outside the current year. */
function shortMonth(ym: string, today: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, today.startsWith(`${y}-`) ? { month: "short" } : { month: "short", year: "numeric" });
}

function Panel({ caption, className, children }: { caption: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <TrendCaption>{caption}</TrendCaption>
      <div className="rounded-xl border px-3.5 py-3" style={{ borderColor: "var(--border-hairline)", background: "var(--surface-1)" }}>
        {children}
      </div>
    </section>
  );
}

/** One bar split between the two of you, with no seam between the parts. */
function SplitBar({ mine, theirs, me, partner, height = 8 }: { mine: number; theirs: number; me: HomePerson; partner: HomePerson; height?: number }) {
  const total = mine + theirs;
  return (
    <span className="flex w-full overflow-hidden rounded-full" style={{ height, background: "var(--gridline)" }} aria-hidden="true">
      {total > 0 && (
        <>
          <span style={{ width: `${(mine / total) * 100}%`, background: me.color }} />
          <span style={{ width: `${(theirs / total) * 100}%`, background: partner.color }} />
        </>
      )}
    </span>
  );
}

/** "▲ 6 pts on Nov", or "Same as Nov". */
function Change({ now, before, against, unit = "pts" }: { now: number; before: number; against: string; unit?: string }) {
  const delta = Math.round(now - before);
  return (
    <span className="text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
      {delta === 0 ? `Same as ${against}` : `${delta > 0 ? "▲" : "▼"} ${Math.abs(delta)} ${unit} on ${against}`}
    </span>
  );
}

function Dot({ color }: { color: string }) {
  return <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />;
}

function Legend({ items }: { items: { name: string; color: string }[] }) {
  return (
    <div className="mt-3 flex flex-wrap justify-end gap-x-3 gap-y-1 text-xs" style={{ color: "var(--text-muted)" }}>
      {items.map((p) => (
        <span key={p.name} className="flex items-center gap-1.5">
          <Dot color={p.color} />
          {p.name}
        </span>
      ))}
    </div>
  );
}

/** The month a chart's headline shows: the one tapped, else the latest. */
function useSelectedMonth(months: string[]) {
  const [choice, setChoice] = useState<string | null>(null);
  const selected = choice && months.includes(choice) ? choice : (months[months.length - 1] ?? null);
  return [selected, setChoice] as const;
}

/** Trends → Home: who does what on the shared tasks and how consistent your
 * personal ones are, over a month or a run of months, each compared with
 * the same stretch before it and charted month by month. */
export function HomeDashboard() {
  const home = useHomeTasks();
  const today = useToday();
  const thisMonth = today.slice(0, 7);
  const firstMonth = useMemo(() => home.counts.reduce((min, c) => (c.month < min ? c.month : min), thisMonth), [home.counts, thisMonth]);
  const span = useMemo(() => ({ start: firstMonth, end: thisMonth }), [firstMonth, thisMonth]);
  const [rangeChoice, setRange] = useState<MonthRange | null>(null);
  const range = useMemo(() => rangeChoice ?? { start: thisMonth, end: thisMonth }, [rangeChoice, thisMonth]);
  const prev = useMemo(() => previousRange(range), [range]);
  const chart = useMemo(() => {
    const c = historyRange(range);
    return c.start < firstMonth ? { ...c, start: firstMonth } : c;
  }, [range, firstMonth]);
  const [scopeChoice, setScope] = useState<Scope>("shared");

  const single = range.start === range.end;
  const periodText = single ? `in ${monthLabel(range.start, today)}` : "in this period";
  const prevText = single ? shortMonth(prev.start, today) : `the ${monthsIn(range).length} months before`;

  const hasShared = home.tasks.some((t) => t.shared);
  const hasPersonal = home.tasks.some((t) => !t.shared);
  const scope: Scope = !hasShared ? "personal" : !hasPersonal ? "shared" : scopeChoice;

  if (home.error) return <ErrorState what="your home counts" />;
  if (home.loading || !home.me) return <PageSkeleton />;
  const me = home.me;
  const partner = home.partner;

  return (
    <div className="flex flex-col gap-5">
      <TrendsActions>
        <DateRangeFilter span={span} value={range} onChange={setRange} presets={PRESETS} unit="month" accent={HOME_ACCENT} />
      </TrendsActions>

      {hasShared && hasPersonal && (
        <div className="lg:max-w-sm">
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              ["shared", "Shared"],
              ["personal", "Personal"],
            ]}
            accent={HOME_ACCENT}
            fill
          />
        </div>
      )}

      {scope === "shared" ? (
        !partner ? (
          <InlineEmpty title="No partner linked" description="Link a partner in Settings to compare shared tasks." />
        ) : (
          <SharedView
            tasks={home.tasks}
            counts={home.counts}
            range={range}
            prev={prev}
            prevText={prevText}
            periodText={periodText}
            chart={chart}
            me={me}
            partner={partner}
            both={home.both}
            today={today}
          />
        )
      ) : (
        <PersonalView
          tasks={home.tasks}
          counts={home.counts}
          range={range}
          prev={prev}
          prevText={prevText}
          periodText={periodText}
          chart={chart}
          me={me}
          today={today}
        />
      )}
    </div>
  );
}

interface ViewProps {
  tasks: HomeTask[];
  counts: HomeCount[];
  range: MonthRange;
  prev: MonthRange;
  prevText: string;
  periodText: string;
  /** The months the charts walk through. */
  chart: MonthRange;
  me: HomePerson;
  today: string;
}

/** "December" plus "so far" while it's still running. */
function monthHeading(month: string, today: string): string {
  return `${monthLabel(month, today)}${month === today.slice(0, 7) ? " so far" : ""}`;
}

/** A task's cells across the chart months: how much of what was possible got
 * done, or for a task rarer than monthly its count against its busiest month. */
function taskRows(
  tasks: HomeTask[],
  months: string[],
  today: string,
  doneIn: (task: HomeTask, month: string) => number | undefined,
  withCategory: Set<string>,
): GridRow[] {
  const rows: GridRow[] = [];
  for (const task of tasks) {
    const done = new Map<string, number>();
    for (const m of months) {
      const d = doneIn(task, m);
      if (d !== undefined) done.set(m, d);
    }
    if (done.size === 0) continue;
    const busiest = Math.max(1, ...done.values());
    const cells = new Map<string, { level: number; text: string }>();
    for (const [m, d] of done) {
      const possible = possibleInMonth(task, m, today);
      cells.set(m, {
        level: possible ? Math.min(1, d / possible) : d / busiest,
        text: `${task.name}, ${monthLabel(m, today)}: ${formatCount(d)}${possible ? ` of ${possible}` : ""}`,
      });
    }
    rows.push({
      key: task.id,
      label: (
        <>
          {task.name}
          {withCategory.has(task.name) && task.category && <span style={{ color: "var(--text-muted)" }}> · {task.category}</span>}
        </>
      ),
      cells,
    });
  }
  return rows;
}

/** Task names that appear more than once, which need their category to tell apart. */
function repeatedNames(tasks: HomeTask[]): Set<string> {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const t of tasks) (seen.has(t.name) ? repeated : seen).add(t.name);
  return repeated;
}

const pct = (rate: number) => `${Math.round(rate * 100)}%`;

/** A routine's soft fill and its deeper text colour, by its place in the
 * day's order. */
function routineColor(index: number): { fill: string; ink: string } {
  const n = (index % 6) + 1;
  return { fill: `var(--home-routine-${n})`, ink: `var(--home-routine-${n}-ink)` };
}

/** A rate as a thin bar on the track. */
function RateBar({ rate, color }: { rate: number; color: string }) {
  return (
    <span className="flex h-1 w-full overflow-hidden rounded-full" style={{ background: "var(--gridline)" }} aria-hidden="true">
      <span style={{ width: `${rate * 100}%`, background: color }} />
    </span>
  );
}

/** The month's overall rate as a ring, Activity-style: each routine's
 * share of what was done in its own colour, a small gap between them. */
function Ring({ parts, size = 64 }: { parts: { value: number; color: string }[]; size?: number }) {
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = parts.filter((p) => p.value > 0).length > 1 ? 2 : 0;
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((sum, p) => sum + c * p.value, 0));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--gridline)" strokeWidth={stroke} />
      {parts.map((p, i) => {
        const dash = Math.max(0, c * p.value - gap);
        return dash > 0 ? (
          <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={stroke} strokeDasharray={`${dash} ${c}`} strokeDashoffset={-starts[i]} />
        ) : null;
      })}
    </svg>
  );
}

function PersonalView({ tasks, counts, range, prev, prevText, periodText, chart, me, today }: ViewProps) {
  const stats = useMemo(() => personalStats(tasks, counts, range, today, me.id), [tasks, counts, range, today, me.id]);
  const before = useMemo(() => personalStats(tasks, counts, prev, today, me.id).overall, [tasks, counts, prev, today, me.id]);
  const history = useMemo(() => personalHistory(tasks, counts, chart, today, me.id), [tasks, counts, chart, today, me.id]);
  const months = monthsIn(chart);
  const [openRoutine, setOpenRoutine] = useState<string | null>(null);
  const [selected, setSelected] = useSelectedMonth(history.map((h) => h.month));

  if (stats.rows.length === 0) return <InlineEmpty title={`Nothing counted ${periodText}`} description="Add counts on Log → Home." />;

  const routineIndex = stats.byRoutine.findIndex((g) => g.category === openRoutine);
  const routine = routineIndex >= 0 ? stats.byRoutine[routineIndex] : null;
  const personalTasks = tasks.filter((t) => !t.shared);
  // Each routine keeps one colour on every month and chart, by its first task's place.
  const routineOrder = [...new Set([...personalTasks].sort((a, b) => a.sortOrder - b.sortOrder).map((t) => t.category || "Other"))];
  const colorOf = (category: string) => routineColor(Math.max(0, routineOrder.indexOf(category || "Other")));
  const repeated = repeatedNames(personalTasks);
  const nameOf = (r: PersonalRow, withRoutine: boolean) => (
    <>
      {r.task.name}
      {withRoutine && repeated.has(r.task.name) && r.task.category && <span style={{ color: "var(--text-muted)" }}> · {r.task.category}</span>}
    </>
  );

  const rated = stats.rows.filter((r): r is PersonalRow & { rate: number; possible: number } => r.rate !== null && r.possible !== null);
  const strong = [...rated].filter((r) => r.rate >= 0.75).sort((a, b) => b.rate - a.rate || b.count - a.count).slice(0, 3);
  const weak = [...rated].filter((r) => r.rate < 0.5).sort((a, b) => a.rate - b.rate || a.task.sortOrder - b.task.sortOrder).slice(0, 3);
  const days = range.start === range.end ? daysSoFar(range.start, today) : null;
  const overall = stats.overall;

  const columns = new Map<string, MonthBar[]>(
    history.map((h) => [
      h.month,
      [{ segments: h.stats.byRoutine.map((g) => ({ value: g.total ? g.total.done / h.possible : 0, color: colorOf(g.category).fill })) }],
    ]),
  );
  const shown = history.find((h) => h.month === selected);
  const chartRoutines = routineOrder.filter((c) => history.some((h) => h.stats.byRoutine.some((g) => g.category === c && g.total)));

  const rowsByMonth = new Map(history.map((h) => [h.month, new Map(h.stats.rows.map((r) => [r.task.id, r.count]))]));
  const grid = taskRows(personalTasks, months, today, (task, m) => rowsByMonth.get(m)?.get(task.id), repeated).map((row) => {
    const task = personalTasks.find((t) => t.id === row.key);
    return { ...row, color: colorOf(task?.category ?? "").fill };
  });

  const TaskRow = ({ r, withRoutine = true }: { r: PersonalRow; withRoutine?: boolean }) => (
    <li className="flex flex-col gap-1">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span style={{ color: "var(--text-primary)" }}>{nameOf(r, withRoutine)}</span>
        <span className="shrink-0 tabular-nums" style={{ color: "var(--text-secondary)" }}>
          {r.possible ? `${formatCount(r.count)} of ${r.possible}` : `${formatCount(r.count)}×`}
        </span>
      </span>
      {r.rate !== null && <RateBar rate={r.rate} color={colorOf(r.task.category).fill} />}
    </li>
  );

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start">
      <div className="flex flex-col gap-5 max-lg:contents">
        {overall && (
          <Panel className="max-lg:order-1" caption="Consistency">
            <div className="flex items-center gap-4">
              <Ring parts={stats.byRoutine.map((g) => ({ value: g.total ? g.total.done / overall.possible : 0, color: colorOf(g.category).fill }))} />
              <div className="flex min-w-0 flex-col">
                <span className="text-2xl leading-tight font-semibold tabular-nums" style={{ color: "var(--text-primary)" }}>
                  {pct(overall.rate)}
                </span>
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {formatCount(overall.done)} of {overall.possible} possible{days ? ` · ${days} ${days === 1 ? "day" : "days"}` : ""}
                </span>
                {before && <Change now={overall.rate * 100} before={before.rate * 100} against={prevText} />}
              </div>
            </div>
          </Panel>
        )}
        {history.length > 1 && (
          <Panel className="max-lg:order-3" caption="Month by month">
            {shown && (
              <div className="mb-3 flex flex-col">
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {monthHeading(shown.month, today)}
                </span>
                <span className="text-sm tabular-nums" style={{ color: "var(--text-primary)" }}>
                  <span className="font-semibold">{pct(shown.rate)}</span>
                  <span style={{ color: "var(--text-secondary)" }}>
                    {" "}
                    · {formatCount(shown.done)} of {shown.possible}
                  </span>
                </span>
              </div>
            )}
            <MonthBars
              months={months}
              columns={columns}
              max={1}
              format={(v) => `${Math.round(v * 100)}%`}
              selected={selected}
              onSelect={setSelected}
              label={(m) => {
                const h = history.find((x) => x.month === m);
                return h ? `${monthLabel(m, today)}: ${pct(h.rate)}` : `${monthLabel(m, today)}: not counted`;
              }}
            />
            {chartRoutines.length > 1 && <Legend items={chartRoutines.map((c) => ({ name: c, color: colorOf(c).fill }))} />}
          </Panel>
        )}
        {grid.length > 0 && months.length > 1 && (
          <Panel className="max-lg:order-5" caption="Each task by month">
            <TaskMonthGrid months={months} rows={grid} color="var(--home-routine-1)" selected={selected} />
            <GridScale color="var(--text-muted)" />
          </Panel>
        )}
      </div>
      <div className="flex flex-col gap-5 max-lg:contents">
        <section className="flex flex-col gap-1.5 max-lg:order-2">
          <TrendCaption>By routine</TrendCaption>
          <div className="inset-rows rounded-xl border [--row-inset:0.875rem]" style={{ borderColor: "var(--border-hairline)", background: "var(--surface-1)" }}>
            {stats.byRoutine.map((g) => (
              <button key={g.category} type="button" onClick={() => setOpenRoutine(g.category)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2.5 text-left">
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex items-baseline justify-between gap-3 text-sm">
                    <span style={{ color: "var(--text-primary)" }}>{g.category}</span>
                    <span className="shrink-0 tabular-nums" style={{ color: g.total ? colorOf(g.category).ink : "var(--text-muted)" }}>
                      {g.total ? pct(g.total.rate) : `${g.rows.length} counted`}
                    </span>
                  </span>
                  {g.total && <RateBar rate={g.total.rate} color={colorOf(g.category).fill} />}
                </span>
                <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                  <ChevronIcon dir="right" size={14} />
                </span>
              </button>
            ))}
          </div>
        </section>
        {(strong.length > 0 || weak.length > 0) && (
          <div className="flex flex-col gap-5 max-lg:order-4">
            {strong.length > 0 && (
              <Panel caption="Going well">
                <ul className="flex flex-col gap-3">
                  {strong.map((r) => (
                    <TaskRow key={r.task.id} r={r} />
                  ))}
                </ul>
              </Panel>
            )}
            {weak.length > 0 && (
              <Panel caption="Needs attention">
                <ul className="flex flex-col gap-3">
                  {weak.map((r) => (
                    <TaskRow key={r.task.id} r={r} />
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        )}
      </div>
      {routine && (
        <Sheet
          title={routine.category}
          subtitle={routine.total ? `${pct(routine.total.rate)} · ${formatCount(routine.total.done)} of ${routine.total.possible} possible` : undefined}
          titleId="home-routine-title"
          onClose={() => setOpenRoutine(null)}
        >
          <ul className="flex flex-col gap-3 px-1 pb-2">
            {routine.rows.map((r) => (
              <TaskRow key={r.task.id} r={r} withRoutine={false} />
            ))}
          </ul>
        </Sheet>
      )}
    </div>
  );
}

type ChartMode = "count" | "share" | "done";

function SharedView({
  tasks,
  counts,
  range,
  prev,
  prevText,
  periodText,
  chart,
  me,
  partner,
  both,
  today,
}: ViewProps & { partner: HomePerson; both: HomePerson | null }) {
  const splits = useMemo(() => sharedSplitByTask(tasks, counts, range, me.id), [tasks, counts, range, me.id]);
  const beforeSplits = useMemo(() => sharedSplitByTask(tasks, counts, prev, me.id), [tasks, counts, prev, me.id]);
  const history = useMemo(() => sharedHistory(tasks, counts, chart, me.id, today), [tasks, counts, chart, me.id, today]);
  const months = monthsIn(chart);
  const [mode, setMode] = useState<ChartMode>("count");
  const [selected, setSelected] = useSelectedMonth(history.map((h) => h.month));

  if (splits.length === 0) return <InlineEmpty title={`Nothing counted ${periodText}`} description="Add counts on Log → Home." />;

  const total = sharedTotals(splits, today);
  const before: SharedTotals | null = beforeSplits.length > 0 ? sharedTotals(beforeSplits, today) : null;
  const sum = total.mine + total.theirs;
  const categories = splitByCategory(splits);
  const maxSide = Math.max(1, ...splits.flatMap((s) => [s.mine, s.theirs]));
  const withPossible = splits
    .map((s) => ({ ...s, possible: possibleInMonths(s.task, s.months, today) }))
    .filter((s): s is TaskSplit & { possible: number } => s.possible !== null && s.possible > 0);
  const anyTogether = splits.some((s) => s.both > 0);
  const bothColor = both?.color ?? me.color;
  const people = [
    { person: me, value: total.mine, before: before ? before.mine : null },
    { person: partner, value: total.theirs, before: before ? before.theirs : null },
  ];
  const beforeSum = before ? before.mine + before.theirs : 0;

  const columns = new Map<string, MonthBar[]>(
    history.map((h) => {
      if (mode === "count")
        return [
          h.month,
          [
            { segments: [{ value: h.mine - h.both, color: me.color }, { value: h.both, color: bothColor }] },
            { segments: [{ value: h.theirs - h.both, color: partner.color }, { value: h.both, color: bothColor }] },
          ],
        ];
      if (mode === "share") {
        const s = h.mine + h.theirs || 1;
        return [h.month, [{ segments: [{ value: h.mine / s, color: me.color }, { value: h.theirs / s, color: partner.color }] }]];
      }
      return [h.month, h.rate ? [{ segments: [{ value: h.rate.rate, color: HOME_SOFT }] }] : []];
    }),
  );
  const shown = history.find((h) => h.month === selected);
  const countMax = Math.max(1, ...history.flatMap((h) => [h.mine, h.theirs]));

  const splitsByMonth = new Map(history.map((h) => [h.month, new Map(sharedSplitByTask(tasks, counts, { start: h.month, end: h.month }, me.id).map((s) => [s.task.id, s.mine + s.theirs - s.both]))]));
  const sharedTasks = tasks.filter((t) => t.shared);
  const grid = taskRows(sharedTasks, months, today, (task, m) => splitsByMonth.get(m)?.get(task.id), repeatedNames(sharedTasks));

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start">
      <div className="flex flex-col gap-5 max-lg:contents">
        <Panel className="max-lg:order-1" caption="Who did what">
          <div className="flex justify-between gap-3">
            {people.map(({ person, value, before: was }, i) => (
              <div key={person.id} className={`flex flex-col ${i === 1 ? "items-end text-right" : ""}`}>
                <div className="text-2xl leading-tight font-semibold tabular-nums" style={{ color: person.ink }}>
                  {sharePct(value, sum)}
                </div>
                <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {person.name} · {formatCount(value)}
                </div>
                {was !== null && beforeSum > 0 && <Change now={(value / sum) * 100} before={(was / beforeSum) * 100} against={prevText} />}
              </div>
            ))}
          </div>
          <div className="mt-3">
            <SplitBar mine={total.mine} theirs={total.theirs} me={me} partner={partner} height={10} />
          </div>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-t pt-2.5" style={{ borderColor: "var(--gridline)" }}>
            <span className="text-sm tabular-nums" style={{ color: "var(--text-primary)" }}>
              Done {formatCount(total.done)}
              {total.rate && <span style={{ color: "var(--text-secondary)" }}> · {pct(total.rate.rate)} of possible</span>}
              {anyTogether && <span style={{ color: "var(--text-secondary)" }}> · {formatCount(total.both)} together</span>}
            </span>
            {before?.rate && total.rate ? (
              <Change now={total.rate.rate * 100} before={before.rate.rate * 100} against={prevText} />
            ) : before ? (
              <Change now={total.done} before={before.done} against={prevText} unit="times" />
            ) : null}
          </div>
        </Panel>
        {history.length > 1 && (
          <Panel className="max-lg:order-3" caption="Month by month">
            <div className="mb-3 flex items-start justify-between gap-3">
              {shown && (
                <div className="flex min-w-0 flex-col">
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {monthHeading(shown.month, today)}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2.5 text-sm tabular-nums" style={{ color: "var(--text-primary)" }}>
                    {mode === "done" ? (
                      shown.rate ? (
                        <span>
                          <span className="font-semibold">{pct(shown.rate.rate)}</span>
                          <span style={{ color: "var(--text-secondary)" }}>
                            {" "}
                            · {formatCount(shown.rate.done)} of {shown.rate.possible}
                          </span>
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-secondary)" }}>Done {formatCount(shown.done)}</span>
                      )
                    ) : (
                      [
                        { p: me, v: shown.mine },
                        { p: partner, v: shown.theirs },
                      ].map(({ p, v }) => (
                        <span key={p.id} className="flex items-center gap-1.5">
                          <Dot color={p.color} />
                          <span className="font-semibold">{mode === "share" ? sharePct(v, shown.mine + shown.theirs) : formatCount(v)}</span>
                        </span>
                      ))
                    )}
                  </span>
                </div>
              )}
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  ["count", "Count"],
                  ["share", "Share"],
                  ["done", "Done"],
                ]}
                accent={HOME_ACCENT}
              />
            </div>
            <MonthBars
              months={months}
              columns={columns}
              max={mode === "count" ? countMax : 1}
              format={(v) => (mode === "count" ? formatCount(v) : `${Math.round(v * 100)}%`)}
              selected={selected}
              onSelect={setSelected}
              label={(m) => {
                const h = history.find((x) => x.month === m);
                if (!h) return `${monthLabel(m, today)}: not counted`;
                return `${monthLabel(m, today)}: ${me.name} ${formatCount(h.mine)}, ${partner.name} ${formatCount(h.theirs)}${h.rate ? `, ${pct(h.rate.rate)} of possible` : ""}`;
              }}
            />
            {mode !== "done" && (
              <Legend
                items={[
                  { name: me.name, color: me.color },
                  ...(mode === "count" && anyTogether && both ? [{ name: both.name, color: both.color }] : []),
                  { name: partner.name, color: partner.color },
                ]}
              />
            )}
          </Panel>
        )}
        {categories.length > 1 && (
          <Panel className="max-lg:order-5" caption="By category">
            <ul className="flex flex-col gap-3">
              {categories.map((c) => (
                <li key={c.category} className="flex flex-col gap-1">
                  <span className="flex justify-between gap-3 text-sm">
                    <span style={{ color: "var(--text-primary)" }}>{c.category}</span>
                    <span className="tabular-nums" style={{ color: "var(--text-secondary)" }}>
                      {sharePct(c.mine, c.mine + c.theirs)} · {sharePct(c.theirs, c.mine + c.theirs)}
                    </span>
                  </span>
                  <SplitBar mine={c.mine} theirs={c.theirs} me={me} partner={partner} />
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
      <div className="flex flex-col gap-5 max-lg:contents">
        <Panel className="max-lg:order-2" caption="By task">
          <ul className="flex flex-col gap-2.5">
            {splits.map(({ task, mine, theirs }) => (
              <li key={task.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
                <span style={{ color: "var(--text-primary)" }}>{task.name}</span>
                <span className="flex items-center gap-1.5 tabular-nums" aria-label={`${me.name} ${formatCount(mine)}, ${partner.name} ${formatCount(theirs)}`}>
                  <span className="w-7 text-right text-xs" style={{ color: "var(--text-muted)" }}>
                    {formatCount(mine)}
                  </span>
                  <span className="flex w-12 justify-end" aria-hidden="true">
                    <span className="h-2 rounded-l-[3px]" style={{ width: `${(mine / maxSide) * 100}%`, background: me.color }} />
                  </span>
                  <span className="h-3.5 w-px" style={{ background: "var(--gridline)" }} aria-hidden="true" />
                  <span className="flex w-12" aria-hidden="true">
                    <span className="h-2 rounded-r-[3px]" style={{ width: `${(theirs / maxSide) * 100}%`, background: partner.color }} />
                  </span>
                  <span className="w-7 text-xs" style={{ color: "var(--text-muted)" }}>
                    {formatCount(theirs)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-end gap-3 text-xs" style={{ color: "var(--text-muted)" }}>
            {[me, partner].map((p) => (
              <span key={p.id} className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: p.color }} aria-hidden="true" />
                {p.name}
              </span>
            ))}
          </div>
        </Panel>
        {withPossible.length > 0 && (
          <Panel className="max-lg:order-4" caption="Done of possible">
            <ul className="flex flex-col gap-3">
              {withPossible.map(({ task, mine, theirs, both: together, possible }) => {
                const parts = [
                  { value: mine - together, color: me.color },
                  { value: together, color: bothColor },
                  { value: theirs - together, color: partner.color },
                ];
                let left = 100;
                return (
                  <li key={task.id} className="flex flex-col gap-1">
                    <span className="flex items-baseline justify-between gap-3 text-sm">
                      <span style={{ color: "var(--text-primary)" }}>{task.name}</span>
                      <span className="shrink-0 tabular-nums" style={{ color: "var(--text-secondary)" }}>
                        {formatCount(mine + theirs - together)} of {possible}
                      </span>
                    </span>
                    <span className="flex h-2 w-full overflow-hidden rounded-full" style={{ background: "var(--gridline)" }} aria-hidden="true">
                      {parts.map((p, n) => {
                        const width = Math.min(left, (p.value / possible) * 100);
                        left -= width;
                        return width > 0 ? <span key={n} style={{ width: `${width}%`, background: p.color }} /> : null;
                      })}
                    </span>
                  </li>
                );
              })}
            </ul>
            <Legend items={[me, ...(withPossible.some((s) => s.both > 0) && both ? [both] : []), partner].map((p) => ({ name: p.name, color: p.color }))} />
          </Panel>
        )}
        {grid.length > 0 && months.length > 1 && (
          <Panel className="max-lg:order-6" caption="Each task by month">
            <TaskMonthGrid months={months} rows={grid} color={HOME_SOFT} selected={selected} />
            <GridScale color={HOME_SOFT} />
          </Panel>
        )}
      </div>
    </div>
  );
}
