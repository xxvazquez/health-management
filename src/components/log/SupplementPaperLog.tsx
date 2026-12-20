"use client";

import { useMemo, useState } from "react";
import { HomeMonthStepper } from "@/components/log/HomeTab";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DatePicker } from "@/components/ui/DatePicker";
import { ChevronIcon } from "@/components/ui/icons";
import { Segmented } from "@/components/ui/Segmented";
import { isUnscheduled, scheduleLabel, type ItemSchedule } from "@/lib/aggregations/schedule";
import {
  paperCells,
  paperSavePlan,
  periodContaining,
  periodDates,
  periodEnd,
  stepPeriod,
  type PaperCell,
  type PaperPeriod,
} from "@/lib/aggregations/paperLog";
import { monthLabel } from "@/lib/aggregations/home";
import type { RawItem, RawLog } from "@/lib/types";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function dayOfMonth(date: string): number {
  return Number(date.slice(8, 10));
}

function shortDate(date: string, withMonth: boolean): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, withMonth ? { day: "numeric", month: "short" } : { day: "numeric" });
}

/** "14–20 Dec", "28 Dec – 3 Jan", or the month's name. */
export function periodLabel(period: PaperPeriod, today: string): string {
  if (period.kind === "month") return monthLabel(period.start.slice(0, 7), today);
  const end = periodEnd(period);
  if (period.start.slice(0, 7) === end.slice(0, 7)) return `${shortDate(period.start, false)}–${shortDate(end, true)}`;
  return `${shortDate(period.start, true)} – ${shortDate(end, true)}`;
}

/** Log's header stepper on Paper log: by month, or by week with a date
 * picker that jumps to the week holding the picked day. */
export function PaperPeriodStepper({ period, onChange, today }: { period: PaperPeriod; onChange: (p: PaperPeriod) => void; today: string }) {
  if (period.kind === "month") {
    return <HomeMonthStepper month={period.start.slice(0, 7)} onChange={(m) => onChange({ kind: "month", start: `${m}-01` })} thisMonth={today.slice(0, 7)} today={today} />;
  }
  const atLatest = periodEnd(period) >= today;
  return (
    <div className="control-surface flex h-9 shrink-0 items-center rounded-control lg:order-3 lg:ml-auto">
      <button
        type="button"
        onClick={() => onChange(stepPeriod(period, -1))}
        className="hit-slop flex h-9 w-10 items-center justify-center rounded-control"
        style={{ color: "var(--ui-accent)" }}
        aria-label="Previous week"
      >
        <ChevronIcon dir="left" size={15} />
      </button>
      <DatePicker
        value={period.start}
        onChange={(v) => v && onChange(periodContaining("week", v))}
        max={today}
        title="Go to week"
        renderTrigger={(open) => (
          <button type="button" onClick={open} aria-label="Pick a week" className="flex h-9 min-w-24 shrink-0 items-center justify-center rounded-lg px-1.5">
            <span className="text-sm font-medium whitespace-nowrap" style={{ color: "var(--text-primary)" }}>
              {periodLabel(period, today)}
            </span>
          </button>
        )}
      />
      <button
        type="button"
        onClick={() => !atLatest && onChange(stepPeriod(period, 1))}
        disabled={atLatest}
        className="hit-slop flex h-9 w-10 items-center justify-center rounded-control disabled:opacity-30"
        style={{ color: "var(--ui-accent)" }}
        aria-label="Next week"
      >
        <ChevronIcon dir="right" size={15} />
      </button>
    </div>
  );
}

const CELL_LABEL: Record<PaperCell["state"], string> = {
  logged: "already logged",
  taken: "taken",
  missed: "missed",
  off: "not scheduled",
  unavailable: "not available",
};

function DayCell({ cell, accent, disabled, onToggle }: { cell: PaperCell; accent: string; disabled: boolean; onToggle: () => void }) {
  const { state } = cell;
  const toggleable = state === "taken" || state === "missed" || state === "off";
  const style =
    state === "logged"
      ? { background: accent, color: "var(--on-accent)" }
      : state === "taken"
        ? { background: `color-mix(in oklab, ${accent} var(--tint-pct), transparent)`, color: accent }
        : state === "missed"
          ? { boxShadow: "inset 0 0 0 1px var(--border-hairline)", color: "var(--text-muted)" }
          : { color: "var(--text-muted)", opacity: state === "unavailable" ? 0.35 : 0.7 };
  return (
    <button
      type="button"
      onClick={toggleable && !disabled ? onToggle : undefined}
      disabled={!toggleable || disabled}
      aria-pressed={toggleable ? state === "taken" : undefined}
      aria-label={`${shortDate(cell.date, true)}, ${CELL_LABEL[state]}`}
      className="flex h-10 items-center justify-center disabled:cursor-default"
    >
      <span
        className={`flex size-8 items-center justify-center rounded-full text-sm tabular-nums ${state === "missed" ? "line-through" : ""}`}
        style={style}
      >
        {dayOfMonth(cell.date)}
      </span>
    </button>
  );
}

/** Log → Supplements on Paper log: a week or month of the printed sheet,
 * entered at once. Scheduled days start as taken; tap the days missed,
 * then Save writes one daily record per dose taken and marks the days as
 * confirmed from paper. Days already logged stay exactly as they are. */
export function SupplementPaperLog({
  items,
  logs,
  schedules,
  confirmedDays,
  ready,
  period,
  onPeriodChange,
  today,
  accent,
  readOnly,
  onSave,
}: {
  items: RawItem[];
  logs: RawLog[];
  schedules: Record<string, ItemSchedule>;
  confirmedDays: Set<string>;
  /** False until the confirmed days are known; nothing can be saved before. */
  ready: boolean;
  period: PaperPeriod;
  onPeriodChange: (p: PaperPeriod) => void;
  today: string;
  accent: string;
  readOnly: boolean;
  onSave: (doses: { itemIdentity: string; date: string }[], days: string[]) => Promise<void>;
}) {
  /** `itemIdentity|date` keys flipped by hand from the starting state. */
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dates = useMemo(() => periodDates(period), [period]);
  const supplements = useMemo(
    () => items.filter((i) => i.itemType === "supplement" && !i.isArchived).sort((a, b) => a.rawName.localeCompare(b.rawName)),
    [items],
  );
  const loggedByItem = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const l of logs) {
      if (l.itemType !== "supplement") continue;
      const set = m.get(l.itemIdentity) ?? new Set<string>();
      set.add(l.date);
      m.set(l.itemIdentity, set);
    }
    return m;
  }, [logs]);

  const grids = useMemo(
    () =>
      supplements.map((item) => {
        const flipped = new Set(dates.filter((d) => toggled.has(`${item.identity}|${d}`)));
        const cells = paperCells({
          dates,
          today,
          createdDate: item.createdDate,
          schedule: schedules[item.identity],
          loggedDates: loggedByItem.get(item.identity) ?? new Set(),
          confirmedDays,
          toggled: flipped,
        });
        return { item, itemIdentity: item.identity, cells };
      }),
    [supplements, dates, toggled, today, schedules, loggedByItem, confirmedDays],
  );
  const plan = useMemo(() => paperSavePlan(grids, dates, today, confirmedDays), [grids, dates, today, confirmedDays]);
  const missed = grids.reduce((n, g) => n + g.cells.filter((c) => c.state === "missed").length, 0);
  const pastDays = dates.filter((d) => d <= today);
  const savedDays = pastDays.filter((d) => confirmedDays.has(d)).length;
  const canSave = ready && !readOnly && !busy && (plan.doses.length > 0 || plan.days.length > 0);
  const label = periodLabel(period, today);
  const leading = period.kind === "month" ? (new Date(`${period.start}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;

  function toggle(itemIdentity: string, date: string) {
    const key = `${itemIdentity}|${date}`;
    setToggled((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSave(plan.doses, plan.days);
      const done = new Set(dates);
      setToggled((prev) => new Set([...prev].filter((k) => !done.has(k.split("|")[1]))));
      setConfirming(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Try again.");
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  const status =
    savedDays === 0 ? "Not entered yet" : savedDays === pastDays.length ? "Saved from paper" : `${savedDays} of ${pastDays.length} days saved`;
  const doseWord = (n: number) => `${n} ${n === 1 ? "dose" : "doses"}`;
  const itemsWithDoses = new Set(plan.doses.map((d) => d.itemIdentity)).size;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <Segmented
          value={period.kind}
          onChange={(kind) => onPeriodChange(periodContaining(kind, today >= period.start && today <= periodEnd(period) ? today : period.start))}
          options={[
            ["week", "Week"],
            ["month", "Month"],
          ]}
          accent={accent}
        />
        <span className="text-xs" style={{ color: "var(--text-muted)" }}>
          {status}
        </span>
      </div>

      {supplements.length === 0 ? (
        <p className="px-4 text-sm" style={{ color: "var(--text-muted)" }}>
          No supplements yet.
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {grids.map(({ item, cells }) => {
          const schedule = schedules[item.identity];
          const taken = cells.filter((c) => c.state === "taken" || c.state === "logged").length;
          const expected = cells.filter((c) => c.state !== "unavailable" && c.state !== "off").length;
          const named = !schedule || schedule.kind === "days";
          return (
            <section key={item.identity} className="grouped-card px-3.5 pt-2.5 pb-2" aria-label={item.rawName}>
              <div className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                  {item.rawName}
                </span>
                <span className="shrink-0 text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
                  {named && !isUnscheduled(schedule) ? `${taken} of ${expected}` : `${scheduleLabel(schedule)} · ${taken} taken`}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-7" role="group" aria-label={`${item.rawName}, ${label}`}>
                {WEEKDAYS.map((d, i) => (
                  <span key={i} className="pb-0.5 text-center text-xs" style={{ color: "var(--text-muted)" }} aria-hidden>
                    {d}
                  </span>
                ))}
                {Array.from({ length: leading }, (_, i) => (
                  <span key={`blank-${i}`} />
                ))}
                {cells.map((cell) => (
                  <DayCell key={cell.date} cell={cell} accent={accent} disabled={readOnly || !ready || busy} onToggle={() => toggle(item.identity, cell.date)} />
                ))}
              </div>
            </section>
          );
          })}
        </div>
      )}

      {supplements.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="px-4 text-xs" style={{ color: "var(--text-muted)" }}>
            Scheduled days start as taken. Tap the days you missed; logged days stay as they are.
          </p>
          {error && (
            <p className="px-4 text-sm" role="alert" style={{ color: "var(--status-critical)" }}>
              {error}
            </p>
          )}
          <Button variant="tinted" accent={accent} disabled={!canSave} onClick={() => setConfirming(true)} className="w-full lg:w-64 lg:self-end">
            {plan.doses.length > 0 ? `Save ${doseWord(plan.doses.length)}` : plan.days.length > 0 ? "Save" : "Saved"}
          </Button>
        </div>
      )}

      {confirming && (
        <ConfirmDialog
          title={`Save ${label}?`}
          message={[
            plan.doses.length > 0
              ? `Adds ${doseWord(plan.doses.length)} across ${itemsWithDoses} ${itemsWithDoses === 1 ? "supplement" : "supplements"}, each on its own day.`
              : "Adds no doses.",
            missed > 0 ? `${missed} missed ${missed === 1 ? "day stays" : "days stay"} empty.` : null,
            "Days already logged aren't changed.",
          ]
            .filter(Boolean)
            .join(" ")}
          confirmLabel="Save"
          busy={busy}
          onConfirm={save}
          onClose={() => !busy && setConfirming(false)}
        />
      )}
    </div>
  );
}
