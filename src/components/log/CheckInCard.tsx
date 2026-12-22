"use client";

import { useEffect, useState } from "react";
import { ScaleButtons } from "@/components/log/ScaleButtons";
import { AutoGrowTextarea } from "@/components/ui/AutoGrowTextarea";
import { ROW_TEXT_CLS } from "@/components/ui/formField";
import type { CheckIn } from "@/lib/supabase/checkins";
import { useAutosaveText } from "@/lib/useAutosaveText";

type Metric = "mood" | "energy" | "overwhelm";

const METRICS: { id: Metric; label: string; words: string[] }[] = [
  { id: "mood", label: "Mood", words: ["Very unpleasant", "Unpleasant", "Neutral", "Pleasant", "Very pleasant"] },
  { id: "energy", label: "Energy", words: ["Very low", "Low", "Moderate", "High", "Very high"] },
  { id: "overwhelm", label: "Overwhelm", words: ["Calm", "Slight", "Moderate", "High", "Very high"] },
];

/** Long enough to see the last answer land before the card closes. */
const COLLAPSE_MS = 900;

/** How many of the three scales are answered. */
export function answeredCount(checkIn: CheckIn | null): number {
  return METRICS.filter((m) => checkIn?.[m.id] != null).length;
}

/** The day's note, saved when it loses focus or the app is backgrounded. */
function NoteRow({ initial, onSave }: { initial: string; onSave: (note: string) => void }) {
  const { text, setText, commit } = useAutosaveText(initial, onSave);
  return (
    <AutoGrowTextarea
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      rows={1}
      placeholder="Note"
      aria-label="Check-in note"
      className={`${ROW_TEXT_CLS} mt-2 resize-none`}
      style={{ color: "var(--text-primary)" }}
    />
  );
}

/** The day's mood, energy and overwhelm, 1 to 5 each. With `collapsible` (a
 * phone) it becomes one line with Edit once all three are answered. A day
 * that has a note shows it under the scales. Key it by date. */
export function CheckInCard({
  checkIn,
  onSave,
  collapsible = false,
  plain = false,
}: {
  checkIn: CheckIn | null;
  onSave: (patch: Partial<Omit<CheckIn, "date">>) => void;
  collapsible?: boolean;
  /** Without its own ground, for a pane that holds only the check-in. */
  plain?: boolean;
}) {
  const complete = answeredCount(checkIn) === METRICS.length;
  const [open, setOpen] = useState(!complete);
  // Opened again with Edit: it stays open until Done.
  const [editing, setEditing] = useState(false);
  // Kept for the visit, so clearing the note doesn't take the field away mid-edit.
  const [hasNote] = useState(Boolean(checkIn?.note));

  useEffect(() => {
    if (!complete || editing || !open) return;
    const t = setTimeout(() => setOpen(false), COLLAPSE_MS);
    return () => clearTimeout(t);
  }, [complete, editing, open]);

  if (collapsible && complete && !open) {
    return (
      <button
        type="button"
        onClick={() => {
          setEditing(true);
          setOpen(true);
        }}
        className="flex min-h-12 w-full items-center gap-3 border-b text-left text-sm"
        style={{ borderColor: "var(--log-line)" }}
      >
        <strong className="text-base">Check-in</strong>
        <span className="min-w-0 flex-1" style={{ color: "var(--text-secondary)" }}>
          Mood {checkIn?.mood}, energy {checkIn?.energy}, overwhelm {checkIn?.overwhelm}
        </span>
        <span style={{ color: "var(--ui-accent)" }}>Edit</span>
      </button>
    );
  }

  return (
    <section
      aria-label="Check-in"
      className={plain ? "" : "-mx-1 rounded-xl px-3 pt-2 pb-3.5 group-data-[layout=desktop]/log:mx-0 group-data-[layout=desktop]/log:px-5 group-data-[layout=desktop]/log:pt-3.5 group-data-[layout=desktop]/log:pb-[18px]"}
      style={plain ? undefined : { background: "var(--log-card)" }}
    >
      <div className="mb-1 flex items-center justify-between group-data-[layout=desktop]/log:mb-2">
        <h2 className="text-base font-semibold">Check-in</h2>
        {collapsible && editing && complete && (
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setOpen(false);
            }}
            className="hit-slop px-1 text-sm"
            style={{ color: "var(--ui-accent)" }}
          >
            Done
          </button>
        )}
      </div>
      <div className="flex flex-col gap-3 group-data-[layout=tablet]/log:gap-[18px] group-data-[layout=desktop]/log:grid group-data-[layout=desktop]/log:grid-cols-3 group-data-[layout=desktop]/log:gap-8">
        {METRICS.map((m) => {
          const value = checkIn?.[m.id] ?? null;
          return (
            <div
              key={m.id}
              className="flex items-center gap-2 text-sm group-data-[layout=desktop]/log:flex-col group-data-[layout=desktop]/log:items-stretch group-data-[layout=desktop]/log:gap-1.5 group-data-[layout=tablet]/log:flex-col group-data-[layout=tablet]/log:items-stretch group-data-[layout=tablet]/log:gap-1.5"
            >
              <span className="flex w-20 shrink-0 justify-between group-data-[layout=desktop]/log:w-auto group-data-[layout=tablet]/log:w-auto">
                {m.label}
                <span className="hidden group-data-[layout=desktop]/log:inline group-data-[layout=tablet]/log:inline" style={{ color: "var(--text-secondary)" }}>
                  {value != null ? m.words[value - 1] : ""}
                </span>
              </span>
              <ScaleButtons
                label={m.label}
                options={m.words.map((word, i) => ({ value: i + 1, label: String(i + 1), name: `${i + 1}, ${word}` }))}
                value={value}
                onPick={(v, isActive) => onSave({ [m.id]: isActive ? null : v })}
              />
            </div>
          );
        })}
      </div>
      {hasNote && <NoteRow initial={checkIn?.note ?? ""} onSave={(note) => onSave({ note })} />}
    </section>
  );
}
