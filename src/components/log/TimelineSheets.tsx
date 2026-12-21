"use client";

import { characteristicLabels } from "@/components/log/StoolTab";
import { stoolLabel } from "@/components/log/LastStoolCard";
import { MEAL_OPTIONS, STOOL_ACCENT } from "@/components/log/logSections";
import { TimelineNote, TimelineWorkoutValue } from "@/components/log/TimelineFields";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { TimePicker } from "@/components/ui/DatePicker";
import { FormGroup } from "@/components/ui/FormGroup";
import { RowMenu } from "@/components/ui/RowMenu";
import { Sheet } from "@/components/ui/Sheet";
import { StarRating } from "@/components/ui/StarRating";
import { ChevronIcon } from "@/components/ui/icons";
import { toTimeInputValue, type TimelineEntry } from "@/lib/logCandidates";
import { workoutValueLabel, type RawStoolLog } from "@/lib/types";
import { TYPE_ACCENT } from "@/taxonomy/categories";

/** A meal row's sheet on the Summary timeline: its rating and note, the
 * foods in it (each opening its own entry sheet) and "Save as recipe". */
export function MealTimelineSheet({
  mealTag,
  entries,
  sharedTime,
  rating,
  onRate,
  note,
  onSaveNote,
  productName,
  isPending,
  onOpenEntry,
  onSaveAsRecipe,
  onClose,
}: {
  mealTag: string;
  entries: TimelineEntry[];
  sharedTime: string | null;
  rating: number | null;
  onRate: (rating: number | null) => void;
  note: string | null;
  onSaveNote: (note: string) => void;
  productName: (productId: string) => string;
  isPending: (key: string) => boolean;
  onOpenEntry: (key: string) => void;
  onSaveAsRecipe: (itemIds: string[]) => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      title={mealTag}
      titleId="timeline-meal-title"
      onClose={onClose}
      subtitle={
        <span className="text-xs font-medium" style={{ color: TYPE_ACCENT.food }}>
          {entries.length} {entries.length === 1 ? "food" : "foods"}
          {sharedTime && ` · ${sharedTime}`}
        </span>
      }
    >
      <div className="flex flex-col gap-4">
        <FormGroup>
          <div className="flex min-h-11 items-center justify-between gap-3 pr-1.5 pl-3.5">
            <span className="text-sm" style={{ color: "var(--text-primary)" }}>
              Rating
            </span>
            <StarRating
              value={rating}
              onChange={onRate}
              accent={TYPE_ACCENT.food}
              label={`Rate ${mealTag}`}
            />
          </div>
          <div className="px-3.5 py-1">
            <TimelineNote note={note} busy={false} hidden={false} onSave={onSaveNote} />
          </div>
        </FormGroup>
        <div className="inset-rows grouped-card">
        {[...entries].reverse().map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => onOpenEntry(entry.key)}
            className="flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2 text-left"
            style={{ opacity: isPending(entry.key) ? 0.5 : 1 }}
          >
            {!sharedTime && (
              <span className="w-11 shrink-0 text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
                {entry.time}
              </span>
            )}
            <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
              {entry.productId ? `${entry.item} (${productName(entry.productId)})` : entry.item}
            </span>
            <ChevronIcon dir="right" size={13} />
          </button>
        ))}
      </div>
        <FormGroup>
          <button
            type="button"
            onClick={() => {
              onSaveAsRecipe(entries.filter((e) => e.itemType === "food").map((e) => e.itemIdentity));
              onClose();
            }}
            className="flex min-h-11 w-full items-center px-3.5 text-left text-sm font-medium"
            style={{ color: TYPE_ACCENT.food }}
          >
            Save as recipe
          </button>
        </FormGroup>
      </div>
    </Sheet>
  );
}

/** One timeline entry's sheet: time, meal / time of day, a workout value,
 * stool details, the note and Delete. `readOnly` is demo data. */
export function TimelineEntrySheet({
  entry,
  busy,
  noteBusy,
  readOnly,
  valueReadOnly,
  stoolLog,
  confirmingDelete,
  onChangeTime,
  onChangeMeal,
  onChangeValue,
  onSaveNote,
  onToggleDelete,
  onConfirmDelete,
  onClose,
}: {
  entry: TimelineEntry;
  busy: boolean;
  noteBusy: boolean;
  readOnly: boolean;
  valueReadOnly: boolean;
  stoolLog: RawStoolLog | undefined;
  confirmingDelete: boolean;
  onChangeTime: (time: string) => void;
  onChangeMeal: (mealTag: string) => void;
  onChangeValue: (value: number) => void;
  onSaveNote: (content: string) => void;
  onToggleDelete: () => void;
  onConfirmDelete: () => void;
  onClose: () => void;
}) {
  const hasMealTag = entry.itemType === "food" && (entry.mealTag || !readOnly);
  const hasNote = !readOnly || entry.note;
  const accent = entry.itemType === "stool" ? STOOL_ACCENT : TYPE_ACCENT[entry.itemType];
  return (
    <Sheet
      title={entry.item}
      titleId="timeline-entry-title"
      onClose={onClose}
      subtitle={
        <span className="text-xs font-medium" style={{ color: accent }}>
          {entry.untimed ? "From paper" : entry.time}
        </span>
      }
    >
      <div className="flex flex-col gap-3">
        <FormGroup>
          <div className="flex min-h-11 items-center justify-between gap-3 px-3.5">
            <span className="text-sm" style={{ color: "var(--text-primary)" }}>
              {entry.itemType === "outcome" ? "Started" : "Time"}
            </span>
            {entry.untimed ? (
              <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                None
              </span>
            ) : readOnly ? (
              <span className="text-sm tabular-nums" style={{ color: "var(--text-muted)" }}>
                {entry.time}
              </span>
            ) : (
              <TimePicker
                value={toTimeInputValue(entry.updatedAt)}
                disabled={busy}
                onChange={onChangeTime}
                ariaLabel={entry.itemType === "outcome" ? `When ${entry.item} started` : `Change time for ${entry.item}`}
                title={entry.itemType === "outcome" ? "When did it start?" : "Time"}
              />
            )}
          </div>

          {entry.itemType === "workout" && entry.category && (
            <div className="flex min-h-11 items-center justify-between gap-3 px-3.5">
              <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                Category
              </span>
              <span className="text-sm" style={{ color: "var(--text-secondary)" }}>
                {entry.category}
              </span>
            </div>
          )}

          {hasMealTag && (
            <div className="flex min-h-11 items-center justify-between gap-3 px-3.5">
              <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                {entry.itemType === "supplement" ? "Time of day" : "Meal"}
              </span>
              {readOnly ? (
                <span className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  {entry.mealTag ?? "—"}
                </span>
              ) : (
                <RowMenu
                  value={entry.mealTag ?? ""}
                  disabled={busy}
                  onChange={onChangeMeal}
                  ariaLabel={entry.itemType === "supplement" ? "Time of day" : "Meal"}
                  accent={accent}
                  options={[{ value: "", label: "Set meal", disabled: true }, ...MEAL_OPTIONS.map((m) => ({ value: m, label: m }))]}
                />
              )}
            </div>
          )}

          {entry.itemType === "workout" && entry.value != null && (
            <div className="flex min-h-11 items-center justify-between gap-3 px-3.5">
              <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                {workoutValueLabel(entry.unit ?? "kg")}
              </span>
              <TimelineWorkoutValue
                value={entry.value}
                unit={entry.unit ?? "kg"}
                name={entry.item}
                accent={accent}
                hidden={valueReadOnly}
                onChange={onChangeValue}
              />
            </div>
          )}
        </FormGroup>

        {entry.itemType === "stool" &&
          (() => {
            const full = stoolLog;
            if (!full) return null;
            const labels = characteristicLabels(full);
            const hasDetails =
              full.color || full.floatation || full.amount || full.pieceAmount || full.size || full.hygiene.length > 0 || full.symptoms.length > 0 || full.timeOnToiletMinutes != null || labels.length > 0;
            if (!hasDetails) return null;
            return (
              <FormGroup title="Details">
                <div className="flex flex-col gap-0.5 px-3.5 py-3 text-sm" style={{ color: "var(--text-secondary)" }}>
                  {(full.amount || full.pieceAmount || full.size) && <span>{[full.amount, full.pieceAmount, full.size].filter((v): v is NonNullable<typeof v> => Boolean(v)).map(stoolLabel).join(", ")}</span>}
                  {full.color && <span>Colour: {stoolLabel(full.color)}</span>}
                  {full.floatation && <span>{stoolLabel(full.floatation)}</span>}
                  {labels.length > 0 && <span>{labels.map(stoolLabel).join(", ")}</span>}
                  {full.symptoms.length > 0 && <span>{full.symptoms.map(stoolLabel).join(", ")}</span>}
                  {full.hygiene.length > 0 && <span>Hygiene: {full.hygiene.map(stoolLabel).join(", ")}</span>}
                  {full.timeOnToiletMinutes != null && <span>{full.timeOnToiletMinutes}m on toilet</span>}
                </div>
              </FormGroup>
            );
          })()}

        {hasNote && (
          <FormGroup title="Note">
            <div className="px-3.5 py-3">
              <TimelineNote
                note={entry.note}
                busy={noteBusy}
                hidden={readOnly}
                onSave={onSaveNote}
              />
            </div>
          </FormGroup>
        )}

        {!readOnly && (
          <FormGroup>
            <button
              type="button"
              onClick={onToggleDelete}
              disabled={busy}
              className="flex min-h-11 w-full items-center justify-center px-3.5 text-sm disabled:opacity-40"
              style={{ color: "var(--status-critical)" }}
            >
              Delete
            </button>
            {confirmingDelete && (
              <ConfirmDialog
                title={`Delete ${entry.item}?`}
                message={entry.untimed ? "This entry from paper will be removed." : `The ${entry.time} entry will be removed.`}
                confirmLabel="Delete"
                destructive
                busy={busy}
                onConfirm={onConfirmDelete}
                onClose={onToggleDelete}
              />
            )}
          </FormGroup>
        )}
      </div>
    </Sheet>
  );
}
