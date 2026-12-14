"use client";

import { useMemo, useState, type ReactNode } from "react";
import { TrendsActions } from "@/components/analytics/TrendsActions";
import { TrendCaption } from "@/components/analytics/TrendList";
import { MonthPicker } from "@/components/ui/DatePicker";
import { Segmented } from "@/components/ui/Segmented";
import { CONTROL_CLS, CONTROL_STYLE } from "@/components/ui/Chip";
import { UpDownChevronIcon } from "@/components/ui/icons";
import { InlineEmpty, ErrorState } from "@/components/ui/EmptyState";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { HOME_ACCENT } from "@/components/log/logSections";
import {
  formatCount,
  monthLabel,
  personalCounts,
  possibleInMonth,
  sharePct,
  sharedHistory,
  sharedSplitByTask,
  splitByCategory,
  totalSplit,
} from "@/lib/aggregations/home";
import { useHomeTasks, type HomePerson } from "@/lib/useHomeTasks";
import { useToday } from "@/lib/useToday";

type Scope = "shared" | "personal";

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

/** Trends → Home: who does what on the shared tasks, and how often your
 * personal ones got done, for one month. */
export function HomeDashboard() {
  const home = useHomeTasks();
  const today = useToday();
  const thisMonth = today.slice(0, 7);
  const [monthChoice, setMonth] = useState<string | null>(null);
  const month = monthChoice ?? thisMonth;
  const [scopeChoice, setScope] = useState<Scope>("shared");

  const me = home.me;
  const partner = home.partner;
  const splits = useMemo(() => (me ? sharedSplitByTask(home.tasks, home.counts, month, me.id) : []), [home.tasks, home.counts, month, me]);
  const personal = useMemo(() => (me ? personalCounts(home.tasks, home.counts, month, today, me.id) : []), [home.tasks, home.counts, month, today, me]);
  const repeatedNames = useMemo(() => {
    const seen = new Set<string>();
    const repeated = new Set<string>();
    for (const { task } of personal) (seen.has(task.name) ? repeated : seen).add(task.name);
    return repeated;
  }, [personal]);
  const history = useMemo(() => (me ? sharedHistory(home.tasks, home.counts, month, me.id).slice(-6) : []), [home.tasks, home.counts, month, me]);

  const hasShared = home.tasks.some((t) => t.shared);
  const hasPersonal = home.tasks.some((t) => !t.shared);
  const scope: Scope = !hasShared ? "personal" : !hasPersonal ? "shared" : scopeChoice;

  if (home.error) return <ErrorState what="your home counts" />;
  if (home.loading || !me) return <PageSkeleton />;

  const label = monthLabel(month, today);

  return (
    <div className="flex flex-col gap-5">
      <TrendsActions>
        <MonthPicker
          value={month}
          onChange={(v) => v && setMonth(v)}
          max={thisMonth}
          title="Month"
          renderTrigger={(open) => (
            <button type="button" onClick={open} className={CONTROL_CLS} style={{ ...CONTROL_STYLE, color: "var(--ui-accent)" }} aria-label="Pick a month">
              {label}
              <UpDownChevronIcon size={11} />
            </button>
          )}
        />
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
        splits.length === 0 || !partner ? (
          <InlineEmpty
            title={partner ? `Nothing counted in ${label}` : "No partner linked"}
            description={partner ? "Add counts on Log → Home." : "Link a partner in Settings to compare shared tasks."}
          />
        ) : (
          <SharedView splits={splits} history={history} me={me} partner={partner} both={home.both} month={month} today={today} />
        )
      ) : personal.length === 0 ? (
        <InlineEmpty title={`Nothing counted in ${label}`} description="Add counts on Log → Home." />
      ) : (
        <Panel caption={`Done in ${label}`}>
          <ul className="flex flex-col gap-3">
            {personal.map(({ task, count, possible }) => (
              <li key={task.id} className="flex flex-col gap-1">
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span style={{ color: "var(--text-primary)" }}>
                    {task.name}
                    {repeatedNames.has(task.name) && task.category && <span style={{ color: "var(--text-muted)" }}> · {task.category}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums" style={{ color: "var(--text-secondary)" }}>
                    {formatCount(count)}
                    {possible ? ` of ${possible}` : ""}
                  </span>
                </span>
                {possible ? (
                  <span className="flex h-2 w-full overflow-hidden rounded-full" style={{ background: "var(--gridline)" }} aria-hidden="true">
                    <span style={{ width: `${Math.min(100, (count / possible) * 100)}%`, background: me?.color ?? "var(--home-me)" }} />
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function SharedView({
  splits,
  history,
  me,
  partner,
  both,
  month,
  today,
}: {
  splits: ReturnType<typeof sharedSplitByTask>;
  history: ReturnType<typeof sharedHistory>;
  me: HomePerson;
  partner: HomePerson;
  both: HomePerson | null;
  month: string;
  today: string;
}) {
  const total = totalSplit(splits);
  const sum = total.mine + total.theirs;
  const categories = splitByCategory(splits);
  const maxSide = Math.max(1, ...splits.flatMap((s) => [s.mine, s.theirs]));
  const withPossible = splits
    .map((s) => ({ ...s, possible: possibleInMonth(s.task, month, today) }))
    .filter((s): s is typeof s & { possible: number } => s.possible !== null && s.possible > 0);
  const anyTogether = withPossible.some((s) => s.both > 0);
  const people = [
    { person: me, value: total.mine },
    { person: partner, value: total.theirs },
  ];

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start">
      <div className="flex flex-col gap-5 max-lg:contents">
        <Panel className="max-lg:order-1" caption="Who did what">
          <div className="flex justify-between gap-3">
            {people.map(({ person, value }, i) => (
              <div key={person.id} className={i === 1 ? "text-right" : ""}>
                <div className="text-2xl leading-tight font-semibold tabular-nums" style={{ color: person.ink }}>
                  {sharePct(value, sum)}
                </div>
                <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {person.name} · {formatCount(value)}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3">
            <SplitBar mine={total.mine} theirs={total.theirs} me={me} partner={partner} height={10} />
          </div>
        </Panel>
        {categories.length > 1 && (
          <Panel className="max-lg:order-3" caption="By category">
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
        {history.length > 1 && (
          <Panel className="max-lg:order-5" caption={me.name === "You" ? "Your share by month" : `${me.name}’s share by month`}>
            <ul className="flex flex-col gap-3">
              {history.map((h) => (
                <li key={h.month} className={`grid ${history.every((x) => x.month.startsWith(today.slice(0, 4))) ? "grid-cols-[2.5rem_minmax(0,1fr)_2.75rem]" : "grid-cols-[5.5rem_minmax(0,1fr)_2.75rem]"} items-center gap-3 text-sm`}>
                  <span style={{ color: "var(--text-primary)" }}>{shortMonth(h.month, today)}</span>
                  <SplitBar mine={h.mine} theirs={h.theirs} me={me} partner={partner} />
                  <span className="text-right tabular-nums" style={{ color: me.ink }}>
                    {sharePct(h.mine, h.mine + h.theirs)}
                  </span>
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
                  { value: together, color: both?.color ?? me.color },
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
            <div className="mt-3 flex justify-end gap-3 text-xs" style={{ color: "var(--text-muted)" }}>
              {[me, ...(anyTogether && both ? [both] : []), partner].map((p) => (
                <span key={p.id} className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: p.color }} aria-hidden="true" />
                  {p.name}
                </span>
              ))}
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
