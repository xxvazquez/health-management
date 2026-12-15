"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { useDoctors } from "@/lib/useDoctors";
import type { DoctorFollowUpTask, DoctorSpecialty } from "@/lib/supabase/doctors";
import type { CareEntry } from "@/lib/supabase/careLog";
import type { LabMarker, LabPanel } from "@/lib/supabase/labs";
import { displayUnit } from "@/lib/supabase/labs";
import { resolveSpecialtyNames } from "@/lib/doctors";
import { effectiveRange, lastDraw, rangeBar, type DrawSummary, type LastTestItem } from "@/lib/aggregations/labs";
import { addDaysToDate } from "@/lib/aggregations/common";
import { useToday } from "@/lib/useToday";
import { SectionHeader } from "@/components/ui/ListSection";
import { DatePicker } from "@/components/ui/DatePicker";
import { ChevronIcon } from "@/components/ui/icons";
import { FormShell } from "@/components/ui/FormShell";
import { FormGroup } from "@/components/ui/FormGroup";
import { Field } from "@/components/ui/Field";
import { RowMenu } from "@/components/ui/RowMenu";
import { FollowUpTick } from "./AppointmentList";
import { useIsDesktop } from "./MedicalSplit";
import { AppointmentForm } from "./AppointmentForm";
import { FollowUpTaskSheet } from "./FollowUpTaskRow";
import { CARE_KIND_LABEL, CareEntryForm } from "./careEntries";
import { fmtNum } from "./LabsOverview";
import { optimalStatusColor } from "./labStatus";
import { formatShortDate } from "./shared";

type DoctorsApi = ReturnType<typeof useDoctors>;
export type HealthSection = "visits" | "results" | "vitals" | "doctors";
export type OverviewAddMode = null | "upcoming" | "appointment" | "note";

interface LabsData {
  loading: boolean;
  error: boolean;
  panels: { data: LabPanel[] };
  markers: { data: LabMarker[] };
}
interface VitalsData {
  bp: { data: { measuredAt: string }[] };
  weight: { data: { measuredAt: string }[] };
}

const key = (name: string) => name.trim().toLowerCase();
/** Items shown per visit before the rest fold into a "more" row. */
const VISIT_ITEMS = 3;
/** Out-of-range results listed under the blood test; the rest are a tap away. */
const OUT_ROWS = 4;

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

function inDays(today: string, date: string): string {
  const n = daysBetween(today, date);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n < 14) return `in ${n} days`;
  if (n < 60) return `in ${Math.round(n / 7)} weeks`;
  return `in ${Math.round(n / 30)} months`;
}

function Caption({ children, meta }: { children: ReactNode; meta?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-3.5">
      <SectionHeader as="h2">{children}</SectionHeader>
      {meta && (
        <span className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
          {meta}
        </span>
      )}
    </div>
  );
}

function LinkRow({ label, value, onClick }: { label: string; value?: ReactNode; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex min-h-11 w-full items-center gap-3 px-3.5 text-left text-sm">
        <span className="min-w-0 flex-1" style={{ color: "var(--text-primary)" }}>
          {label}
        </span>
        {value != null && (
          <span className="shrink-0 tabular-nums" style={{ color: "var(--text-muted)" }}>
            {value}
          </span>
        )}
        <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
          <ChevronIcon size={14} />
        </span>
      </button>
    </li>
  );
}

function SpeechIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5h16v11H9l-5 4z" />
    </svg>
  );
}

function TaskRow({ task, today, from, onComplete, onOpen }: { task: DoctorFollowUpTask; today: string; from: string | null; onComplete: () => void; onOpen: () => void }) {
  const late = task.dueDate && task.dueDate < today ? daysBetween(task.dueDate, today) : 0;
  const sub = ["To do", from && `from ${from}`, !late && task.dueDate && `due ${formatShortDate(task.dueDate)}`].filter(Boolean).join(" · ");
  return (
    <li className="flex min-h-11 items-center gap-3 px-3.5">
      <FollowUpTick label={task.description} onComplete={onComplete} />
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 text-left">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm" style={{ color: "var(--text-primary)" }}>
            {task.description}
          </span>
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
            {sub}
          </span>
        </span>
        {late > 0 && (
          <span className="shrink-0 text-xs font-semibold tabular-nums" style={{ color: "var(--status-critical)" }}>
            {late} {late === 1 ? "day" : "days"} late
          </span>
        )}
      </button>
    </li>
  );
}

function RaiseRow({ entry, onOpen }: { entry: CareEntry; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2.5 text-left">
        <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center" style={{ color: "var(--text-muted)" }}>
          <SpeechIcon />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm" style={{ color: "var(--text-primary)" }}>
            {entry.title}
          </span>
          <span className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
            {CARE_KIND_LABEL[entry.kind]} · {formatShortDate(entry.happenedOn)}
          </span>
        </span>
      </button>
    </li>
  );
}

// --- Coming up ----------------------------------------------------------

interface VisitPlan {
  specialty: DoctorSpecialty;
  date: string;
  tasks: DoctorFollowUpTask[];
  raise: CareEntry[];
  prepareDoctorId: string | null;
}

function VisitCard({
  plan,
  primary,
  today,
  accent,
  onSetDate,
  onCompleteTask,
  onOpenTask,
  onOpenEntry,
  onAddToVisit,
  onMore,
}: {
  plan: VisitPlan;
  primary: boolean;
  today: string;
  accent: string;
  onSetDate: (date: string | null) => void;
  onCompleteTask: (id: string) => void;
  onOpenTask: (task: DoctorFollowUpTask) => void;
  onOpenEntry: (entry: CareEntry) => void;
  onAddToVisit: () => void;
  onMore: () => void;
}) {
  const shownTasks = plan.tasks.slice(0, VISIT_ITEMS);
  const shownRaise = plan.raise.slice(0, Math.max(0, VISIT_ITEMS - shownTasks.length));
  const hidden = plan.tasks.length + plan.raise.length - shownTasks.length - shownRaise.length;
  return (
    <div className="grouped-card overflow-hidden [&>div:first-child]:block">
      <DatePicker
        value={plan.date}
        onChange={(v) => onSetDate(v || null)}
        optional
        title={`Next ${plan.specialty.name} appointment`}
        renderTrigger={(open) => (
          <button type="button" onClick={open} className={`flex w-full items-end gap-3 px-3.5 text-left ${primary ? "pt-4 pb-3.5" : "pt-3 pb-2.5"}`}>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              {primary ? (
                <>
                  <span className="text-2xl leading-tight font-semibold tracking-tight tabular-nums" style={{ color: "var(--text-primary)" }}>
                    {formatShortDate(plan.date, { weekday: true })}
                  </span>
                  <span className="text-sm" style={{ color: "var(--text-secondary)" }}>
                    {plan.specialty.name}
                  </span>
                </>
              ) : (
                <span className="flex items-baseline gap-2">
                  <span className="text-base font-semibold tabular-nums" style={{ color: "var(--text-primary)" }}>
                    {formatShortDate(plan.date, { weekday: true })}
                  </span>
                  <span className="truncate text-sm" style={{ color: "var(--text-secondary)" }}>
                    {plan.specialty.name}
                  </span>
                </span>
              )}
            </span>
            <span className="shrink-0 pb-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
              {inDays(today, plan.date)}
            </span>
          </button>
        )}
      />
      {(shownTasks.length > 0 || shownRaise.length > 0 || primary) && (
        <ul className="inset-rows flex flex-col border-t" style={{ borderColor: "var(--border-hairline)" }}>
          {shownTasks.map((t) => (
            <TaskRow key={t.id} task={t} today={today} from={null} onComplete={() => onCompleteTask(t.id)} onOpen={() => onOpenTask(t)} />
          ))}
          {shownRaise.map((e) => (
            <RaiseRow key={e.id} entry={e} onOpen={() => onOpenEntry(e)} />
          ))}
          {hidden > 0 && <LinkRow label={`${hidden} more for this visit`} onClick={onMore} />}
          {primary && (
            <li>
              <button type="button" onClick={onAddToVisit} className="flex min-h-11 w-full items-center gap-3 px-3.5 text-left text-sm" style={{ color: accent }}>
                <span className="flex w-[18px] justify-center text-lg leading-none" aria-hidden="true">
                  +
                </span>
                Add something to raise
              </button>
            </li>
          )}
        </ul>
      )}
      {primary && plan.prepareDoctorId && (
        <div className="px-3.5 pb-3.5">
          <Link
            href={`/medical/summary/?doctor=${plan.prepareDoctorId}`}
            className="flex min-h-11 items-center justify-center rounded-control text-sm font-semibold"
            style={{ background: `color-mix(in oklab, ${accent} var(--tint-pct), transparent)`, color: accent }}
          >
            Prepare for this visit
          </Link>
        </div>
      )}
    </div>
  );
}

/** Book the next appointment for a doctor type: the date lives on the
 * specialty, as the Visits list has always kept it. */
function UpcomingSheet({ api, accent, onClose }: { api: DoctorsApi; accent: string; onClose: () => void }) {
  const today = useToday();
  const options = api.specialties.data.filter((s) => !s.isArchived).sort((a, b) => a.name.localeCompare(b.name));
  const [name, setName] = useState(options.find((s) => !s.nextAppointmentDate)?.name ?? options[0]?.name ?? "");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const current = options.find((s) => s.name === name)?.nextAppointmentDate ?? null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name || !date || busy) return;
    setBusy(true);
    try {
      await api.specialties.setNextAppointment(name, date);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormShell title="Upcoming appointment" onSubmit={submit} onCancel={onClose} submitLabel="Add" submitDisabled={!name || !date} busy={busy} accent={accent}>
      <FormGroup>
        <Field label="Doctor type" inline hint={current ? `Replaces ${formatShortDate(current, { weekday: true })}` : undefined}>
          <RowMenu value={name} options={options.map((s) => ({ value: s.name, label: s.name }))} onChange={setName} ariaLabel="Doctor type" accent={accent} />
        </Field>
        <Field label="Date" inline plain>
          <DatePicker value={date} onChange={setDate} min={today} title="Appointment date" />
        </Field>
      </FormGroup>
    </FormShell>
  );
}

// --- Blood test ---------------------------------------------------------

/** "High · was 2.9 in Mar" — the status in words (the colour alone isn't
 * enough) and the reading before, with its year only when it isn't this one. */
function previousNote(item: LastTestItem): string {
  const label = item.status === "high" ? "High" : "Low";
  const prev = item.previous;
  if (!prev) return label;
  const d = new Date(`${prev.measuredOn}T00:00:00`);
  const when = d.toLocaleDateString(undefined, { month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
  return `${label} · was ${fmtNum(prev.value)} in ${when}`;
}

/** A result against its normal band: the band sits in the middle of the
 * track and the dot shows how far outside it the value landed. */
function RangeTrack({ item }: { item: LastTestItem }) {
  const { low, high } = effectiveRange(item.marker);
  const bar = rangeBar(low, high);
  if (!bar) return null;
  return (
    <span className="relative h-2.5 w-16 shrink-0" aria-hidden="true">
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2" style={{ background: "var(--border-hairline)" }} />
      <span className="absolute inset-y-0 rounded-[3px]" style={{ left: `${bar.bandLeftPct}%`, right: `${100 - bar.bandRightPct}%`, background: "var(--band-good-strong)" }} />
      <span className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${bar.pct(item.value)}%`, background: optimalStatusColor(item.status), boxShadow: "0 0 0 1.5px var(--surface-1)" }} />
    </span>
  );
}

function BloodTestCard({
  labs,
  draw,
  onOpen,
  onOpenMarker,
  onAdd,
}: {
  labs: LabsData;
  draw: DrawSummary | null;
  onOpen: () => void;
  onOpenMarker: (markerId: string) => void;
  onAdd: () => void;
}) {
  const markerCount = labs.markers.data.filter((m) => m.results.length > 0).length;

  if (labs.error) {
    return (
      <div className="grouped-card px-3.5 py-3 text-sm" style={{ color: "var(--text-secondary)" }}>
        Blood results couldn’t load.
      </div>
    );
  }
  if (labs.loading) return <div className="grouped-card h-40 animate-pulse" aria-hidden="true" />;
  if (!draw) {
    return (
      <ul className="inset-rows flex flex-col grouped-card">
        <li className="px-3.5 py-3 text-sm" style={{ color: "var(--text-secondary)" }}>
          No blood results yet.
        </li>
        <LinkRow label="Add results" onClick={onAdd} />
      </ul>
    );
  }
  const outCount = draw.high + draw.low;
  const ranged = draw.inRange + outCount;
  const headline =
    ranged === 0 ? `${draw.measured} ${draw.measured === 1 ? "result" : "results"}, none with a range` : outCount === 0 ? `All ${ranged} in range` : `${outCount} outside the range`;
  return (
    <div className="grouped-card overflow-hidden">
      <div className="flex flex-col gap-3 px-3.5 pt-3.5 pb-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            {headline}
          </span>
          {ranged > 0 && (
            <span className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
              {draw.high > 0 && <span className="font-semibold" style={{ color: optimalStatusColor("high") }}>{draw.high} high</span>}
              {draw.high > 0 && draw.low > 0 && " · "}
              {draw.low > 0 && <span className="font-semibold" style={{ color: optimalStatusColor("low") }}>{draw.low} low</span>}
              {outCount > 0 && " · "}
              {draw.inRange} in range
              {draw.measured > ranged && ` · ${draw.measured - ranged} without a range`}
            </span>
          )}
        </div>
      </div>
      <ul className="inset-rows flex flex-col border-t" style={{ borderColor: "var(--border-hairline)" }}>
        {draw.out.slice(0, OUT_ROWS).map((item) => {
          const unit = displayUnit(item.marker.unit);
          const color = optimalStatusColor(item.status);
          return (
            <li key={item.marker.id}>
              <button type="button" onClick={() => onOpenMarker(item.marker.id)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm" style={{ color: "var(--text-primary)" }}>
                    {item.marker.name}
                  </span>
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {previousNote(item)}
                  </span>
                </span>
                <RangeTrack item={item} />
                <span className="shrink-0 text-right text-sm whitespace-nowrap tabular-nums">
                  <span className="font-semibold" style={{ color }}>
                    {fmtNum(item.value)}
                  </span>
                  {unit && (
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {" "}
                      {unit}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
        <LinkRow
          label="All results"
          value={draw.out.length > OUT_ROWS ? `${draw.out.length - OUT_ROWS} more outside` : `${markerCount} ${markerCount === 1 ? "marker" : "markers"}`}
          onClick={onOpen}
        />
      </ul>
    </div>
  );
}

// --- Visits ---------------------------------------------------------------

const MONTH_INITIAL = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/** Vertical offsets (px) a dot can take when it would overlap a neighbour. */
const DOT_TIERS = [0, -9, 9, -18, 18];

/** Places dots on a line (x in %), moving each one that would touch an
 * earlier dot to the first free tier above or below it. */
export function stackDots(xs: number[], gap = 1.6): { x: number; dy: number }[] {
  const placed: { x: number; dy: number }[] = [];
  for (const x of xs) {
    const taken = new Set(placed.filter((p) => Math.abs(p.x - x) < gap).map((p) => p.dy));
    placed.push({ x, dy: DOT_TIERS.find((t) => !taken.has(t)) ?? DOT_TIERS[DOT_TIERS.length - 1] });
  }
  return placed;
}

function VisitTimeline({ today, past, upcoming }: { today: string; past: string[]; upcoming: string[] }) {
  const start = addDaysToDate(today, -365);
  const end = addDaysToDate(today, 61);
  const span = daysBetween(start, end);
  const pct = (d: string) => (daysBetween(start, d) / span) * 100;
  const months: { label: string; pct: number }[] = [];
  const [y0, m0] = start.split("-").map(Number);
  for (let i = 0; i < 15; i++) {
    const y = y0 + Math.floor((m0 - 1 + i) / 12);
    const m = (m0 - 1 + i) % 12;
    const first = `${y}-${String(m + 1).padStart(2, "0")}-01`;
    const mid = `${y}-${String(m + 1).padStart(2, "0")}-15`;
    if (first > start && mid < end) months.push({ label: MONTH_INITIAL[m], pct: pct(mid) });
  }
  const placed = stackDots([...past].sort().map(pct));
  return (
    <div className="relative h-[58px]" role="img" aria-label={`${past.length} visits in the last 12 months`}>
      <span className="absolute inset-x-0 top-[15px] h-0.5 rounded-full" style={{ background: "var(--border-hairline)" }} />
      {months.map((m, i) => (
        <span key={i} className="absolute top-[42px] -translate-x-1/2 text-xs" style={{ left: `${m.pct}%`, color: "var(--text-muted)" }} aria-hidden="true">
          {m.label}
        </span>
      ))}
      {placed.map((p, i) => (
        <span
          key={i}
          className="absolute h-2 w-2 -translate-x-1/2 rounded-full"
          style={{ left: `${p.x}%`, top: 12 + p.dy, background: "var(--text-secondary)", boxShadow: "0 0 0 2px var(--surface-1)" }}
        />
      ))}
      <span className="absolute top-2 h-4 w-0.5 -translate-x-1/2 rounded-full" style={{ left: `${pct(today)}%`, background: "var(--text-primary)" }} />
      {upcoming
        .filter((d) => d <= end)
        .map((d) => (
          <span
            key={d}
            className="absolute top-3 h-2 w-2 -translate-x-1/2 rounded-full"
            style={{ left: `${pct(d)}%`, background: "var(--surface-1)", boxShadow: "inset 0 0 0 2px var(--ui-accent), 0 0 0 2px var(--surface-1)" }}
          />
        ))}
    </div>
  );
}

// --- Overview -------------------------------------------------------------

/** Health's first screen: the coming visits with what to do and raise at
 * each, the last blood test against its ranges, the year's visits, and the
 * way into each full list. */
export function HealthOverview({
  api,
  labs,
  vitals,
  accent,
  add,
  setAdd,
  onOpen,
  onOpenMarker,
  onOpenVisit,
  onAddResults,
}: {
  api: DoctorsApi;
  labs: LabsData;
  vitals: VitalsData;
  accent: string;
  add: OverviewAddMode;
  setAdd: (mode: OverviewAddMode) => void;
  onOpen: (section: HealthSection) => void;
  onOpenMarker: (markerId: string) => void;
  onOpenVisit: (visitId: string) => void;
  onAddResults: () => void;
}) {
  const today = useToday();
  const desktop = useIsDesktop();
  const [taskSheet, setTaskSheet] = useState<DoctorFollowUpTask | null>(null);
  const [editingEntry, setEditingEntry] = useState<CareEntry | null>(null);
  const [raiseFor, setRaiseFor] = useState<string[] | null>(null);

  const appointments = api.appointments.data;
  const apptById = useMemo(() => new Map(appointments.map((a) => [a.id, a])), [appointments]);

  const { plans, passed, otherTasks } = useMemo(() => {
    const open = api.tasks.data.filter((t) => !t.completedAt);
    const byDue = (a: DoctorFollowUpTask, b: DoctorFollowUpTask) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
    const dated = api.specialties.data.filter((s) => !s.isArchived && s.nextAppointmentDate);
    const upcoming = dated.filter((s) => (s.nextAppointmentDate as string) >= today).sort((a, b) => (a.nextAppointmentDate as string).localeCompare(b.nextAppointmentDate as string));
    const claimed = new Set<string>();
    const plans: VisitPlan[] = upcoming.map((s) => {
      const visits = appointments.filter((a) => key(a.specialty) === key(s.name)).sort((a, b) => b.appointmentAt.localeCompare(a.appointmentAt));
      const lastVisit = visits.find((a) => a.appointmentAt.slice(0, 10) < today)?.appointmentAt.slice(0, 10) ?? null;
      const tasks = open.filter((t) => !claimed.has(t.id) && key(apptById.get(t.appointmentId)?.specialty ?? "") === key(s.name)).sort(byDue);
      tasks.forEach((t) => claimed.add(t.id));
      const raise = api.careLog.data
        .filter((e) => e.specialtyIds.includes(s.id) && (!lastVisit || e.happenedOn > lastVisit))
        .sort((a, b) => b.happenedOn.localeCompare(a.happenedOn));
      const prepareDoctorId = visits[0]?.doctorId ?? api.doctors.data.find((d) => key(d.specialty) === key(s.name))?.id ?? null;
      return { specialty: s, date: s.nextAppointmentDate as string, tasks, raise, prepareDoctorId };
    });
    return {
      plans,
      passed: dated.filter((s) => (s.nextAppointmentDate as string) < today),
      otherTasks: open.filter((t) => !claimed.has(t.id)).sort(byDue),
    };
  }, [api.tasks.data, api.specialties.data, api.careLog.data, api.doctors.data, appointments, apptById, today]);

  const draw = useMemo(() => lastDraw(labs.markers.data), [labs.markers.data]);
  const yearAgo = addDaysToDate(today, -365);
  const pastDates = appointments.map((a) => a.appointmentAt.slice(0, 10)).filter((d) => d >= yearAgo && d <= today);
  const recent = [...appointments].sort((a, b) => b.appointmentAt.localeCompare(a.appointmentAt)).slice(0, 3);
  const latestVital = [...vitals.bp.data, ...vitals.weight.data].reduce<string | null>((a, r) => (!a || r.measuredAt > a ? r.measuredAt : a), null);
  const specialtyOptions = resolveSpecialtyNames(
    api.specialties.data,
    appointments.map((a) => a.specialty),
    api.doctors.data.map((d) => d.specialty),
  );

  const taskOwner = (t: DoctorFollowUpTask) => apptById.get(t.appointmentId)?.specialty ?? null;

  const comingUp = (
    <section className="flex flex-col gap-2.5">
      <Caption>Coming up</Caption>
      {plans.map((plan, i) => (
        <VisitCard
          key={plan.specialty.id}
          plan={plan}
          primary={i === 0}
          today={today}
          accent={accent}
          onSetDate={(d) => void api.specialties.setNextAppointment(plan.specialty.name, d)}
          onCompleteTask={(id) => void api.tasks.setComplete(id, true)}
          onOpenTask={setTaskSheet}
          onOpenEntry={setEditingEntry}
          onAddToVisit={() => setRaiseFor([plan.specialty.id])}
          onMore={() => onOpen("visits")}
        />
      ))}
      {plans.length === 0 && (
        <div className="grouped-card flex min-h-11 items-center gap-3 px-3.5 text-sm">
          <span className="min-w-0 flex-1" style={{ color: "var(--text-secondary)" }}>
            No appointment booked
          </span>
          <button type="button" onClick={() => setAdd("upcoming")} className="-mr-3.5 flex min-h-11 min-w-11 items-center justify-center px-3.5 font-medium" style={{ color: accent }}>
            Add
          </button>
        </div>
      )}
      {passed.length > 0 && (
        <ul className="inset-rows flex flex-col grouped-card">
          {passed.map((s) => (
            <li key={s.id} className="[&>div]:block">
              <DatePicker
                value={s.nextAppointmentDate ?? ""}
                onChange={(v) => void api.specialties.setNextAppointment(s.name, v || null)}
                optional
                title={`Next ${s.name} appointment`}
                renderTrigger={(open) => (
                  <button type="button" onClick={open} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                        {s.name}
                      </span>
                      <span className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
                        Was booked for {formatShortDate(s.nextAppointmentDate as string, { weekday: true })} · set the next date
                      </span>
                    </span>
                    <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                      <ChevronIcon size={14} />
                    </span>
                  </button>
                )}
              />
            </li>
          ))}
        </ul>
      )}
      {otherTasks.length > 0 && (
        <>
          <div className="mt-2">
            <Caption>Other to-dos</Caption>
          </div>
          <ul className="inset-rows flex flex-col grouped-card">
            {otherTasks.slice(0, VISIT_ITEMS).map((t) => (
              <TaskRow key={t.id} task={t} today={today} from={taskOwner(t)} onComplete={() => void api.tasks.setComplete(t.id, true)} onOpen={() => setTaskSheet(t)} />
            ))}
            {otherTasks.length > VISIT_ITEMS && <LinkRow label={`${otherTasks.length - VISIT_ITEMS} more`} onClick={() => onOpen("visits")} />}
          </ul>
        </>
      )}
    </section>
  );
  const bloodTest = (
    <section className="flex flex-col gap-2.5">
      <Caption meta={draw && !labs.loading && !labs.error ? `${formatShortDate(draw.date)} · ${draw.measured} ${draw.measured === 1 ? "result" : "results"}` : null}>
        Last blood test
      </Caption>
      <BloodTestCard labs={labs} draw={draw} onOpen={() => onOpen("results")} onOpenMarker={onOpenMarker} onAdd={onAddResults} />
    </section>
  );
  const visitsSection = (
    <section className="flex flex-col gap-2.5">
      <Caption meta={appointments.length > 0 ? `${pastDates.length} in the last 12 months` : null}>Visits</Caption>
      <div className="grouped-card overflow-hidden">
        {appointments.length > 0 && (
          <div className="px-3.5 pt-3.5 pb-1.5">
            <VisitTimeline today={today} past={pastDates} upcoming={plans.map((p) => p.date)} />
          </div>
        )}
        <ul className="inset-rows flex flex-col border-t" style={{ borderColor: "var(--border-hairline)" }}>
          {recent.length === 0 && (
            <li className="px-3.5 py-3 text-sm " style={{ color: "var(--text-secondary)" }}>
              No visits logged yet.
            </li>
          )}
          {recent.map((a) => (
            <li key={a.id} style={{ borderColor: "var(--border-hairline)" }}>
              <button type="button" onClick={() => onOpenVisit(a.id)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm" style={{ color: "var(--text-primary)" }}>
                    {a.specialty}
                  </span>
                  {a.reason && (
                    <span className="truncate text-xs" style={{ color: "var(--text-muted)" }}>
                      {a.reason}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-sm tabular-nums" style={{ color: "var(--text-muted)" }}>
                  {formatShortDate(a.appointmentAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <ul className="flex flex-col border-t" style={{ borderColor: "var(--border-hairline)" }}>
          {appointments.length > 0 ? (
            <LinkRow label="All visits" value={appointments.length} onClick={() => onOpen("visits")} />
          ) : (
            <LinkRow label="Log a past visit" onClick={() => setAdd("appointment")} />
          )}
        </ul>
      </div>
    </section>
  );
  const moreLinks = (
    <ul className="inset-rows flex flex-col grouped-card overflow-hidden">
      <LinkRow label="Doctors" value={api.doctors.data.length} onClick={() => onOpen("doctors")} />
      <LinkRow label="Blood pressure and weight" value={latestVital ? `Last ${formatShortDate(latestVital)}` : "None yet"} onClick={() => onOpen("vitals")} />
    </ul>
  );

  // Desktop packs two independent columns; a phone reads top to bottom.

  return (
    <div className="flex flex-col gap-7">
      {add === "upcoming" && <UpcomingSheet api={api} accent={accent} onClose={() => setAdd(null)} />}
      {add === "appointment" && (
        <AppointmentForm
          accent={accent}
          doctors={api.doctors.data}
          specialtyOptions={specialtyOptions}
          onCreate={async (input) => {
            await api.appointments.log(input);
            setAdd(null);
          }}
          onEdit={async () => undefined}
          onCancel={() => setAdd(null)}
        />
      )}
      {(add === "note" || editingEntry || raiseFor) && (
        <CareEntryForm
          api={api}
          accent={accent}
          initial={editingEntry ?? undefined}
          defaultSpecialtyIds={raiseFor ?? undefined}
          supplements={api.careLog.supplements}
          onSave={async (input) => {
            if (editingEntry) await api.careLog.edit(editingEntry.id, input);
            else await api.careLog.add(input);
            setAdd(null);
            setEditingEntry(null);
            setRaiseFor(null);
          }}
          onCancel={() => {
            setAdd(null);
            setEditingEntry(null);
            setRaiseFor(null);
          }}
        />
      )}
      {taskSheet && (
        <FollowUpTaskSheet
          task={taskSheet}
          accent={accent}
          onSave={(input) => void api.tasks.edit(taskSheet.id, input)}
          onDelete={() => void api.tasks.remove(taskSheet.id)}
          onClose={() => setTaskSheet(null)}
        />
      )}

      {desktop ? (
        <div className="grid grid-cols-2 items-start gap-6">
          <div className="flex flex-col gap-7">
            {comingUp}
            {visitsSection}
          </div>
          <div className="flex flex-col gap-7">
            {bloodTest}
            {moreLinks}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-7">
          {comingUp}
          {bloodTest}
          {visitsSection}
          {moreLinks}
        </div>
      )}
    </div>
  );
}
