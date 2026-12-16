// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TimelineEntry } from "@/lib/logCandidates";
import type { RawPeriodLog, RawStoolLog, RawWorkoutLog } from "@/lib/types";
import * as sync from "@/lib/supabase/sync";
import { combineDateAndTime } from "@/lib/logCandidates";
import { useEntryWrites } from "./useEntryWrites";
import { usePendingWrites } from "@/lib/usePendingWrites";
import { onSaveFailure } from "@/lib/saveFailure";

afterEach(cleanup);

vi.mock("@/lib/haptic", () => ({ haptic: () => {} }));
vi.mock("@/lib/supabase/sync", () => {
  const fn = () => vi.fn(async () => undefined);
  return {
    deleteLogByIdAndSync: fn(),
    deletePeriodLogAndSync: fn(),
    deleteStoolLogByIdAndSync: fn(),
    deleteWorkoutLogAndSync: fn(),
    putPeriodLogAndSync: fn(),
    putStoolLogAndSync: fn(),
    putWorkoutLogAndSync: fn(),
    setDiaryNoteAndSync: fn(),
    updateLogMealTagAndSync: fn(),
    updateLogTimeAndSync: fn(),
    updateStoolLogTimeAndSync: fn(),
  };
});

const DATE = "2026-11-20";
const workout: RawWorkoutLog = { id: "w1", date: DATE, exercise: "Squat", weightKg: 60, updatedAt: 0 };
const stool = { id: "s1", date: DATE, note: "old" } as unknown as RawStoolLog;
const period: RawPeriodLog = { id: "p1", date: DATE, intensity: "Light", collectionMethods: [], updatedAt: 0 };

function entry(over: Partial<TimelineEntry>): TimelineEntry {
  return { key: "k1", itemIdentity: "i1", itemType: "habit", item: "Walk", time: "08:00", updatedAt: "", note: null, mealTag: null, value: null, ...over } as TimelineEntry;
}

function setup(readOnly = false) {
  const afterWrite = vi.fn(async () => {});
  const hook = renderHook(() => {
    const { run } = usePendingWrites();
    return useEntryWrites({ date: DATE, readOnly, stoolLogs: [stool], workoutLogs: [workout], periodLogs: [period], run, afterWrite });
  });
  return { w: () => hook.result.current, afterWrite };
}

describe("useEntryWrites", () => {
  beforeEach(() => vi.clearAllMocks());

  it("deletes each kind of entry from its own table, then reloads", async () => {
    const { w, afterWrite } = setup();
    await act(() => w().deleteEntry(entry({ key: "s1", itemType: "stool" })));
    await act(() => w().deleteEntry(entry({ key: "w1", itemType: "workout" })));
    await act(() => w().deleteEntry(entry({ key: "l1", itemType: "food" })));
    expect(sync.deleteStoolLogByIdAndSync).toHaveBeenCalledWith("s1");
    expect(sync.deleteWorkoutLogAndSync).toHaveBeenCalledWith("w1");
    expect(sync.deleteLogByIdAndSync).toHaveBeenCalledWith("l1", "food");
    expect(afterWrite).toHaveBeenCalledTimes(3);
  });

  it("moves a workout set's time by re-putting the row", async () => {
    const { w } = setup();
    await act(() => w().changeEntryTime(entry({ key: "w1", itemType: "workout" }), "18:30"));
    expect(sync.putWorkoutLogAndSync).toHaveBeenCalledWith({ ...workout, updatedAt: new Date(combineDateAndTime(DATE, "18:30")).getTime() });
    await act(() => w().changeEntryTime(entry({ key: "s1", itemType: "stool" }), "07:00"));
    expect(sync.updateStoolLogTimeAndSync).toHaveBeenCalledWith("s1", combineDateAndTime(DATE, "07:00"));
  });

  it("only changes the meal of non-stool entries and the value of workouts", async () => {
    const { w } = setup();
    await act(() => w().changeEntryMeal(entry({ itemType: "stool" }), "Lunch"));
    await act(() => w().changeEntryValue(entry({ itemType: "habit" }), 5));
    expect(sync.updateLogMealTagAndSync).not.toHaveBeenCalled();
    expect(sync.putWorkoutLogAndSync).not.toHaveBeenCalled();
    await act(() => w().changeEntryValue(entry({ key: "w1", itemType: "workout" }), 62.5));
    expect(sync.putWorkoutLogAndSync).toHaveBeenCalledWith({ ...workout, weightKg: 62.5 });
  });

  it("clears a blank note, keeping a stool note on its own row", async () => {
    const { w } = setup();
    await act(() => w().saveNote(entry({ itemIdentity: "i1" }), "   "));
    expect(sync.setDiaryNoteAndSync).toHaveBeenCalledWith("i1", "habit", DATE, null);
    await act(() => w().saveNote(entry({ itemIdentity: "s1", itemType: "stool" }), " soft "));
    expect(sync.putStoolLogAndSync).toHaveBeenCalledWith(expect.objectContaining({ id: "s1", note: "soft" }));
  });

  it("reuses a period day's row and clears only an existing one", async () => {
    const { w } = setup();
    await act(() => w().setPeriodDay(DATE, "Heavy", []));
    expect(sync.putPeriodLogAndSync).toHaveBeenCalledWith(expect.objectContaining({ id: "p1", intensity: "Heavy" }));
    await act(() => w().clearPeriodDay("2026-11-21"));
    expect(sync.deletePeriodLogAndSync).not.toHaveBeenCalled();
    await act(() => w().clearPeriodDay(DATE));
    expect(sync.deletePeriodLogAndSync).toHaveBeenCalledWith("p1");
  });

  it("writes nothing on demo data", async () => {
    const { w, afterWrite } = setup(true);
    await act(async () => {
      await w().deleteEntry(entry({}));
      await w().changeEntryTime(entry({}), "09:00");
      await w().saveNote(entry({}), "x");
      await w().setPeriodDay(DATE, "Light", []);
    });
    expect(Object.values(sync).some((f) => vi.isMockFunction(f) && f.mock.calls.length > 0)).toBe(false);
    expect(afterWrite).not.toHaveBeenCalled();
  });
});

describe("useEntryWrites: failed saves", () => {
  const failures = vi.fn();
  let stop = () => {};
  beforeEach(() => {
    vi.clearAllMocks();
    stop = onSaveFailure(failures);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    stop();
    vi.restoreAllMocks();
  });

  const draft = { loggedAtTime: "08:00", bristolScores: [4], color: null, floatation: null, amount: null, pieceAmount: null, size: null, characteristics: [], hygiene: [], symptoms: [], timeOnToiletMinutes: null, note: null } as never;

  it.each([
    ["a new Stool entry", "putStoolLogAndSync", (w: ReturnType<typeof useEntryWrites>) => w.saveStoolEntry(draft)],
    ["a Stool edit", "putStoolLogAndSync", (w: ReturnType<typeof useEntryWrites>) => w.updateStoolEntry("s1", draft)],
    ["a period day", "putPeriodLogAndSync", (w: ReturnType<typeof useEntryWrites>) => w.setPeriodDay(DATE, "Heavy", [])],
    ["clearing a period day", "deletePeriodLogAndSync", (w: ReturnType<typeof useEntryWrites>) => w.clearPeriodDay(DATE)],
    ["a timeline time change", "updateLogTimeAndSync", (w: ReturnType<typeof useEntryWrites>) => w.changeEntryTime(entry({}), "09:30")],
    ["a timeline delete", "deleteLogByIdAndSync", (w: ReturnType<typeof useEntryWrites>) => w.deleteEntry(entry({}))],
  ] as const)("reports %s that fails, resolves false, and saves on retry", async (_what, write, save) => {
    vi.mocked(sync[write]).mockRejectedValueOnce(new Error("write failed"));
    const { w, afterWrite } = setup();
    expect(await act(() => save(w()))).toBe(false);
    expect(failures).toHaveBeenCalledTimes(1);
    expect(afterWrite).not.toHaveBeenCalled();
    expect(await act(() => save(w()))).toBe(true);
    expect(sync[write]).toHaveBeenCalledTimes(2);
    expect(afterWrite).toHaveBeenCalledTimes(1);
  });

  it("saves a new Stool entry once when Save is tapped twice", async () => {
    let finish = () => {};
    vi.mocked(sync.putStoolLogAndSync).mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    const { w } = setup();
    let first!: Promise<boolean>;
    act(() => {
      first = w().saveStoolEntry(draft);
    });
    expect(await act(() => w().saveStoolEntry(draft))).toBe(false);
    await act(async () => {
      finish();
      expect(await first).toBe(true);
    });
    expect(sync.putStoolLogAndSync).toHaveBeenCalledTimes(1);
    expect(failures).not.toHaveBeenCalled();
  });
});

