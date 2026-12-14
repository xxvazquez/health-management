"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { MonthPicker } from "@/components/ui/DatePicker";
import { Segmented } from "@/components/ui/Segmented";
import { FormShell } from "@/components/ui/FormShell";
import { FormGroup } from "@/components/ui/FormGroup";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { settingsHref } from "@/components/manage/ManageSection";
import { addMonths, formatCount, monthLabel, repeatLabel } from "@/lib/aggregations/home";
import type { HomeCount, HomeTask } from "@/lib/supabase/homeTasks";
import type { HomePerson } from "@/lib/useHomeTasks";

/** The month the Home section shows, in the Log title row where the other
 * sections keep their day stepper. */
export function HomeMonthStepper({ month, onChange, thisMonth, today }: { month: string; onChange: (m: string) => void; thisMonth: string; today: string }) {
  return (
    <div className="control-surface flex h-9 shrink-0 items-center rounded-[10px] lg:order-3 lg:ml-auto">
      <button
        type="button"
        onClick={() => onChange(addMonths(month, -1))}
        className="hit-slop flex h-9 w-10 items-center justify-center rounded-[10px]"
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
        className="hit-slop flex h-9 w-10 items-center justify-center rounded-[10px] disabled:opacity-30"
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

/** Log → Home: each task's count for the month, per person, grouped by
 * category. A row opens a sheet to change the numbers. */
export function HomeTab({
  tasks,
  counts,
  me,
  partner,
  month,
  today,
  accent,
  onSetCount,
}: {
  tasks: HomeTask[];
  counts: HomeCount[];
  me: HomePerson;
  partner: HomePerson | null;
  month: string;
  today: string;
  accent: string;
  onSetCount: (taskId: string, personId: string, month: string, value: number | null) => Promise<void>;
}) {
  const active = useMemo(() => tasks.filter((t) => !t.archived), [tasks]);
  const hasShared = active.some((t) => t.shared);
  const hasPersonal = active.some((t) => !t.shared);
  const [scopeChoice, setScope] = useState<Scope>("shared");
  const scope: Scope = !hasShared ? "personal" : !hasPersonal ? "shared" : scopeChoice;
  const [openId, setOpenId] = useState<string | null>(null);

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
            <h2 className="px-3.5 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
              {category}
            </h2>
            <div className="inset-rows rounded-xl border [--row-inset:0.875rem]" style={{ borderColor: "var(--border-hairline)", background: "var(--surface-1)" }}>
              {list.map((task) => {
                const values = people(task).map((p) => ({ person: p, value: monthCounts.get(`${task.id}:${p.id}`) }));
                const counted = values.some((v) => v.value !== undefined);
                return (
                  <button key={task.id} type="button" onClick={() => setOpenId(task.id)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left">
                    <span className="min-w-0 flex-1 text-sm" style={{ color: counted ? "var(--text-primary)" : "var(--text-secondary)" }}>
                      {task.name}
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

      {open && (
        <CountSheet
          key={open.id}
          task={open}
          people={people(open)}
          values={people(open).map((p) => monthCounts.get(`${open.id}:${p.id}`) ?? null)}
          month={month}
          today={today}
          accent={accent}
          noPartner={open.shared && !partner}
          onSave={async (next) => {
            const ps = people(open);
            await Promise.all(ps.map((p, i) => onSetCount(open.id, p.id, month, next[i])));
          }}
          onClose={() => setOpenId(null)}
        />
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

function CountSheet({
  task,
  people,
  values,
  month,
  today,
  accent,
  noPartner,
  onSave,
  onClose,
}: {
  task: HomeTask;
  people: HomePerson[];
  values: (number | null)[];
  month: string;
  today: string;
  accent: string;
  noPartner: boolean;
  onSave: (next: (number | null)[]) => Promise<void>;
  onClose: () => void;
}) {
  const [texts, setTexts] = useState(() => values.map((v) => (v === null ? "" : formatCount(v))));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const parsed = texts.map(parseCount);
  const invalid = parsed.some((p) => p === "invalid");
  const counted = values.some((v) => v !== null);
  const label = monthLabel(month, today);

  async function run(next: (number | null)[]) {
    setBusy(true);
    setError(null);
    try {
      await onSave(next);
      onClose();
    } catch (err) {
      console.error("home count save failed", err);
      setError("Couldn't save that — try again in a moment.");
      setBusy(false);
    }
  }

  function step(i: number, delta: number) {
    const current = parsed[i];
    const base = typeof current === "number" ? current : 0;
    const next = Math.max(0, base + delta);
    setTexts((prev) => prev.map((t, j) => (j === i ? formatCount(next) : t)));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || invalid) return;
    void run(parsed as (number | null)[]);
  }

  return (
    <FormShell title={label} onSubmit={handleSubmit} onCancel={onClose} submitLabel="Done" submitDisabled={busy || invalid} busy={busy} accent={accent}>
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
                className="control-surface hit-slop flex h-8 w-8 items-center justify-center rounded-[10px] disabled:opacity-40"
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
                className="control-surface hit-slop flex h-8 w-8 items-center justify-center rounded-[10px]"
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
        {counted && (
          <FormGroup>
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={busy}
              className="flex min-h-11 w-full items-center justify-center text-sm disabled:opacity-40"
              style={{ color: "var(--status-critical)" }}
            >
              Clear {label}&rsquo;s count
            </button>
          </FormGroup>
        )}
      </div>
      {confirmClear && (
        <ConfirmDialog
          title={`Clear ${label}’s count?`}
          message={`${task.name} will show as not counted.`}
          confirmLabel="Clear"
          destructive
          onConfirm={() => {
            setConfirmClear(false);
            void run(people.map(() => null));
          }}
          onClose={() => setConfirmClear(false)}
        />
      )}
    </FormShell>
  );
}
