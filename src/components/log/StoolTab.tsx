"use client";

import { chipStyle } from "@/components/ui/Chip";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BristolIcon } from "@/components/icons/BristolIcons";
import { CheckIcon, ChevronIcon, PlusIcon } from "@/components/ui/icons";
import { Field } from "@/components/ui/Field";
import { FormGroup } from "@/components/ui/FormGroup";
import { ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";
import { AutoGrowTextarea } from "@/components/ui/AutoGrowTextarea";
import { Sheet } from "@/components/ui/Sheet";
import { TimeField } from "@/components/ui/TimeField";
import { defaultLogTimeValue, toTimeInputValue } from "@/lib/logCandidates";
import type { ResolvedStoolOptions } from "@/lib/useStoolOptions";
import { HYGIENE_OPTIONS, STOOL_PELLET_AMOUNTS, STOOL_PIECE_AMOUNTS, STOOL_SIZES, type RawStoolLog, type HygieneOption, type StoolAmount, type StoolPieceAmount, type StoolSize } from "@/lib/types";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { stoolLabel, stoolLine } from "@/components/log/stoolText";

const BRISTOL_SCORES = [1, 2, 3, 4, 5, 6, 7];

/** The standard Bristol descriptions, shortened to fit one footer line. */
const BRISTOL_DESCRIPTION: Record<number, string> = {
  1: "Separate hard lumps",
  2: "Lumpy, sausage-shaped",
  3: "Sausage with cracks",
  4: "Smooth, soft sausage",
  5: "Soft blobs, clear edges",
  6: "Mushy, ragged pieces",
  7: "Watery, no solid pieces",
};

/** Same thin-stroke icon language as the Bristol icons and the Nav's own
 * icons — small enough (14px) to sit inline in front of a chip label. */
function ChipIconWrap({ children }: { children: ReactNode }) {
  return (
    <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

/** Icons for the three built-in characteristics — a custom one just gets
 * no icon. */
const CHARACTERISTIC_ICON: Record<string, ReactNode> = {
  Smelly: (
    <ChipIconWrap>
      <path d="M6 4c1.4 1.4 1.4 2.6 0 4s-1.4 2.6 0 4" />
      <path d="M10 4c1.4 1.4 1.4 2.6 0 4s-1.4 2.6 0 4" />
      <path d="M14 4c1.4 1.4 1.4 2.6 0 4s-1.4 2.6 0 4" />
    </ChipIconWrap>
  ),
  Sticky: (
    <ChipIconWrap>
      <circle cx="7.5" cy="10" r="4" />
      <circle cx="12.5" cy="10" r="4" />
    </ChipIconWrap>
  ),
  Straining: (
    <ChipIconWrap>
      <circle cx="10" cy="4.2" r="1.8" />
      <path d="M10 6.5v6M6.5 9.5 10 8l3.5 1.5M7 17l3-6.5 3 6.5" />
    </ChipIconWrap>
  ),
};

/** Hygiene splits into how clean the paper was (one grade) and what was
 * used to wash (any of them). */
const PAPER_GRADES: readonly HygieneOption[] = HYGIENE_OPTIONS.slice(0, 4);
const WASH_OPTIONS: readonly HygieneOption[] = HYGIENE_OPTIONS.slice(4);
/** A sheet of paper with more marks the dirtier it was. */
const PAPER_MARKS: Partial<Record<HygieneOption, [number, number][]>> = {
  Clean: [],
  "Slightly Dirty": [[10, 10]],
  Dirty: [[8, 8], [12, 11], [9, 13]],
  "Very Dirty": [[7.5, 7], [11, 6.5], [12.5, 10], [8, 10.5], [10, 13.5], [13, 13.5], [7, 14]],
};

function PaperIcon({ grade }: { grade: HygieneOption }) {
  return (
    <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="4.5" y="3.5" width="11" height="13" rx="2" />
      {PAPER_MARKS[grade]?.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="1.1" fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

/** The built-in floatation levels, most first, so the row reads as a
 * scale; custom ones follow in their own order. */
const FLOAT_RANK = ["Floats", "Partially Floats"];

function byFloatRank(values: readonly string[]): string[] {
  const rank = (v: string) => (FLOAT_RANK.includes(v) ? FLOAT_RANK.indexOf(v) : FLOAT_RANK.length);
  return [...values].sort((a, b) => rank(a) - rank(b));
}

/** A wave across the glyph: the shape sits on it (floats) or is cut by
 * it (partly floats). */
function FloatIcon({ level }: { level: string }) {
  const floats = level === "Floats";
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <ellipse cx="10" cy={floats ? 7 : 11} rx="4.5" ry="2.8" />
      <path d="M1.5 12.5c1.4-1.2 2.8-1.2 4.2 0s2.8 1.2 4.2 0 2.8-1.2 4.2 0 2.8 1.2 4.2 0" />
    </svg>
  );
}

/** 5-minute steps up to 50. */
const TIME_ON_TOILET_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];

export interface NewStoolEntry {
  bristolScores: number[];
  color: string | null;
  floatation: string | null;
  amount: StoolAmount | null;
  pieceAmount: StoolPieceAmount | null;
  size: StoolSize | null;
  characteristics: string[];
  hygiene: HygieneOption[];
  symptoms: string[];
  timeOnToiletMinutes: number | null;
  note: string | null;
  /** Local "HH:MM" — the moment the sheet opened for a new entry, the
   * entry's own time when editing; editable before saving. */
  loggedAtTime: string;
}

function blankEntry(bristolScores: number[] = []): NewStoolEntry {
  return {
    bristolScores,
    color: null,
    floatation: null,
    amount: null,
    pieceAmount: null,
    size: null,
    characteristics: [],
    hygiene: [],
    symptoms: [],
    timeOnToiletMinutes: null,
    note: null,
    loggedAtTime: defaultLogTimeValue(),
  };
}

function entryToDraft(entry: RawStoolLog): NewStoolEntry {
  // A piece count held in `amount` belongs to the Pieces row.
  const piecesInAmount = STOOL_PIECE_AMOUNTS.find((a) => a === entry.amount) ?? null;
  return {
    bristolScores: entry.bristolScores,
    color: entry.color,
    floatation: entry.floatation,
    amount: piecesInAmount ? null : entry.amount,
    pieceAmount: entry.pieceAmount ?? piecesInAmount,
    size: entry.size,
    characteristics: entry.characteristics,
    hygiene: entry.hygiene,
    symptoms: entry.symptoms,
    timeOnToiletMinutes: entry.timeOnToiletMinutes,
    note: entry.note,
    loggedAtTime: toTimeInputValue(entry.loggedAt),
  };
}

/** "More than 10 pellets" → ">10": the Pellets / Pieces label says the rest. */
function shortAmount(amount: string): string {
  return amount.replace(/^More than /, ">").replace(/ (pellets?|pieces)$/, "");
}

/** Equal cells in fixed columns — every pick is one tap, and cells line
 * up whatever their labels. Tapping the active one clears it. */
function Cells<T extends string>({
  options,
  cols,
  accent,
  isOn,
  onTap,
  label = (v) => v,
  icon,
}: {
  options: readonly T[];
  cols: number;
  accent: string;
  isOn: (value: T) => boolean;
  onTap: (value: T) => void;
  label?: (value: T) => string;
  icon?: (value: T) => ReactNode;
}) {
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {options.map((v) => {
        const on = isOn(v);
        return (
          <button
            key={v}
            type="button"
            aria-label={v}
            aria-pressed={on}
            onClick={() => onTap(v)}
            className="hit-slop flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-control border px-1 text-sm tabular-nums transition-colors active:opacity-70"
            style={chipStyle(on, accent)}
          >
            {icon?.(v)}
            <span className="truncate">{label(v)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** A captioned row of cells inside a card ("Pellets", "Pieces"). */
function LabelledCells({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
      <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
        {label}
      </span>
      {children}
    </div>
  );
}

/** The seven Bristol types in one row of equal cells, glyph over number. */
function BristolRow({ selected, accent, onPick }: { selected: number[]; accent: string; onPick: (score: number) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1.5 px-3.5 py-3">
      {BRISTOL_SCORES.map((score) => {
        const active = selected.includes(score);
        return (
          <button
            key={score}
            type="button"
            aria-label={`Type ${score}: ${BRISTOL_DESCRIPTION[score]}`}
            aria-pressed={active}
            onClick={() => onPick(score)}
            className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-control border text-sm tabular-nums transition-colors active:opacity-70"
            style={chipStyle(active, accent)}
          >
            <span style={{ color: accent }}>
              <BristolIcon score={score} size={22} />
            </span>
            {score}
          </button>
        );
      })}
    </div>
  );
}

/** The stool properties logged against an entry — "Smelly", "Sticky", … */
export function characteristicLabels(entry: { characteristics: string[] }): string[] {
  return entry.characteristics;
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/** Stool on Log's day screen, phones only: the seven types in one strip and
 * the day's movements under it. A type opens the form with it picked; nothing
 * is saved until Add. */
export function StoolTab({
  entries,
  options,
  isDemoData,
  isPending,
  last,
  accent,
  onSave,
  onUpdate,
  onDelete,
}: {
  entries: RawStoolLog[];
  options: ResolvedStoolOptions;
  isDemoData: boolean;
  isPending: (id: string) => boolean;
  /** The latest movement before the day, shown while the day has none: its line and when it was. */
  last?: { entry: RawStoolLog; when: string } | null;
  accent: string;
  /** Resolve true once saved; a failure is reported by the caller and keeps the sheet open. */
  onSave: (entry: NewStoolEntry) => Promise<boolean>;
  onUpdate: (id: string, entry: NewStoolEntry) => Promise<boolean>;
  onDelete: (id: string) => Promise<unknown>;
}) {
  // null = closed; "new" = a new entry; otherwise the id being edited.
  const [sheet, setSheet] = useState<string | null>(null);
  const [draft, setDraft] = useState<NewStoolEntry>(blankEntry);

  function openNew(score?: number) {
    setDraft(blankEntry(score ? [score] : []));
    setSheet("new");
  }

  function openEdit(entry: RawStoolLog) {
    setDraft(entryToDraft(entry));
    setSheet(entry.id);
  }

  return (
    <section aria-labelledby="log-stool-title" className="pb-1.5">
      <div className="flex items-baseline gap-2">
        <h2 id="log-stool-title" className="text-base font-semibold">
          Stool
        </h2>
        <span className="flex-1 text-sm" style={{ color: "var(--text-secondary)" }}>
          Add a movement
        </span>
        <Link href="/analytics/#digestion" className="hit-slop text-sm" style={{ color: "var(--ui-accent)" }}>
          Digestion trends
        </Link>
      </div>
      <div className="mt-1 flex h-11 items-center rounded-control" style={{ background: "var(--log-card)" }}>
        <button
          type="button"
          onClick={() => openNew()}
          aria-label="Add a movement"
          className="flex h-11 w-8 shrink-0 items-center justify-center active:opacity-60"
          style={{ color: "var(--ui-accent)" }}
        >
          <PlusIcon size={14} />
        </button>
        {BRISTOL_SCORES.map((score) => (
          <button
            key={score}
            type="button"
            onClick={() => openNew(score)}
            aria-label={`Type ${score}: ${BRISTOL_DESCRIPTION[score]}`}
            className="flex h-11 min-w-0 flex-1 flex-col items-center justify-center text-sm leading-[15px] tabular-nums active:opacity-60"
          >
            <span style={{ color: "var(--text-secondary)" }}>
              <BristolIcon score={score} size={21} />
            </span>
            {score}
          </button>
        ))}
      </div>

      {entries.map((entry) => (
        <button
          key={entry.id}
          type="button"
          onClick={() => openEdit(entry)}
          disabled={isPending(entry.id)}
          className="flex min-h-11 w-full items-center gap-3 text-left text-sm disabled:opacity-50"
        >
          <strong className="tabular-nums">{clock(entry.loggedAt)}</strong>
          <span className="min-w-0 flex-1" style={{ color: "var(--text-secondary)" }}>
            {stoolLine(entry)}
          </span>
          <span style={{ color: "var(--ui-accent)" }}>Edit</span>
        </button>
      ))}
      {entries.length === 0 && last && (
        <p className="flex min-h-9 items-center text-sm" style={{ color: "var(--text-secondary)" }}>
          Last: {last.when}, {stoolLine(last.entry).toLowerCase()}
        </p>
      )}

      {sheet !== null && (
        <StoolSheet
          draft={draft}
          setDraft={setDraft}
          editingId={sheet === "new" ? null : sheet}
          options={options}
          accent={accent}
          isDemoData={isDemoData}
          onClose={() => setSheet(null)}
          onSave={(d) => (sheet === "new" ? onSave(d) : onUpdate(sheet, d))}
          onDelete={() => onDelete(sheet)}
        />
      )}
    </section>
  );
}

function StoolSheet({
  draft,
  setDraft,
  editingId,
  options,
  accent,
  isDemoData,
  onClose,
  onSave,
  onDelete,
}: {
  draft: NewStoolEntry;
  setDraft: (update: (d: NewStoolEntry) => NewStoolEntry) => void;
  editingId: string | null;
  options: ResolvedStoolOptions;
  accent: string;
  isDemoData: boolean;
  onClose: () => void;
  onSave: (draft: NewStoolEntry) => Promise<boolean>;
  onDelete: () => Promise<unknown>;
}) {
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const canSave = draft.bristolScores.length > 0 && !isDemoData;

  async function handleSave() {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      if (await onSave(draft)) onClose();
    } finally {
      setSaving(false);
    }
  }

  function toggle<K extends "bristolScores" | "characteristics" | "hygiene" | "symptoms">(key: K, value: NewStoolEntry[K][number]) {
    setDraft((d) => {
      const list = d[key] as (typeof value)[];
      return { ...d, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] };
    });
  }

  const [symptomsOpen, setSymptomsOpen] = useState(false);
  const paperGrade = draft.hygiene.find((h) => PAPER_GRADES.includes(h));
  // One paper grade at most; tapping the current one clears it.
  const pickPaperGrade = (grade: HygieneOption) =>
    setDraft((d) => ({
      ...d,
      hygiene: [...d.hygiene.filter((h) => !PAPER_GRADES.includes(h)), ...(d.hygiene.includes(grade) ? [] : [grade])],
    }));
  const lastScore = draft.bristolScores[draft.bristolScores.length - 1];
  const pick = <K extends "amount" | "pieceAmount" | "size" | "color" | "floatation" | "timeOnToiletMinutes">(key: K, value: NewStoolEntry[K]) =>
    setDraft((d) => ({ ...d, [key]: d[key] === value ? null : value }));

  return (
    <Sheet
      title="Bowel movement"
      titleId="stool-sheet-title"
      onClose={onClose}
      form={{
        onSubmit: (e) => {
          e.preventDefault();
          void handleSave();
        },
        submitLabel: editingId ? "Done" : "Add",
        busy: saving,
        submitDisabled: !canSave || saving,
        accent,
      }}
    >
      <FormGroup>
        <div className="flex min-h-11 items-center justify-between gap-3 px-3.5">
          <span className="text-sm" style={{ color: "var(--text-primary)" }}>
            Time
          </span>
          <TimeField value={draft.loggedAtTime} onChange={(t) => setDraft((d) => ({ ...d, loggedAtTime: t }))} />
        </div>
      </FormGroup>

      <FormGroup
        title="Bristol type · tap all that apply"
        footer={lastScore ? `Type ${lastScore}: ${BRISTOL_DESCRIPTION[lastScore]}` : "Pick at least one type."}
      >
        <BristolRow selected={draft.bristolScores} accent={accent} onPick={(s) => toggle("bristolScores", s)} />
      </FormGroup>

      <FormGroup title="Amount">
        <LabelledCells label="Pellets">
          <Cells cols={5} accent={accent} options={STOOL_PELLET_AMOUNTS} label={shortAmount} isOn={(a) => draft.amount === a} onTap={(a) => pick("amount", a)} />
        </LabelledCells>
        <LabelledCells label="Pieces">
          <Cells cols={3} accent={accent} options={STOOL_PIECE_AMOUNTS} label={shortAmount} isOn={(a) => draft.pieceAmount === a} onTap={(a) => pick("pieceAmount", a)} />
        </LabelledCells>
      </FormGroup>

      <FormGroup title="Size">
        <div className="px-3.5 py-3">
          <Cells cols={3} accent={accent} options={STOOL_SIZES} isOn={(v) => draft.size === v} onTap={(v) => pick("size", v)} />
        </div>
      </FormGroup>

      <FormGroup title={draft.color ? `Colour · ${stoolLabel(draft.color)}` : "Colour"}>
        <div className="grid justify-items-center gap-1 px-3.5 py-3" style={{ gridTemplateColumns: `repeat(${options.color.length}, minmax(0, 1fr))` }}>
          {options.color.map((c) => {
            const on = draft.color === c;
            const swatch = options.swatchFor(c);
            return (
              <button
                key={c}
                type="button"
                aria-label={stoolLabel(c)}
                aria-pressed={on}
                title={stoolLabel(c)}
                onClick={() => pick("color", c)}
                className="tap-target flex aspect-square w-full max-w-9 items-center justify-center rounded-full border-2 transition-colors"
                style={{ borderColor: on ? accent : "transparent" }}
              >
                <span
                  className="aspect-square w-[78%] rounded-full"
                  style={{ background: swatch ?? "transparent", border: swatch ? "1px solid var(--border-hairline)" : "1.5px solid var(--text-muted)" }}
                />
              </button>
            );
          })}
        </div>
      </FormGroup>

      {options.floatation.length > 0 && (
        <FormGroup title="Floatation">
          <div className="px-3.5 py-3">
            <Cells
              cols={Math.min(options.floatation.length, 3)}
              accent={accent}
              options={byFloatRank(options.floatation)}
              label={stoolLabel}
              icon={(v) => (FLOAT_RANK.includes(v) ? <FloatIcon level={v} /> : null)}
              isOn={(v) => draft.floatation === v}
              onTap={(v) => pick("floatation", v)}
            />
          </div>
        </FormGroup>
      )}

      <FormGroup title="Time on toilet · minutes">
        <div className="px-3.5 py-3">
          <Cells
            cols={5}
            accent={accent}
            options={TIME_ON_TOILET_OPTIONS.map(String)}
            isOn={(v) => draft.timeOnToiletMinutes === Number(v)}
            onTap={(v) => pick("timeOnToiletMinutes", Number(v))}
          />
        </div>
      </FormGroup>

      {options.characteristic.length > 0 && (
        <FormGroup title="Characteristics">
          <div className="px-3.5 py-3">
            <Cells
              cols={Math.min(options.characteristic.length, 3)}
              accent={accent}
              options={options.characteristic}
              label={stoolLabel}
              icon={(c) => CHARACTERISTIC_ICON[c]}
              isOn={(c) => draft.characteristics.includes(c)}
              onTap={(c) => toggle("characteristics", c)}
            />
          </div>
        </FormGroup>
      )}

      <FormGroup title="Symptoms">
        <button
          type="button"
          aria-expanded={symptomsOpen}
          onClick={() => setSymptomsOpen((o) => !o)}
          className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left text-sm"
        >
          <span className="shrink-0" style={{ color: "var(--text-primary)" }}>
            Selected
          </span>
          <span className="min-w-0 flex-1 truncate text-right tabular-nums" style={{ color: draft.symptoms.length > 0 ? accent : "var(--text-muted)" }}>
            {draft.symptoms.length > 0 ? draft.symptoms.length : "None"}
          </span>
          <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
            <ChevronIcon dir={symptomsOpen ? "up" : "down"} size={14} />
          </span>
        </button>
        {symptomsOpen && options.symptom.map((s) => {
          const on = draft.symptoms.includes(s);
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => toggle("symptoms", s)}
              className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-sm"
              style={{ color: "var(--text-primary)" }}
            >
              {stoolLabel(s)}
              {on && (
                <span className="shrink-0" style={{ color: accent }}>
                  <CheckIcon size={16} />
                </span>
              )}
            </button>
          );
        })}
      </FormGroup>

      <FormGroup title="Hygiene">
        <LabelledCells label={paperGrade ? `Paper · ${stoolLabel(paperGrade)}` : "Paper"}>
          <Cells
            cols={4}
            accent={accent}
            options={PAPER_GRADES}
            label={() => ""}
            icon={(h) => <PaperIcon grade={h} />}
            isOn={(h) => draft.hygiene.includes(h)}
            onTap={pickPaperGrade}
          />
        </LabelledCells>
        <LabelledCells label="Washed with">
          <Cells
            cols={3}
            accent={accent}
            options={WASH_OPTIONS}
            label={(h) => (h === "Water and soap" ? "Soap" : h === "Wet wipes" ? "Wipes" : h)}
            isOn={(h) => draft.hygiene.includes(h)}
            onTap={(h) => toggle("hygiene", h)}
          />
        </LabelledCells>
      </FormGroup>

      <FormGroup>
        <Field label="Notes">
          <AutoGrowTextarea
            value={draft.note ?? ""}
            onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
            rows={1}
            placeholder="Add a note…"
            className={`${ROW_TEXT_CLS} resize-none`}
            style={ROW_STYLE}
          />
        </Field>
      </FormGroup>

      {editingId && !isDemoData && (
        <FormGroup>
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            disabled={saving}
            className="flex min-h-11 w-full items-center justify-center px-3.5 text-sm disabled:opacity-40"
            style={{ color: "var(--status-critical)" }}
          >
            Delete
          </button>
        </FormGroup>
      )}
      {confirmingDelete && (
        <ConfirmDialog
          title="Delete this entry?"
          message="This can't be undone."
          confirmLabel="Delete"
          destructive
          onConfirm={() => {
            setConfirmingDelete(false);
            onClose();
            void onDelete();
          }}
          onClose={() => setConfirmingDelete(false)}
        />
      )}

      {isDemoData && (
        <p className="px-3.5 text-xs" style={{ color: "var(--text-muted)" }}>
          Sign in to log a bowel movement.
        </p>
      )}
    </Sheet>
  );
}
