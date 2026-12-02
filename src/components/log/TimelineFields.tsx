"use client";

import { useEffect, useRef, useState } from "react";
import { AutoGrowTextarea } from "@/components/ui/AutoGrowTextarea";
import { ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";
import { WorkoutValueStepper } from "@/components/log/WorkoutTab";
import { useAutosaveText } from "@/lib/useAutosaveText";
import { workoutUnitLabel, type WorkoutUnit } from "@/lib/types";

/** The note row in a timeline entry's sheet — a borderless text field,
 * saved when it loses focus, the sheet closes or the app is backgrounded. Read-only for demo data. */
export function TimelineNote({
  note,
  busy,
  hidden,
  onSave,
}: {
  note: string | null;
  busy: boolean;
  hidden: boolean;
  onSave: (content: string) => void;
}) {
  const { text, setText, commit } = useAutosaveText(note ?? "", onSave);

  if (hidden) {
    return note ? (
      <p className="text-sm break-words whitespace-pre-wrap" style={{ color: "var(--text-secondary)" }}>
        {note}
      </p>
    ) : null;
  }

  return (
    <AutoGrowTextarea
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      rows={1}
      disabled={busy}
      placeholder="Add a note"
      aria-label="Note"
      className={`${ROW_TEXT_CLS} resize-none`}
      style={ROW_STYLE}
    />
  );
}

/** The sheet's editable workout value — the same stepper as the Workout
 * rows. Steps show at once; the write waits until the value settles so a
 * drag doesn't send one update per step. */
export function TimelineWorkoutValue({
  value,
  unit,
  name,
  accent,
  hidden,
  onChange,
}: {
  value: number;
  unit: WorkoutUnit;
  name: string;
  accent: string;
  hidden: boolean;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  if (hidden) {
    return (
      <span className="text-sm tabular-nums" style={{ color: "var(--text-secondary)" }}>
        {value} {workoutUnitLabel(unit)}
      </span>
    );
  }

  return (
    <WorkoutValueStepper
      value={draft}
      unit={unit}
      accent={accent}
      name={name}
      onChange={(next) => {
        setDraft(next);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => onChangeRef.current(next), 600);
      }}
    />
  );
}
