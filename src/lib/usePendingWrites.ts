import { useCallback, useEffect, useRef, useState } from "react";
import { reportSaveFailure } from "@/lib/saveFailure";

/**
 * Keys of the writes in flight. A key is held for the whole write, so a
 * second tap on the same row is ignored until the first one lands, and it
 * always clears, even when the write throws.
 *
 * A write that throws is reported to the user (`reportSaveFailure`) and then
 * `onFailure` runs, so the screen can re-read whatever part of it did save.
 * `run` resolves true only when the write ran and finished.
 */
export function usePendingWrites({ onFailure }: { onFailure?: () => void | Promise<void> } = {}) {
  const pendingRef = useRef<Set<string>>(new Set());
  const [pendingKeys, setPendingKeys] = useState<ReadonlySet<string>>(() => new Set());
  const onFailureRef = useRef(onFailure);
  useEffect(() => {
    onFailureRef.current = onFailure;
  });

  /** For rendering: whether `key`'s write is running. */
  const isPending = useCallback((key: string) => pendingKeys.has(key), [pendingKeys]);

  /** For callbacks and timers: the same check, never a stale render's. */
  const isBusy = useCallback((key: string) => pendingRef.current.has(key), []);

  const run = useCallback(async (key: string, work: () => Promise<void>): Promise<boolean> => {
    if (pendingRef.current.has(key)) return false;
    pendingRef.current.add(key);
    setPendingKeys(new Set(pendingRef.current));
    try {
      await work();
      return true;
    } catch (err) {
      reportSaveFailure(err);
      try {
        await onFailureRef.current?.();
      } catch {
        // The re-read failing is its own problem, reported where it happens.
      }
      return false;
    } finally {
      pendingRef.current.delete(key);
      setPendingKeys(new Set(pendingRef.current));
    }
  }, []);

  return { pendingKeys, isPending, isBusy, run };
}
