"use client";

import { CheckInCard } from "@/components/log/CheckInCard";
import { DayTimeline } from "@/components/log/DayTimeline";
import { LastStoolCard } from "@/components/log/LastStoolCard";
import type { LogHeaderTab } from "@/components/log/LogHeader";
import { LogSectionList } from "@/components/log/LogSectionList";
import type { TimelineRow } from "@/components/log/logDerived";
import { STOOL_ACCENT, formatDateLabel, type LogTab } from "@/components/log/logSections";
import { MealTimelineSheet, TimelineEntrySheet } from "@/components/log/TimelineSheets";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/EmptyState";
import type { MoreMenuItem } from "@/components/ui/MoreMenu";
import type { TimelineEntry } from "@/lib/logCandidates";
import type { RawStoolLog } from "@/lib/types";

export type LogSummaryProps = {
  date: string;
  today: string;
  /** Holds back everything but the check-in until the day's data is read. */
  loading: boolean;
  /** The day's data couldn't be read: an error stands in for the timeline. */
  error?: boolean;
  /** The latest movement on or before the day; null when there's none or the card is turned off. */
  lastStool: RawStoolLog | null;
  sections: LogHeaderTab[];
  figures: Map<LogTab, string>;
  onOpenSection: (id: LogTab) => void;
  timelineRows: TimelineRow[];
  mealRating: (mealTag: string) => number | null;
  isPending: (key: string) => boolean;
  timelineMenuItems: (entry: TimelineEntry) => MoreMenuItem[];
  onOpenMeal: (mealTag: string) => void;
  onOpenEntry: (key: string) => void;
};

/** Log → Summary: the check-in, last movement and section list, beside the
 * day's timeline from `xl`. */
export function LogSummary({
  date,
  today,
  loading,
  error = false,
  lastStool,
  sections,
  figures,
  onOpenSection,
  timelineRows,
  mealRating,
  isPending,
  timelineMenuItems,
  onOpenMeal,
  onOpenEntry,
}: LogSummaryProps) {
  return (
    <div className="flex flex-col gap-3 lg:max-w-xl xl:grid xl:max-w-none xl:grid-cols-[minmax(0,36rem)_minmax(0,1fr)] xl:items-start xl:gap-5">
      <div className="flex flex-col gap-3">
        <CheckInCard date={date} />
        {!loading && lastStool && (
          <LastStoolCard entry={lastStool} dateLabel={formatDateLabel(lastStool.date, today)} accent={STOOL_ACCENT} onOpen={() => onOpenSection("stool")} />
        )}
        {!loading && <LogSectionList sections={sections} figures={figures} onOpen={onOpenSection} />}
        {!loading && error && <ErrorState what="this day's log" />}
      </div>
      {!loading && !error && timelineRows.length > 0 && (
        <DayTimeline
          title={`Timeline — ${formatDateLabel(date, today).toLowerCase()}`}
          rows={timelineRows}
          ratingFor={mealRating}
          isPending={isPending}
          menuItemsFor={timelineMenuItems}
          onOpenMeal={onOpenMeal}
          onOpenCoffee={() => onOpenSection("coffee")}
          onOpenEntry={onOpenEntry}
        />
      )}
    </div>
  );
}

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
