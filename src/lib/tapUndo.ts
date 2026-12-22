import type { RawLog } from "@/lib/types";

/** What a tap on a symptom, supplement or habit is undone to. */
export interface TapUndo {
  /** The item's rows for the day as last read before the tap. */
  before: readonly RawLog[];
  /** What the row showed before the tap: a symptom's level or a supplement's
   * doses. Left out for a plain tick, which goes back to `before` exactly. */
  shown?: number | null;
}

/** Oldest first, the order a dose is removed from the end of. */
function byTime(a: RawLog, b: RawLog): number {
  return (a.updatedAt ?? "").localeCompare(b.updatedAt ?? "") || a.identity.localeCompare(b.identity);
}

/**
 * The writes that reverse one tap. Rows from before it come back with their
 * own id and time, rows the taps added (`created`) go, and any other row on
 * the day is left alone. `missing` is how many rows still have to be logged
 * anew, for quick taps that were never saved one by one.
 */
export function planTapUndo({
  undo,
  kind,
  current,
  created,
}: {
  undo: TapUndo;
  kind: "level" | "doses" | "tick";
  current: readonly RawLog[];
  created: ReadonlySet<string>;
}): { put: RawLog[]; remove: RawLog[]; missing: number } {
  const { before, shown } = undo;
  const added = current.filter((l) => created.has(l.identity) && !before.some((b) => b.identity === l.identity)).sort(byTime);
  let wanted: RawLog[];
  let missing = 0;
  if (kind === "tick" || shown === undefined) wanted = [...before];
  else if (shown === null) wanted = [];
  else if (kind === "level") {
    const rows = before.length > 0 ? [...before] : added.slice(0, 1);
    // A day read back shows its last row's level.
    wanted = rows.map((l, i) => (i === rows.length - 1 ? { ...l, value: shown } : l));
    if (rows.length === 0) missing = 1;
  } else {
    wanted = [...[...before].sort(byTime), ...added].slice(0, shown);
    missing = shown - wanted.length;
  }

  const currentById = new Map(current.map((l) => [l.identity, l]));
  const wantedIds = new Set(wanted.map((l) => l.identity));
  return {
    put: wanted.flatMap((l) => {
      const now = currentById.get(l.identity);
      if (!now) return [l];
      return now.value === l.value ? [] : [{ ...now, value: l.value }];
    }),
    remove: current.filter((l) => !wantedIds.has(l.identity) && (created.has(l.identity) || before.some((b) => b.identity === l.identity))),
    missing,
  };
}
