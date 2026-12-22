"use client";

import { useEffect, useState } from "react";
import { SectionIcon } from "@/components/log/DaySections";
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

const ACCENT = "var(--ui-accent)";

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
        className="grouped-card flex min-h-12 w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm"
      >
        <SectionIcon id="checkin" accent={ACCENT} />
        <span className="min-w-0 flex-1">
          <strong className="block text-base">Check-in</strong>
          Mood {checkIn?.mood}, energy {checkIn?.energy}, overwhelm {checkIn?.overwhelm}
        </span>
        <span style={{ color: "var(--ui-accent)" }}>Edit</span>
      </button>
    );
  }

  return (
    <section
      aria-label="Check-in"
      className={plain ? "" : "grouped-card px-3.5 py-3 group-data-[layout=desktop]/log:grid group-data-[layout=desktop]/log:grid-cols-[200px_minmax(0,1fr)] group-data-[layout=desktop]/log:px-5 group-data-[layout=desktop]/log:py-4"}
    >
      <div className="mb-2 flex items-center gap-3 group-data-[layout=desktop]/log:mb-0 group-data-[layout=desktop]/log:self-start">
        <SectionIcon id="checkin" accent={ACCENT} />
        <h2 className="flex-1 text-base font-semibold">Check-in</h2>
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
      {hasNote && <div className="group-data-[layout=desktop]/log:col-start-2"><NoteRow initial={checkIn?.note ?? ""} onSave={(note) => onSave({ note })} /></div>}
    </section>
  );
}
