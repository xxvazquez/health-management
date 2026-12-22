"use client";

import { MealTimelineSheet, TimelineEntrySheet } from "@/components/log/TimelineSheets";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { TimelineEntry } from "@/lib/logCandidates";
import type { RawStoolLog } from "@/lib/types";

export type LogTimelineSheetsProps = {
  date: string;
  readOnly: boolean;
  isPending: (key: string) => boolean;
  onDeleteEntry: (entry: TimelineEntry) => void;
  /** An entry whose Delete was picked from its row menu, awaiting confirmation. */
  menuDeleteEntry: TimelineEntry | null;
  onCloseMenuDelete: () => void;
  mealSheet: { tag: string; entries: TimelineEntry[]; sharedTime: string | null } | null;
  mealRating: (mealTag: string) => number | null;
  mealNote: (mealTag: string) => string | null;
  onRateMeal: (mealTag: string, rating: number | null) => void;
  onSaveMealNote: (mealTag: string, note: string) => void;
  productName: (productId: string) => string;
  onSaveMealAsRecipe: (mealTag: string, itemIds: string[]) => void;
  onCloseMeal: () => void;
  /** The entry whose detail sheet is open; it covers the meal sheet. */
  detail: { entry: TimelineEntry; valueReadOnly: boolean; stoolLog: RawStoolLog | undefined; confirmingDelete: boolean } | null;
  onOpenEntry: (key: string) => void;
  onChangeTime: (entry: TimelineEntry, time: string) => void;
  onChangeMeal: (entry: TimelineEntry, mealTag: string) => void;
  onChangeValue: (entry: TimelineEntry, value: number) => void;
  onSaveNote: (entry: TimelineEntry, content: string) => void;
  onToggleDelete: (key: string) => void;
  onCloseEntry: () => void;
};

/** The timeline's sheets and row-menu delete confirmation. Rendered on every
 * tab, since section rows open an entry's sheet too. */
export function LogTimelineSheets({
  date,
  readOnly,
  isPending,
  onDeleteEntry,
  menuDeleteEntry,
  onCloseMenuDelete,
  mealSheet,
  mealRating,
  mealNote,
  onRateMeal,
  onSaveMealNote,
  productName,
  onSaveMealAsRecipe,
  onCloseMeal,
  detail,
  onOpenEntry,
  onChangeTime,
  onChangeMeal,
  onChangeValue,
  onSaveNote,
  onToggleDelete,
  onCloseEntry,
}: LogTimelineSheetsProps) {
  return (
    <>
      {menuDeleteEntry && (
        <ConfirmDialog
          title={`Delete ${menuDeleteEntry.item}?`}
          message={`The ${menuDeleteEntry.time} entry will be removed.`}
          confirmLabel="Delete"
          destructive
          onConfirm={() => {
            onDeleteEntry(menuDeleteEntry);
            onCloseMenuDelete();
          }}
          onClose={onCloseMenuDelete}
        />
      )}
      {mealSheet && !detail && (
        <MealTimelineSheet
          key={`${date}|${mealSheet.tag}`}
          mealTag={mealSheet.tag}
          entries={mealSheet.entries}
          sharedTime={mealSheet.sharedTime}
          rating={mealRating(mealSheet.tag)}
          onRate={(r) => onRateMeal(mealSheet.tag, r)}
          note={mealNote(mealSheet.tag)}
          onSaveNote={(note) => onSaveMealNote(mealSheet.tag, note)}
          productName={productName}
          isPending={isPending}
          onOpenEntry={onOpenEntry}
          onSaveAsRecipe={(itemIds) => onSaveMealAsRecipe(mealSheet.tag, itemIds)}
          onClose={onCloseMeal}
        />
      )}
      {detail && (
        <TimelineEntrySheet
          entry={detail.entry}
          busy={isPending(detail.entry.key)}
          noteBusy={isPending(`note:${detail.entry.itemIdentity}`)}
          readOnly={readOnly}
          valueReadOnly={detail.valueReadOnly}
          stoolLog={detail.stoolLog}
          confirmingDelete={detail.confirmingDelete}
          onChangeTime={(t) => onChangeTime(detail.entry, t)}
          onChangeMeal={(v) => onChangeMeal(detail.entry, v)}
          onChangeValue={(v) => onChangeValue(detail.entry, v)}
          onSaveNote={(content) => onSaveNote(detail.entry, content)}
          onToggleDelete={() => onToggleDelete(detail.entry.key)}
          onConfirmDelete={() => {
            onDeleteEntry(detail.entry);
            onCloseEntry();
          }}
          onClose={onCloseEntry}
        />
      )}
    </>
  );
}
