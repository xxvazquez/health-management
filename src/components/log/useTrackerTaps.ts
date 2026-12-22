import { useRef } from "react";
import type { UndoOffer } from "@/components/log/UndoToast";
import { haptic } from "@/lib/haptic";
import { combineDateAndTime, type LogCandidate } from "@/lib/logCandidates";
import {
  decrementDailyLogAndSync,
  incrementDailyLogAndSync,
  restoreDayLogsAndSync,
  setDailyDurationAndSync,
  toggleDailyLogAndSync,
  updateLogTimeAndSync,
} from "@/lib/supabase/sync";
import { planTapUndo, type TapUndo } from "@/lib/tapUndo";
import type { RawLog } from "@/lib/types";
import { useTapCycle } from "@/lib/useTapCycle";
import { bandLabelForValue } from "@/taxonomy/inputKinds";

type CycleKind = "level" | "doses";

/** A tap waiting to be written. It carries its own day and time, so moving
 * to another day right after it doesn't move the entry. */
interface CycleTap {
  c: LogCandidate;
  kind: CycleKind;
  date: string;
  time: string;
  /** Set when this takes the last tap back. */
  undo?: TapUndo;
}

const tapKey = (date: string, itemIdentity: string) => `${date}|${itemIdentity}`;

/**
 * Taps on symptoms, supplements, habits and Sleep's bands: what each row
 * shows, the writes behind it, and an Undo offer that takes back only the
 * tap just made.
 */
export function useTrackerTaps({
  logs,
  date,
  time,
  readOnly,
  onSignIn,
  isBusy,
  run,
  afterWrite,
  offerUndo,
  dismissUndo,
}: {
  logs: readonly RawLog[];
  date: string;
  /** "HH:MM" a new entry is logged at. */
  time: string;
  readOnly: boolean;
  /** Offered instead of logging on example data. */
  onSignIn: () => void;
  isBusy: (key: string) => boolean;
  run: (key: string, work: () => Promise<void>) => Promise<boolean>;
  afterWrite: () => Promise<void>;
  offerUndo: (offer: UndoOffer) => void;
  dismissUndo: () => void;
}) {
  // The entries each item's taps added, by day: Undo removes only these.
  const created = useRef(new Map<string, Set<string>>());

  function noteCreated(day: string, log: RawLog) {
    const key = tapKey(day, log.itemIdentity);
    created.current.set(key, new Set(created.current.get(key)).add(log.identity));
  }
  const createdFor = (day: string, id: string) => created.current.get(tapKey(day, id)) ?? new Set<string>();

  const rowsOn = (day: string, id: string) => logs.filter((l) => l.date === day && l.itemIdentity === id);
  const savedLevel = (day: string, id: string) => {
    const value = rowsOn(day, id).filter((l) => l.value != null).at(-1)?.value;
    return value ? value : null;
  };
  const savedDoses = (day: string, id: string) => rowsOn(day, id).filter((l) => (l.value ?? 0) > 0).length || null;

  async function stamp(log: RawLog, day: string, at: string) {
    const iso = combineDateAndTime(day, at);
    if (log.updatedAt !== iso) await updateLogTimeAndSync(log.identity, iso);
  }

  async function addDose(tap: CycleTap) {
    const log = await incrementDailyLogAndSync(tap.c.itemIdentity, tap.c.itemType, tap.date);
    noteCreated(tap.date, log);
    await stamp(log, tap.date, tap.time);
  }

  async function setLevel(tap: CycleTap, level: number) {
    // A level change keeps the entry's logged time; only a new entry takes the picked one.
    const { log, created: isNew } = await setDailyDurationAndSync(tap.c.itemIdentity, tap.c.itemType, tap.date, level);
    if (!isNew) return;
    noteCreated(tap.date, log);
    await stamp(log, tap.date, tap.time);
  }

  async function restore(tap: CycleTap, undo: TapUndo) {
    const id = tap.c.itemIdentity;
    let missing = 0;
    await restoreDayLogsAndSync(id, tap.c.itemType, tap.date, (current) => {
      const plan = planTapUndo({ undo, kind: tap.kind, current, created: createdFor(tap.date, id) });
      missing = plan.missing;
      return plan;
    });
    if (missing > 0 && tap.kind === "level") await setLevel(tap, undo.shown!);
    else for (let n = 0; n < missing; n++) await addDose(tap);
  }

  async function commit(tap: CycleTap) {
    const { c, date: day } = tap;
    const id = c.itemIdentity;
    const key = tapKey(day, id);
    const settled = taps.target(key);
    await run(c.key, async () => {
      try {
        if (tap.undo) await restore(tap, tap.undo);
        else if (tap.kind === "doses") {
          const saved = savedDoses(day, id) ?? 0;
          for (let n = saved; n < (settled ?? 0); n++) await addDose(tap);
          for (let n = saved; n > (settled ?? 0); n--) await decrementDailyLogAndSync(id, day);
        } else if (settled != null) await setLevel(tap, settled);
        // Only clear a row that's there: the toggle would otherwise add one.
        else if (savedLevel(day, id) != null) await toggleDailyLogAndSync(id, c.itemType, day);
        await afterWrite();
      } finally {
        taps.settle(key, settled);
      }
    });
  }

  const taps = useTapCycle<CycleTap>({ commit, isBusy: ({ c }) => isBusy(c.key) });

  function cycle(c: LogCandidate, kind: CycleKind) {
    if (readOnly) return onSignIn();
    haptic();
    const id = c.itemIdentity;
    const key = tapKey(date, id);
    const saved = kind === "level" ? savedLevel(date, id) : savedDoses(date, id);
    const shown = taps.display(key, saved);
    const tap: CycleTap = { c, kind, date, time };
    const undo: TapUndo = { before: rowsOn(date, id), shown };
    taps.cycle(key, tap, saved);
    const next = taps.target(key);
    const message =
      next == null ? `${c.item} cleared` : kind === "level" ? `${c.item}, level ${next}` : next === 1 ? `${c.item} taken` : `${c.item}, ${next} doses`;
    offerUndo({ message, undo: () => taps.set(key, { ...tap, undo }, shown) });
  }

  /** Writes a plain tick or band at once, then offers to put the day's rows back as they were. */
  async function write(c: LogCandidate, message: string, work: () => Promise<RawLog | null>) {
    haptic();
    dismissUndo();
    const day = date;
    const before = rowsOn(day, c.itemIdentity);
    const saved = await run(c.key, async () => {
      const added = await work();
      if (added) {
        noteCreated(day, added);
        await stamp(added, day, time);
      }
      await afterWrite();
    });
    if (!saved) return;
    offerUndo({
      message,
      undo: () =>
        void run(c.key, async () => {
          await restoreDayLogsAndSync(c.itemIdentity, c.itemType, day, (current) =>
            planTapUndo({ undo: { before }, kind: "tick", current, created: createdFor(day, c.itemIdentity) }),
          );
          await afterWrite();
        }),
    });
  }

  function toggle(c: LogCandidate) {
    if (readOnly) return onSignIn();
    const on = savedDoses(date, c.itemIdentity) != null;
    void write(c, on ? `${c.item} cleared` : `${c.item} done`, async () => (await toggleDailyLogAndSync(c.itemIdentity, c.itemType, date)).added);
  }

  /** One entry per day; tapping the chosen band clears it. `value` is the band's midpoint in minutes. */
  function setBand(c: LogCandidate, value: number, isActive: boolean) {
    if (readOnly) return onSignIn();
    void write(c, isActive ? `${c.item} cleared` : `${c.item}, ${bandLabelForValue(c.item, value)}`, async () => {
      if (isActive) {
        await toggleDailyLogAndSync(c.itemIdentity, c.itemType, date);
        return null;
      }
      const { log, created: isNew } = await setDailyDurationAndSync(c.itemIdentity, c.itemType, date, value);
      return isNew ? log : null;
    });
  }

  /** A duration stepper's exact minutes, one entry per day. */
  function setDuration(c: LogCandidate, minutes: number) {
    if (readOnly) return onSignIn();
    void run(c.key, async () => {
      const { log, created: isNew } = await setDailyDurationAndSync(c.itemIdentity, c.itemType, date, minutes);
      if (isNew) await stamp(log, date, time);
      await afterWrite();
    });
  }

  return {
    /** The value a row shows now: a tap being saved, else `saved`. */
    display: (itemIdentity: string, saved: number | null) => taps.display(tapKey(date, itemIdentity), saved),
    levelOf: (id: string) => taps.display(tapKey(date, id), savedLevel(date, id)),
    dosesOf: (id: string) => taps.display(tapKey(date, id), savedDoses(date, id)),
    cycleSymptom: (c: LogCandidate) => cycle(c, "level"),
    cycleDose: (c: LogCandidate) => cycle(c, "doses"),
    toggle,
    setBand,
    setDuration,
  };
}
