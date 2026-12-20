"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { MonthPicker } from "@/components/ui/DatePicker";
import { Segmented } from "@/components/ui/Segmented";
import { FormShell } from "@/components/ui/FormShell";
import { FormGroup } from "@/components/ui/FormGroup";
import { Sheet } from "@/components/ui/Sheet";
import { PrintSheetsSheet } from "@/components/log/PrintSheetsSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { settingsHref } from "@/components/manage/ManageSection";
import { addMonths, formatCount, monthLabel, repeatLabel } from "@/lib/aggregations/home";
import { BOTH, type HomeCount, type HomeEntry, type HomeTask } from "@/lib/supabase/homeTasks";
import type { HomePerson } from "@/lib/useHomeTasks";
import { SectionHeader } from "@/components/ui/ListSection";

/** The month the Home section shows, in the Log title row where the other
 * sections keep their day stepper. */
export function HomeMonthStepper({ month, onChange, thisMonth, today }: { month: string; onChange: (m: string) => void; thisMonth: string; today: string }) {
  return (
    <div className="control-surface flex h-9 shrink-0 items-center rounded-control lg:order-3 lg:ml-auto">
      <button
        type="button"
        onClick={() => onChange(addMonths(month, -1))}
        className="hit-slop flex h-9 w-10 items-center justify-center rounded-control"
        style={{ color: "var(--ui-accent)" }}
        aria-label="Previous month"
      >
        <ChevronIcon dir="left" size={15} />
      </button>
      <MonthPicker
        value={month}
        onChange={(v) => v && onChange(v)}
        max={thisMonth}
        title="Go to month"
        renderTrigger={(open) => (
          <button type="button" onClick={open} aria-label="Pick a month" className="flex h-9 min-w-24 shrink-0 items-center justify-center rounded-lg px-1.5">
            <span className="text-sm font-medium whitespace-nowrap" style={{ color: "var(--text-primary)" }}>
              {monthLabel(month, today)}
            </span>
          </button>
        )}
      />
      <button
        type="button"
        onClick={() => month < thisMonth && onChange(addMonths(month, 1))}
        disabled={month >= thisMonth}
        className="hit-slop flex h-9 w-10 items-center justify-center rounded-control disabled:opacity-30"
        style={{ color: "var(--ui-accent)" }}
        aria-label="Next month"
      >
        <ChevronIcon dir="right" size={15} />
      </button>
    </div>
  );
}

type Scope = "shared" | "personal";

function Dot({ color }: { color: string }) {
  return <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />;
}

/** One person's count on a row: the number in their colour on a soft tint
 * of it, the same width on every row so the columns line up. */
function CountTile({ value, color, ink }: { value: number | undefined; color: string; ink: string }) {
  const empty = value === undefined;
  return (
    <span
      className="flex h-7 min-w-10 items-center justify-center rounded-md px-1.5 text-sm font-medium tabular-nums"
      style={{
        color: empty ? "var(--text-muted)" : ink,
        background: empty ? "transparent" : `color-mix(in oklab, ${color} var(--tint-pct), transparent)`,
      }}
    >
      {empty ? "–" : formatCount(value)}
    </span>
  );
}

const DAY_FMT = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const TIME_FMT = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

function localDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dayHeading(iso: string, today: string): string {
  const day = localDate(iso);
  if (day === today) return "Today";
  const y = new Date(`${today}T12:00:00`);
  y.setDate(y.getDate() - 1);
  if (day === localDate(y.toISOString())) return "Yesterday";
  return DAY_FMT.format(new Date(iso));
}

/** Log → Home: each task's count for the month, per person, grouped by
 * category. A row opens a sheet to log more and see what was logged; the
 * last row opens the month's history. */
export function HomeTab({
  tasks,
  entries,
  counts,
  me,
  partner,
  both,
  month,
  today,
  accent,
  onAdd,
  onRemoveEntry,
}: {
  tasks: HomeTask[];
  entries: HomeEntry[];
  counts: HomeCount[];
  me: HomePerson;
  partner: HomePerson | null;
  both: HomePerson | null;
  month: string;
  today: string;
  accent: string;
  onAdd: (taskId: string, month: string, amounts: { personId: string; amount: number }[]) => Promise<void>;
  onRemoveEntry: (entry: HomeEntry) => Promise<void>;
}) {
  const active = useMemo(() => tasks.filter((t) => !t.archived), [tasks]);
  const hasShared = active.some((t) => t.shared);
  const hasPersonal = active.some((t) => !t.shared);
  const [scopeChoice, setScope] = useState<Scope>("shared");
  const scope: Scope = !hasShared ? "personal" : !hasPersonal ? "shared" : scopeChoice;
  const [openId, setOpenId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const monthEntries = useMemo(() => entries.filter((e) => e.month === month).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [entries, month]);
  const personById = useMemo(() => new Map([me, ...(partner ? [partner] : []), ...(both ? [both] : [])].map((p) => [p.id, p])), [me, partner, both]);

  const monthCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of counts) if (c.month === month) map.set(`${c.taskId}:${c.personId}`, c.count);
    return map;
  }, [counts, month]);

  const groups = useMemo(() => {
    const map = new Map<string, HomeTask[]>();
    for (const t of active) {
      if (t.shared !== (scope === "shared")) continue;
      const key = t.category || "Other";
      map.set(key, [...(map.get(key) ?? []), t]);
    }
    return [...map];
  }, [active, scope]);

  const people = (task: HomeTask) => (task.shared && partner ? [me, partner] : [me]);
  const addPeople = (task: HomeTask) => (task.shared && partner && both ? [me, partner, both] : people(task));
  /** A person's count for the month, together-times included; "Both" on
   * its own. Undefined when nothing was logged for them. */
  const countFor = (taskId: string, personId: string): number | undefined => {
    const own = monthCounts.get(`${taskId}:${personId}`);
    if (personId === BOTH) return own;
    const together = monthCounts.get(`${taskId}:${BOTH}`);
    return own === undefined && together === undefined ? undefined : (own ?? 0) + (together ?? 0);
  };
  const open = active.find((t) => t.id === openId) ?? null;

  if (active.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-center">
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          Add the tasks you count each month.
        </p>
        <Link href={settingsHref("Home")} className="text-sm font-medium" style={{ color: accent }}>
          Set up Home tasks
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {hasShared && hasPersonal && (
        <div className="lg:max-w-sm">
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              ["shared", "Shared"],
              ["personal", "Personal"],
            ]}
            accent={accent}
            fill
          />
        </div>
      )}

      {scope === "shared" && partner && (
        <p className="flex items-center gap-3 px-3.5 text-xs" style={{ color: "var(--text-muted)" }}>
          {[me, partner].map((p) => (
            <span key={p.id} className="flex items-center gap-1.5">
              <Dot color={p.color} />
              {p.name}
            </span>
          ))}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {groups.map(([category, list]) => (
          <section key={category} className="flex flex-col gap-1.5">
            <SectionHeader as="h2" className="px-3.5">
              {category}
            </SectionHeader>
            <div className="inset-rows grouped-card [--row-inset:0.875rem]">
              {list.map((task) => {
                const values = people(task).map((p) => ({ person: p, value: countFor(task.id, p.id) }));
                const counted = values.some((v) => v.value !== undefined);
                return (
                  <button key={task.id} type="button" onClick={() => setOpenId(task.id)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm" style={{ color: counted ? "var(--text-primary)" : "var(--text-secondary)" }}>
                        {task.name}
                      </span>
                      <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                        {repeatLabel(task)}
                      </span>
                    </span>
                    {counted ? (
                      <span className="flex shrink-0 items-center gap-1.5">
                        {values.map(({ person, value }) => (
                          <CountTile key={person.id} value={value} color={person.color} ink={person.ink} />
                        ))}
                      </span>
                    ) : (
                      <span className="shrink-0 text-sm" style={{ color: "var(--text-muted)" }}>
                        Not counted
                      </span>
                    )}
                    <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                      <ChevronIcon dir="right" size={14} />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="inset-rows grouped-card [--row-inset:0.875rem] lg:max-w-sm">
        <button type="button" onClick={() => setHistoryOpen(true)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left">
          <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
            History
          </span>
          <span className="shrink-0 text-sm tabular-nums" style={{ color: "var(--text-secondary)" }}>
            {monthEntries.length === 0 ? "Nothing yet" : `${monthEntries.length} ${monthEntries.length === 1 ? "entry" : "entries"}`}
          </span>
          <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
            <ChevronIcon dir="right" size={14} />
          </span>
        </button>
        <button type="button" onClick={() => setPrintOpen(true)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left">
          <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
            Print sheets
          </span>
          <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
            <ChevronIcon dir="right" size={14} />
          </span>
        </button>
      </div>

      {printOpen && <PrintSheetsSheet tasks={tasks} month={month} accent={accent} onClose={() => setPrintOpen(false)} />}

      {open && (
        <CountSheet
          key={open.id}
          task={open}
          people={addPeople(open)}
          totals={addPeople(open).map((p) => countFor(open.id, p.id) ?? null)}
          entries={monthEntries.filter((e) => e.taskId === open.id)}
          personById={personById}
          month={month}
          today={today}
          accent={accent}
          noPartner={open.shared && !partner}
          onAdd={(amounts) => onAdd(open.id, month, amounts)}
          onRemoveEntry={onRemoveEntry}
          onClose={() => setOpenId(null)}
        />
      )}
      {historyOpen && (
        <Sheet title={`${monthLabel(month, today)} history`} titleId="home-history-title" onClose={() => setHistoryOpen(false)}>
          {monthEntries.length === 0 ? (
            <p className="py-8 text-center text-sm" style={{ color: "var(--text-secondary)" }}>
              Nothing logged for {monthLabel(month, today)} yet.
            </p>
          ) : (
            <EntryList entries={monthEntries} taskById={new Map(tasks.map((t) => [t.id, t]))} personById={personById} today={today} onRemove={onRemoveEntry} />
          )}
        </Sheet>
      )}
    </div>
  );
}

function parseCount(text: string): number | null | "invalid" {
  const t = text.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > 999 || Math.round(n * 2) !== n * 2) return "invalid";
  return n;
}

/** Entries grouped by the day they were logged, newest first: who did it
 * and how many times, the task (in the month history), who added it and
 * when. Tapping one asks to delete it. */
function EntryList({
  entries,
  taskById,
  personById,
  today,
  onRemove,
}: {
  entries: HomeEntry[];
  taskById?: Map<string, HomeTask>;
  personById: Map<string, HomePerson>;
  today: string;
  onRemove: (entry: HomeEntry) => Promise<void>;
}) {
  const [confirm, setConfirm] = useState<HomeEntry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const days = useMemo(() => {
    const map = new Map<string, HomeEntry[]>();
    for (const e of entries) {
      const key = dayHeading(e.createdAt, today);
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    return [...map];
  }, [entries, today]);
  const nameOf = (id: string) => personById.get(id)?.name ?? "Someone else";
  const describe = (e: HomeEntry) =>
    `${taskById ? `${taskById.get(e.taskId)?.name ?? "Deleted task"}: ` : ""}${formatCount(e.amount)} for ${nameOf(e.personId)}, added by ${nameOf(e.addedBy)} on ${DAY_FMT.format(new Date(e.createdAt))} at ${TIME_FMT.format(new Date(e.createdAt))}.`;

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <p className="px-3.5 text-sm" style={{ color: "var(--status-critical)" }}>
          {error}
        </p>
      )}
      {days.map(([day, list]) => (
        <FormGroup key={day} title={day}>
          {list.map((e) => {
            const person = personById.get(e.personId);
            return (
              <button key={e.id} type="button" onClick={() => setConfirm(e)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left">
                <span
                  className="flex h-7 w-12 shrink-0 items-center justify-center rounded-md text-sm font-medium tabular-nums"
                  style={{
                    color: person?.ink ?? "var(--text-secondary)",
                    background: `color-mix(in oklab, ${person?.color ?? "var(--text-muted)"} var(--tint-pct), transparent)`,
                  }}
                >
                  {e.amount > 0 ? "+" : ""}
                  {formatCount(e.amount)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                    {taskById ? (taskById.get(e.taskId)?.name ?? "Deleted task") : nameOf(e.personId)}
                  </span>
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {taskById && personById.size > 1 ? `${nameOf(e.personId)} · ` : ""}
                    Added by {nameOf(e.addedBy)}
                  </span>
                </span>
                <span className="shrink-0 text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
                  {TIME_FMT.format(new Date(e.createdAt))}
                </span>
              </button>
            );
          })}
        </FormGroup>
      ))}
      {confirm && (
        <ConfirmDialog
          title="Delete this entry?"
          message={describe(confirm)}
          confirmLabel="Delete"
          destructive
          onConfirm={() => {
            const entry = confirm;
            setConfirm(null);
            setError(null);
            onRemove(entry).catch((err) => {
              console.error("home entry delete failed", err);
              setError("Couldn't delete that — try again in a moment.");
            });
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

/** A task's sheet: what to add this time per person (blank = nothing for
 * them), then the month's total and every entry logged for it. */
function CountSheet({
  task,
  people,
  totals,
  entries,
  personById,
  month,
  today,
  accent,
  noPartner,
  onAdd,
  onRemoveEntry,
  onClose,
}: {
  task: HomeTask;
  people: HomePerson[];
  totals: (number | null)[];
  entries: HomeEntry[];
  personById: Map<string, HomePerson>;
  month: string;
  today: string;
  accent: string;
  noPartner: boolean;
  onAdd: (amounts: { personId: string; amount: number }[]) => Promise<void>;
  onRemoveEntry: (entry: HomeEntry) => Promise<void>;
  onClose: () => void;
}) {
  const [texts, setTexts] = useState(() => people.map(() => ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const parsed = texts.map(parseCount);
  const invalid = parsed.some((p) => p === "invalid");
  const amounts = people.flatMap((p, i) => (typeof parsed[i] === "number" ? [{ personId: p.id, amount: parsed[i] as number }] : []));
  const label = monthLabel(month, today);
  const typed = texts.some((t) => t.trim() !== "");

  function step(i: number, delta: number) {
    const current = parsed[i];
    const base = typeof current === "number" ? current : 0;
    const next = Math.max(0, base + delta);
    setTexts((prev) => prev.map((t, j) => (j === i ? formatCount(next) : t)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || invalid || amounts.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      await onAdd(amounts);
      onClose();
    } catch (err) {
      console.error("home entry save failed", err);
      setError("Couldn't save that — try again in a moment.");
      setBusy(false);
    }
  }

  return (
    <FormShell
      title={label}
      onSubmit={handleSubmit}
      onCancel={() => (typed && !busy ? setConfirmDiscard(true) : onClose())}
      submitLabel="Add"
      submitDisabled={busy || invalid || amounts.length === 0}
      busy={busy}
      accent={accent}
    >
      <div className="flex flex-col gap-4">
        <div className="px-3.5">
          <p className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            {task.name}
          </p>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            {[task.category, repeatLabel(task)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <FormGroup
          title="Add"
          footer={invalid ? "Use whole or half numbers, like 3 or 3.5." : noPartner ? "Link a partner in Settings to count theirs too." : undefined}
        >
          {people.map((person, i) => (
            <div key={person.id} className="flex min-h-11 items-center gap-3 px-3.5 py-1.5">
              {people.length > 1 && <Dot color={person.color} />}
              <label htmlFor={`count-${person.id}`} className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
                {people.length > 1 ? person.name : "Times done"}
              </label>
              <button
                type="button"
                onClick={() => step(i, -1)}
                disabled={!(typeof parsed[i] === "number" && (parsed[i] as number) > 0)}
                className="control-surface hit-slop flex h-8 w-8 items-center justify-center rounded-control disabled:opacity-40"
                style={{ color: accent }}
                aria-label={`One less for ${person.name}`}
              >
                <MinusIcon size={14} />
              </button>
              <input
                id={`count-${person.id}`}
                value={texts[i]}
                onChange={(e) => setTexts((prev) => prev.map((t, j) => (j === i ? e.target.value : t)))}
                inputMode="decimal"
                placeholder="–"
                aria-invalid={parsed[i] === "invalid"}
                className="row-control w-10 bg-transparent text-center text-sm font-medium tabular-nums outline-none placeholder:text-[color:var(--text-muted)]"
                style={{ color: parsed[i] === "invalid" ? "var(--status-critical)" : "var(--text-primary)" }}
              />
              <button
                type="button"
                onClick={() => step(i, 1)}
                className="control-surface hit-slop flex h-8 w-8 items-center justify-center rounded-control"
                style={{ color: accent }}
                aria-label={`One more for ${person.name}`}
              >
                <PlusIcon size={14} />
              </button>
            </div>
          ))}
        </FormGroup>
        {error && (
          <p className="px-3.5 text-sm" style={{ color: "var(--status-critical)" }}>
            {error}
          </p>
        )}
        {entries.length > 0 && (
          <>
            <FormGroup title={`${label} so far`} footer={people.some((p) => p.id === BOTH) ? "Together counts once for each of you." : undefined}>
              {people.map((person, i) => (
                <div key={person.id} className="flex min-h-11 items-center gap-3 px-3.5 py-1.5">
                  {people.length > 1 && <Dot color={person.color} />}
                  <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
                    {people.length > 1 ? person.name : "Times done"}
                  </span>
                  <span className="text-sm font-medium tabular-nums" style={{ color: totals[i] === null ? "var(--text-muted)" : person.ink }}>
                    {totals[i] === null ? "–" : formatCount(totals[i] as number)}
                  </span>
                </div>
              ))}
            </FormGroup>
            <EntryList entries={entries} personById={personById} today={today} onRemove={onRemoveEntry} />
          </>
        )}
      </div>
      {confirmDiscard && (
        <ConfirmDialog
          title="Discard changes?"
          message="What you typed won't be added."
          confirmLabel="Discard"
          destructive
          onConfirm={() => {
            setConfirmDiscard(false);
            onClose();
          }}
          onClose={() => setConfirmDiscard(false)}
        />
      )}
    </FormShell>
  );
}
