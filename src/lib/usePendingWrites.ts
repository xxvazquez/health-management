import { useCallback, useRef, useState } from "react";

/**
 * Keys of the writes in flight. A key is held for the whole write, so a
 * second tap on the same row is ignored until the first one lands, and it
 * always clears, even when the write throws.
 */
export function usePendingWrites() {
  const pendingRef = useRef<Set<string>>(new Set());
  const [pendingKeys, setPendingKeys] = useState<ReadonlySet<string>>(() => new Set());

  /** For rendering: whether `key`'s write is running. */
  const isPending = useCallback((key: string) => pendingKeys.has(key), [pendingKeys]);

  /** For callbacks and timers: the same check, never a stale render's. */
  const isBusy = useCallback((key: string) => pendingRef.current.has(key), []);

  const run = useCallback(async (key: string, work: () => Promise<void>) => {
    if (pendingRef.current.has(key)) return;
    pendingRef.current.add(key);
    setPendingKeys(new Set(pendingRef.current));
    try {
      await work();
    } finally {
      pendingRef.current.delete(key);
      setPendingKeys(new Set(pendingRef.current));
    }
  }, []);

  return { pendingKeys, isPending, isBusy, run };
}
