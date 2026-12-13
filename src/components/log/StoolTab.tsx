"use client";

import { chipStyle } from "@/components/ui/Chip";
import { useState, type ReactNode } from "react";
import { BristolIcon } from "@/components/icons/BristolIcons";
import { CheckIcon, ChevronIcon } from "@/components/ui/icons";
import { Field } from "@/components/ui/Field";
import { FormGroup } from "@/components/ui/FormGroup";
import { ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";
import { AutoGrowTextarea } from "@/components/ui/AutoGrowTextarea";
import { RowMenu } from "@/components/ui/RowMenu";
import { Sheet } from "@/components/ui/Sheet";
import { TimeField } from "@/components/ui/TimeField";
import { defaultLogTimeValue, toTimeInputValue } from "@/lib/logCandidates";
import type { ResolvedStoolOptions } from "@/lib/useStoolOptions";
import { HYGIENE_OPTIONS, STOOL_PELLET_AMOUNTS, STOOL_PIECE_AMOUNTS, STOOL_SIZES, type RawStoolLog, type HygieneOption, type StoolAmount, type StoolSize } from "@/lib/types";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { bristolHeadline } from "@/components/log/LastStoolCard";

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

function ColorDot({ swatch }: { swatch: string | null }) {
  return (
    <span
      className="h-2.5 w-2.5 shrink-0 rounded-full"
      style={{ background: swatch ?? "transparent", border: swatch ? "none" : "1.5px solid var(--text-muted)" }}
    />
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

/** Dots for the paper-cleanliness grades; a droplet for water; a folded
 * sheet for wipes. */
function HygieneIcon({ option }: { option: HygieneOption }) {
  if (option === "Water" || option === "Water and soap") {
    return (
      <ChipIconWrap>
        <path d="M10 3c3 4 4.5 6.5 4.5 9a4.5 4.5 0 0 1-9 0c0-2.5 1.5-5 4.5-9Z" />
      </ChipIconWrap>
    );
  }
  if (option === "Wet wipes") {
    return (
      <ChipIconWrap>
        <rect x="4" y="5" width="12" height="10" rx="1.5" />
        <path d="M4 9h12" />
      </ChipIconWrap>
    );
  }
  const dots: [number, number][] =
    option === "Clean"
      ? [[10, 6]]
      : option === "Slightly Dirty"
        ? [
            [7, 7],
            [12, 5.5],
            [9.5, 12],
          ]
        : option === "Dirty"
          ? [
              [6, 5.5],
              [10.5, 4.5],
              [14, 7],
              [8, 11],
              [12.5, 12.5],
            ]
          : [
              [5, 5],
              [9.5, 4],
              [14, 5.5],
              [6.5, 9.5],
              [11, 10],
              [15, 11],
              [8.5, 14],
              [13, 15],
            ];
  return (
    <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
      {dots.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="1.1" />
      ))}
    </svg>
  );
}

/** 5-minute steps up to 50. */
const TIME_ON_TOILET_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];

const NONE = "";

/** A pick-one row's menu options, "None" first; a saved value that's no
 * longer offered stays listed so it isn't silently dropped. */
function menuOptions(values: readonly string[], current: string | null, label: (v: string) => string = (v) => v) {
  const all = current && !values.includes(current) ? [...values, current] : values;
  return [{ value: NONE, label: "None" }, ...all.map((v) => ({ value: v, label: label(v) }))];
}

export interface NewStoolEntry {
  bristolScores: number[];
  color: string | null;
  floatation: string | null;
  amount: StoolAmount | null;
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
  return {
    bristolScores: entry.bristolScores,
    color: entry.color,
    floatation: entry.floatation,
    amount: entry.amount,
    size: entry.size,
    characteristics: entry.characteristics,
    hygiene: entry.hygiene,
    symptoms: entry.symptoms,
    timeOnToiletMinutes: entry.timeOnToiletMinutes,
    note: entry.note,
    loggedAtTime: toTimeInputValue(entry.loggedAt),
  };
}

type PickManyKey = "characteristics" | "symptoms" | "hygiene";

/** The pick-many fields: a row each, opening a checklist inside the sheet. */
const PICK_MANY: { key: PickManyKey; label: string }[] = [
  { key: "characteristics", label: "Characteristics" },
  { key: "symptoms", label: "Symptoms" },
  { key: "hygiene", label: "Hygiene" },
];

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
            className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-[10px] border text-sm tabular-nums transition-colors active:opacity-70"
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

function entrySummary(entry: RawStoolLog): string {
  return [
    new Date(entry.loggedAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
    entry.amount,
    entry.size,
    entry.color,
    entry.floatation,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function StoolTab({
  entries,
  options,
  isDemoData,
  isPending,
  isToday,
  accent,
  onSave,
  onUpdate,
  onDelete,
}: {
  entries: RawStoolLog[];
  options: ResolvedStoolOptions;
  isDemoData: boolean;
  isPending: (id: string) => boolean;
  /** The day being viewed is today — "Logged today" vs "Logged". */
  isToday: boolean;
  accent: string;
  onSave: (entry: NewStoolEntry) => Promise<void>;
  onUpdate: (id: string, entry: NewStoolEntry) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  // null = closed; "new" = a new entry; otherwise the id being edited.
  const [sheet, setSheet] = useState<string | null>(null);
  const [draft, setDraft] = useState<NewStoolEntry>(blankEntry);

  function openNew(score: number) {
    setDraft(blankEntry([score]));
    setSheet("new");
  }

  function openEdit(entry: RawStoolLog) {
    setDraft(entryToDraft(entry));
    setSheet(entry.id);
  }

  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <FormGroup title="New entry · Bristol type">
        <BristolRow selected={[]} accent={accent} onPick={openNew} />
      </FormGroup>

      {entries.length > 0 && (
        <FormGroup title={isToday ? "Logged today" : "Logged"}>
          {entries.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => openEdit(entry)}
              disabled={isPending(entry.id)}
              className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left disabled:opacity-50"
            >
              <span className="flex shrink-0 items-center" style={{ color: accent }}>
                {entry.bristolScores.map((score) => (
                  <BristolIcon key={score} score={score} size={22} />
                ))}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                  {bristolHeadline(entry.bristolScores)}
                </span>
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {entrySummary(entry)}
                </span>
              </span>
              <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                <ChevronIcon size={14} />
              </span>
            </button>
          ))}
        </FormGroup>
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
    </div>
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
  onSave: (draft: NewStoolEntry) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const canSave = draft.bristolScores.length > 0 && !isDemoData;

  async function handleSave() {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      await onSave(draft);
      onClose();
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

  const [picking, setPicking] = useState<PickManyKey | null>(null);

  if (picking) {
    const field = PICK_MANY.find((f) => f.key === picking)!;
    const values: readonly string[] = picking === "characteristics" ? options.characteristic : picking === "symptoms" ? options.symptom : HYGIENE_OPTIONS;
    const picked = draft[picking] as string[];
    return (
      <Sheet title={field.label} titleId="stool-pick-title" onClose={onClose} back={{ label: "Back", onClick: () => setPicking(null) }}>
        <FormGroup footer="Tap all that apply.">
          {values.map((v) => {
            const on = picked.includes(v);
            const icon = picking === "characteristics" ? CHARACTERISTIC_ICON[v] : picking === "hygiene" ? <HygieneIcon option={v as HygieneOption} /> : null;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(picking, v as never)}
                className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left text-sm"
                style={{ color: "var(--text-primary)" }}
              >
                {icon && (
                  <span className="flex w-4 shrink-0 justify-center" style={{ color: "var(--text-secondary)" }}>
                    {icon}
                  </span>
                )}
                <span className="min-w-0 flex-1">{v}</span>
                {on && (
                  <span className="shrink-0" style={{ color: accent }}>
                    <CheckIcon size={16} />
                  </span>
                )}
              </button>
            );
          })}
        </FormGroup>
      </Sheet>
    );
  }

  const lastScore = draft.bristolScores[draft.bristolScores.length - 1];
  const swatch = draft.color ? options.swatchFor(draft.color) : null;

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

      <FormGroup>
        <Field label="Amount" inline>
          <RowMenu
            ariaLabel="Amount"
            accent={draft.amount ? accent : "var(--text-muted)"}
            value={draft.amount ?? NONE}
            options={menuOptions([...STOOL_PELLET_AMOUNTS, ...STOOL_PIECE_AMOUNTS], draft.amount)}
            onChange={(v) => setDraft((d) => ({ ...d, amount: (v || null) as StoolAmount | null }))}
          />
        </Field>
        <Field label="Size" inline>
          <RowMenu
            ariaLabel="Size"
            accent={draft.size ? accent : "var(--text-muted)"}
            value={draft.size ?? NONE}
            options={menuOptions(STOOL_SIZES, draft.size)}
            onChange={(v) => setDraft((d) => ({ ...d, size: (v || null) as StoolSize | null }))}
          />
        </Field>
        <Field label="Colour" inline>
          <span className="flex min-w-0 items-center gap-2">
            {swatch && <ColorDot swatch={swatch} />}
            <RowMenu
              ariaLabel="Colour"
              accent={draft.color ? accent : "var(--text-muted)"}
              value={draft.color ?? NONE}
              options={menuOptions(options.color, draft.color)}
              onChange={(v) => setDraft((d) => ({ ...d, color: v || null }))}
            />
          </span>
        </Field>
        <Field label="Floatation" inline>
          <RowMenu
            ariaLabel="Floatation"
            accent={draft.floatation ? accent : "var(--text-muted)"}
            value={draft.floatation ?? NONE}
            options={menuOptions(options.floatation, draft.floatation)}
            onChange={(v) => setDraft((d) => ({ ...d, floatation: v || null }))}
          />
        </Field>
        <Field label="Time on toilet" inline>
          <RowMenu
            ariaLabel="Time on toilet"
            accent={draft.timeOnToiletMinutes != null ? accent : "var(--text-muted)"}
            value={draft.timeOnToiletMinutes == null ? NONE : String(draft.timeOnToiletMinutes)}
            options={menuOptions(
              [...new Set([...TIME_ON_TOILET_OPTIONS, ...(draft.timeOnToiletMinutes == null ? [] : [draft.timeOnToiletMinutes])])].sort((a, b) => a - b).map(String),
              null,
              (v) => `${v} min`,
            )}
            onChange={(v) => setDraft((d) => ({ ...d, timeOnToiletMinutes: v ? Number(v) : null }))}
          />
        </Field>
      </FormGroup>

      <FormGroup>
        {PICK_MANY.map(({ key, label }) => {
          const picked = draft[key] as string[];
          return (
            <button
              key={key}
              type="button"
              onClick={() => setPicking(key)}
              className="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left text-sm"
            >
              <span className="shrink-0" style={{ color: "var(--text-primary)" }}>
                {label}
              </span>
              <span className="min-w-0 flex-1 truncate text-right" style={{ color: picked.length > 0 ? accent : "var(--text-muted)" }}>
                {picked.length > 0 ? picked.join(", ") : "None"}
              </span>
              <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                <ChevronIcon size={14} />
              </span>
            </button>
          );
        })}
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
