import type { NewStoolEntry } from "@/components/log/StoolTab";
import { haptic } from "@/lib/haptic";
import { combineDateAndTime, type TimelineEntry } from "@/lib/logCandidates";
import { createTimeOrderedId } from "@/lib/sortableId";
import {
  deleteLogByIdAndSync,
  deletePeriodLogAndSync,
  deleteStoolLogByIdAndSync,
  deleteWorkoutLogAndSync,
  putPeriodLogAndSync,
  putStoolLogAndSync,
  putWorkoutLogAndSync,
  setDiaryNoteAndSync,
  updateLogMealTagAndSync,
  updateLogTimeAndSync,
  updateStoolLogTimeAndSync,
} from "@/lib/supabase/sync";
import type { CollectionMethod, PeriodIntensity, RawPeriodLog, RawStoolLog, RawWorkoutLog } from "@/lib/types";

/**
 * Log's writes that edit what's already logged on `date`: timeline entries
 * (delete, meal, time, workout value, note), Stool entries and period days.
 * Every one is a no-op on demo data, runs under `run(key, …)` so a second tap
 * waits for the first, and ends with `afterWrite()` to reload the day. Each
 * resolves true once saved; a failure is reported by `run` and resolves false.
 */
export function useEntryWrites({
  date,
  readOnly,
  stoolLogs,
  workoutLogs,
  periodLogs,
  run,
  afterWrite,
}: {
  date: string;
  readOnly: boolean;
  stoolLogs: RawStoolLog[];
  workoutLogs: RawWorkoutLog[];
  periodLogs: RawPeriodLog[];
  run: (key: string, work: () => Promise<void>) => Promise<boolean>;
  afterWrite: () => Promise<void>;
}) {
  /** Deletes one timeline entry. Stool and Workout entries live in their
   * own tables, so this branches on `itemType`. */
  async function deleteEntry(entry: TimelineEntry) {
    if (readOnly) return false;
    return run(entry.key, async () => {
      if (entry.itemType === "stool") await deleteStoolLogByIdAndSync(entry.key);
      else if (entry.itemType === "workout") await deleteWorkoutLogAndSync(entry.key);
      else await deleteLogByIdAndSync(entry.key, entry.itemType);
      await afterWrite();
    });
  }

  /** Corrects an entry's meal / time of day (Food and Supplements). */
  async function changeEntryMeal(entry: TimelineEntry, mealTag: string) {
    if (readOnly || entry.itemType === "stool") return false;
    return run(entry.key, async () => {
      await updateLogMealTagAndSync(entry.key, mealTag);
      await afterWrite();
    });
  }

  /** Corrects when an entry happened, for every kind of entry. Workout logs
   * have no time-only update, so the row is re-put with a new `updatedAt`. */
  async function changeEntryTime(entry: TimelineEntry, time: string) {
    if (readOnly) return false;
    const iso = combineDateAndTime(date, time);
    return run(entry.key, async () => {
      if (entry.itemType === "stool") {
        await updateStoolLogTimeAndSync(entry.key, iso);
      } else if (entry.itemType === "workout") {
        const existing = workoutLogs.find((g) => g.id === entry.key);
        if (existing) await putWorkoutLogAndSync({ ...existing, updatedAt: new Date(iso).getTime() });
      } else {
        await updateLogTimeAndSync(entry.key, iso);
      }
      await afterWrite();
    });
  }

  /** Corrects a logged set's value in place (Workout only). */
  async function changeEntryValue(entry: TimelineEntry, value: number) {
    if (readOnly || entry.itemType !== "workout") return false;
    return run(entry.key, async () => {
      const existing = workoutLogs.find((g) => g.id === entry.key);
      if (existing) await putWorkoutLogAndSync({ ...existing, weightKg: value });
      await afterWrite();
    });
  }

  /** An entry's optional note. Stool keeps it on its own row; everything
   * else in the shared diary. Blank clears it. */
  async function saveNote(entry: TimelineEntry, content: string) {
    if (readOnly) return false;
    const note = content.trim() || null;
    return run(`note:${entry.itemIdentity}`, async () => {
      if (entry.itemType === "stool") {
        const existing = stoolLogs.find((s) => s.id === entry.itemIdentity);
        if (existing) await putStoolLogAndSync({ ...existing, note, updatedAt: new Date().toISOString() });
      } else {
        await setDiaryNoteAndSync(entry.itemIdentity, entry.itemType, date, note);
      }
      await afterWrite();
    });
  }

  function stoolLogFromDraft(id: string, entry: NewStoolEntry): RawStoolLog {
    return {
      id,
      date,
      loggedAt: combineDateAndTime(date, entry.loggedAtTime),
      bristolScores: entry.bristolScores,
      color: entry.color,
      floatation: entry.floatation,
      amount: entry.amount,
      pieceAmount: entry.pieceAmount,
      size: entry.size,
      characteristics: entry.characteristics,
      hygiene: entry.hygiene,
      symptoms: entry.symptoms,
      timeOnToiletMinutes: entry.timeOnToiletMinutes,
      note: entry.note,
      updatedAt: new Date().toISOString(),
    };
  }

  async function saveStoolEntry(entry: NewStoolEntry) {
    if (readOnly) return false;
    haptic();
    return run("stool:new", async () => {
      await putStoolLogAndSync(stoolLogFromDraft(createTimeOrderedId(), entry));
      await afterWrite();
    });
  }

  /** Corrects a saved Stool entry in place (same id, so no second entry). */
  async function updateStoolEntry(id: string, entry: NewStoolEntry) {
    if (readOnly) return false;
    return run(id, async () => {
      await putStoolLogAndSync(stoolLogFromDraft(id, entry));
      await afterWrite();
    });
  }

  async function deleteStoolEntry(id: string) {
    if (readOnly) return false;
    return run(id, async () => {
      await deleteStoolLogByIdAndSync(id);
      await afterWrite();
    });
  }

  /** Sets a period day, reusing that date's row when there is one. */
  async function setPeriodDay(forDate: string, intensity: PeriodIntensity, collectionMethods: CollectionMethod[]) {
    if (readOnly) return false;
    haptic();
    const existing = periodLogs.find((p) => p.date === forDate);
    return run(`period:${forDate}`, async () => {
      await putPeriodLogAndSync({ id: existing?.id ?? crypto.randomUUID(), date: forDate, intensity, collectionMethods, updatedAt: Date.now() });
      await afterWrite();
    });
  }

  async function clearPeriodDay(forDate: string) {
    if (readOnly) return false;
    const existing = periodLogs.find((p) => p.date === forDate);
    if (!existing) return false;
    return run(`period:${forDate}`, async () => {
      await deletePeriodLogAndSync(existing.id);
      await afterWrite();
    });
  }

  return {
    deleteEntry,
    changeEntryMeal,
    changeEntryTime,
    changeEntryValue,
    saveNote,
    saveStoolEntry,
    updateStoolEntry,
    deleteStoolEntry,
    setPeriodDay,
    clearPeriodDay,
  };
}
