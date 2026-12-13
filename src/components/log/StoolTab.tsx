"use client";

import { Chip as BaseChip } from "@/components/ui/Chip";
import { useEffect, useState, type ReactNode } from "react";
import { BristolIcon } from "@/components/icons/BristolIcons";
import { CloseIcon } from "@/components/ui/icons";
import { Field } from "@/components/ui/Field";
import { FormGroup } from "@/components/ui/FormGroup";
import { ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";
import { Button } from "@/components/ui/Button";
import { TimeField } from "@/components/ui/TimeField";
import { defaultLogTimeValue, toTimeInputValue } from "@/lib/logCandidates";
import type { ResolvedStoolOptions } from "@/lib/useStoolOptions";
import { HYGIENE_OPTIONS, STOOL_PELLET_AMOUNTS, STOOL_PIECE_AMOUNTS, STOOL_SIZES, type RawStoolLog, type HygieneOption, type StoolAmount, type StoolSize } from "@/lib/types";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { bristolHeadline } from "@/components/log/LastStoolCard";

const BRISTOL_SCORES = [1, 2, 3, 4, 5, 6, 7];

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

function FloatationIcon() {
  return (
    <ChipIconWrap>
      <path d="M2.5 8.5c1.7-1.7 3.5-1.7 5.2 0s3.5 1.7 5.2 0 3.5-1.7 5.2 0" />
      <path d="M2.5 12.5c1.7-1.7 3.5-1.7 5.2 0s3.5 1.7 5.2 0 3.5-1.7 5.2 0" />
    </ChipIconWrap>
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

/** 5-minute steps up to 50 — tap-to-select, same interaction as every
 * other stool field, instead of a +/- stepper. */
const TIME_ON_TOILET_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50] as const;

function timeOnToiletLabel(minutes: number): string {
  return `${minutes}m`;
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
  /** Local "HH:MM" — defaults to the moment the form was opened, editable
   * before saving (and pre-filled from the real entry while editing one),
   * rather than always hard-coding "now" at save time. */
  loggedAtTime: string;
}

function blankEntry(): NewStoolEntry {
  return {
    bristolScores: [],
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

function Chip({
  label,
  active,
  onClick,
  accent,
  icon,
  ariaLabel,
  block = false,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  accent: string;
  icon?: ReactNode;
  ariaLabel?: string;
  /** Fill its grid cell (equal-width pill grid) instead of hugging its label. */
  block?: boolean;
}) {
  return (
    <BaseChip active={active} accent={accent} aria-label={ariaLabel} block={block} nowrap={!block} onClick={onClick}>
      {icon}
      <span>{label}</span>
    </BaseChip>
  );
}

/** Wrapping row of natural-width chips, used for every detail field. */
const CHIP_GRID = "flex flex-wrap gap-1.5";

/** The stool properties logged against an entry — "Smelly", "Sticky", … */
export function characteristicLabels(entry: { characteristics: string[] }): string[] {
  return entry.characteristics;
}

export function StoolTab({
  entries,
  options,
  isDemoData,
  isPending,
  accent,
  onSave,
  onUpdate,
  onDelete,
}: {
  entries: RawStoolLog[];
  options: ResolvedStoolOptions;
  isDemoData: boolean;
  isPending: (id: string) => boolean;
  accent: string;
  onSave: (entry: NewStoolEntry) => Promise<void>;
  onUpdate: (id: string, entry: NewStoolEntry) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<NewStoolEntry>(blankEntry);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  // A new entry's time follows the clock until it's picked by hand, so a
  // tab left open (or an app resumed hours later) doesn't log a stale time.
  const [timePicked, setTimePicked] = useState(false);
  useEffect(() => {
    if (editingId || timePicked) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") setDraft((d) => ({ ...d, loggedAtTime: defaultLogTimeValue() }));
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [editingId, timePicked]);

  const canSave = draft.bristolScores.length > 0;

  async function handleSave() {
    if (!canSave || saving || isDemoData) return;
    setSaving(true);
    if (editingId) {
      await onUpdate(editingId, draft);
    } else {
      await onSave(timePicked ? draft : { ...draft, loggedAtTime: defaultLogTimeValue() });
    }
    setDraft(blankEntry());
    setEditingId(null);
    setTimePicked(false);
    setSaving(false);
  }

  function startEdit(entry: RawStoolLog) {
    setEditingId(entry.id);
    setDraft(entryToDraft(entry));
  }

  function cancelEdit() {
    setEditingId(null);
    setTimePicked(false);
    setDraft(blankEntry());
  }

  function toggleBristol(score: number) {
    setDraft((d) =>
      d.bristolScores.includes(score)
        ? { ...d, bristolScores: d.bristolScores.filter((s) => s !== score) }
        : { ...d, bristolScores: [...d.bristolScores, score] },
    );
  }

  function toggleHygiene(option: HygieneOption) {
    setDraft((d) => ({
      ...d,
      hygiene: d.hygiene.includes(option) ? d.hygiene.filter((h) => h !== option) : [...d.hygiene, option],
    }));
  }

  function toggleSymptom(symptom: string) {
    setDraft((d) => ({
      ...d,
      symptoms: d.symptoms.includes(symptom) ? d.symptoms.filter((s) => s !== symptom) : [...d.symptoms, symptom],
    }));
  }

  function toggleCharacteristic(label: string) {
    setDraft((d) => ({
      ...d,
      characteristics: d.characteristics.includes(label)
        ? d.characteristics.filter((c) => c !== label)
        : [...d.characteristics, label],
    }));
  }

  function pickColor(color: string) {
    setDraft((d) => ({ ...d, color: d.color === color ? null : color }));
  }

  function pickFloatation(level: string) {
    setDraft((d) => ({ ...d, floatation: d.floatation === level ? null : level }));
  }

  function pickAmount(amount: StoolAmount) {
    setDraft((d) => ({ ...d, amount: d.amount === amount ? null : amount }));
  }

  function pickSize(size: StoolSize) {
    setDraft((d) => ({ ...d, size: d.size === size ? null : size }));
  }

  function pickTimeOnToilet(minutes: number) {
    setDraft((d) => ({ ...d, timeOnToiletMinutes: d.timeOnToiletMinutes === minutes ? null : minutes }));
  }

  return (
    <div className="flex flex-col gap-3">
      {editingId && (
        <FormGroup>
          <div className="flex min-h-11 items-center justify-between gap-3 px-3.5 text-sm" style={{ color: "var(--text-secondary)" }}>
            Editing an existing entry
            <button type="button" onClick={cancelEdit} className="font-medium" style={{ color: "var(--ui-accent)" }}>
              Cancel
            </button>
          </div>
        </FormGroup>
      )}

      <FormGroup title="Bristol type — tap all that apply">
        <div className="flex min-h-11 items-center justify-between gap-3 px-3.5">
          <span className="text-sm" style={{ color: "var(--text-primary)" }}>
            Time
          </span>
          <TimeField
            value={draft.loggedAtTime}
            onChange={(t) => {
              setTimePicked(true);
              setDraft((d) => ({ ...d, loggedAtTime: t }));
            }}
          />
        </div>
        <div className="grid grid-cols-4 gap-1.5 px-3.5 py-3">
          {BRISTOL_SCORES.map((score) => (
            <Chip
              key={score}
              block
              label={String(score)}
              ariaLabel={`Bristol ${score}`}
              icon={<BristolIcon score={score} size={16} />}
              active={draft.bristolScores.includes(score)}
              onClick={() => toggleBristol(score)}
              accent={accent}
            />
          ))}
        </div>
      </FormGroup>

      <FormGroup title="Amount">
        {[STOOL_PELLET_AMOUNTS, STOOL_PIECE_AMOUNTS].map((amounts) => (
          <div key={amounts[0]} className={`${CHIP_GRID} px-3.5 py-3`}>
            {amounts.map((a) => (
              <Chip key={a} label={a} active={draft.amount === a} onClick={() => pickAmount(a)} accent={accent} />
            ))}
          </div>
        ))}
      </FormGroup>
      <FormGroup title="Size">
        <div className="grid grid-cols-3 gap-1.5 px-3.5 py-3">
          {STOOL_SIZES.map((s) => (
            <Chip key={s} block label={s} active={draft.size === s} onClick={() => pickSize(s)} accent={accent} />
          ))}
        </div>
      </FormGroup>
      <FormGroup title="Color">
        <div className={`${CHIP_GRID} px-3.5 py-3`}>
          {options.color.map((c) => (
            <Chip key={c} label={c} icon={<ColorDot swatch={options.swatchFor(c)} />} active={draft.color === c} onClick={() => pickColor(c)} accent={accent} />
          ))}
        </div>
      </FormGroup>
      <FormGroup title="Floatation">
        <div className={`${CHIP_GRID} px-3.5 py-3`}>
          {options.floatation.map((f) => (
            <Chip key={f} label={f} icon={<FloatationIcon />} active={draft.floatation === f} onClick={() => pickFloatation(f)} accent={accent} />
          ))}
        </div>
      </FormGroup>
      <FormGroup title="Characteristics">
        <div className={`${CHIP_GRID} px-3.5 py-3`}>
          {options.characteristic.map((c) => (
            <Chip key={c} label={c} icon={CHARACTERISTIC_ICON[c]} active={draft.characteristics.includes(c)} onClick={() => toggleCharacteristic(c)} accent={accent} />
          ))}
        </div>
      </FormGroup>
      <FormGroup title="Symptoms">
        <div className={`${CHIP_GRID} px-3.5 py-3`}>
          {options.symptom.map((s) => (
            <Chip key={s} label={s} active={draft.symptoms.includes(s)} onClick={() => toggleSymptom(s)} accent={accent} />
          ))}
        </div>
      </FormGroup>
      <FormGroup title="Hygiene">
        <div className={`${CHIP_GRID} px-3.5 py-3`}>
          {HYGIENE_OPTIONS.map((h) => (
            <Chip key={h} label={h} icon={<HygieneIcon option={h} />} active={draft.hygiene.includes(h)} onClick={() => toggleHygiene(h)} accent={accent} />
          ))}
        </div>
      </FormGroup>
      <FormGroup title="Time on toilet">
        <div className={`${CHIP_GRID} px-3.5 py-3`}>
          {TIME_ON_TOILET_OPTIONS.map((m) => (
            <Chip key={m} label={timeOnToiletLabel(m)} active={draft.timeOnToiletMinutes === m} onClick={() => pickTimeOnToilet(m)} accent={accent} />
          ))}
        </div>
      </FormGroup>
      <FormGroup>
        <Field label="Notes">
          <input
            value={draft.note ?? ""}
            onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
            placeholder="Add a note…"
            className={ROW_TEXT_CLS}
            style={ROW_STYLE}
          />
        </Field>
      </FormGroup>

      <Button type="button" size="sm" onClick={() => void handleSave()} disabled={!canSave || saving || isDemoData} accent={accent} className="self-start">
        {isDemoData ? "Sign in to log" : saving ? "Saving…" : editingId ? "Update entry" : "Save entry"}
      </Button>

      {loggedList()}
    </div>
  );

  function loggedList() {
    if (entries.length === 0) return null;
    return (
      <div className="flex flex-col gap-2">
        <p className="px-3.5 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
          Logged today
        </p>
        <div className="flex flex-col gap-2">
          {entries.map((entry) => {
            const busy = isPending(entry.id);
            return (
              <div
                key={entry.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border p-2.5"
                style={{ borderColor: "var(--border-hairline)", background: "var(--surface-1)", opacity: busy ? 0.5 : 1 }}
              >
                <span className="flex shrink-0 items-center gap-0.5" style={{ color: accent }}>
                  {entry.bristolScores.map((score) => (
                    <span key={score} className="flex h-8 w-8 items-center justify-center">
                      <BristolIcon score={score} />
                    </span>
                  ))}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                    {bristolHeadline(entry.bristolScores)}
                    {entry.amount && <span className="ml-1.5 font-normal" style={{ color: "var(--text-secondary)" }}>· {entry.amount}</span>}
                    {entry.size && <span className="ml-1.5 font-normal" style={{ color: "var(--text-secondary)" }}>· {entry.size}</span>}
                    {entry.color && <span className="ml-1.5 font-normal" style={{ color: "var(--text-secondary)" }}>· {entry.color}</span>}
                    {entry.floatation && <span className="ml-1.5 font-normal" style={{ color: "var(--text-secondary)" }}>· {entry.floatation}</span>}
                  </span>
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {new Date(entry.loggedAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                    {entry.hygiene.length > 0 && ` · ${entry.hygiene.join(", ")}`}
                    {entry.timeOnToiletMinutes != null && ` · ${entry.timeOnToiletMinutes}m on toilet`}
                  </span>
                  {entry.characteristics.length > 0 && (
                    <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
                      {entry.characteristics.join(", ")}
                    </span>
                  )}
                  {entry.symptoms.length > 0 && (
                    <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
                      {entry.symptoms.join(", ")}
                    </span>
                  )}
                  {entry.note && (
                    <span className="text-xs break-words whitespace-pre-wrap" style={{ color: "var(--text-secondary)" }}>
                      {entry.note}
                    </span>
                  )}
                </div>
                {!isDemoData && (
                  <div className="flex shrink-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      disabled={busy}
                      className="text-xs font-medium disabled:opacity-40"
                      style={{ color: "var(--ui-accent)" }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.id)}
                      disabled={busy}
                      aria-label="Delete entry"
                      className="disabled:opacity-40"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <CloseIcon size={12} />
                    </button>
                    {confirmDeleteId === entry.id && (
                      <ConfirmDialog
                        title="Delete this entry?"
                        message="This can't be undone."
                        confirmLabel="Delete"
                        destructive
                        onConfirm={() => {
                          setConfirmDeleteId(null);
                          void onDelete(entry.id);
                        }}
                        onClose={() => setConfirmDeleteId(null)}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }
}
