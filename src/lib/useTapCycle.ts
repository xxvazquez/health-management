import { useCallback, useEffect, useRef, useState } from "react";

const SETTLE_MS = 500;

/**
 * Optimistic, coalesced 1 → 2 → 3 → clear taps (symptom intensity, supplement
 * doses). Each tap shows its value at once; one debounced write per item
 * persists the value the taps settle on, so a quick burst never reads a stale
 * snapshot. Taps still waiting are written straight away when the app is
 * hidden or closed, or the screen unmounts.
 *
 * `commit` runs the caller's latest write for that item; it reads the settled
 * value with `target(id)` and calls `settle(id, value)` once it's saved.
 */
export function useTapCycle<T>({
  commit,
  isBusy,
}: {
  commit: (entry: T) => Promise<void>;
  /** True while a previous write for this entry is still running. */
  isBusy: (entry: T) => boolean;
}) {
  const [targets, setTargets] = useState<Map<string, number | null>>(() => new Map());
  const targetsRef = useRef(targets);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const queued = useRef(new Map<string, T>());
  const latest = useRef({ commit, isBusy });
  useEffect(() => {
    latest.current = { commit, isBusy };
  });

  const write = useCallback((next: Map<string, number | null>) => {
    targetsRef.current = next;
    setTargets(next);
  }, []);

  const schedule = useCallback((id: string, entry: T, delay = SETTLE_MS) => {
    function arm(wait: number) {
      timers.current.set(
        id,
        setTimeout(() => {
          // Still saving the previous tap: wait for it, so this one isn't lost.
          if (latest.current.isBusy(entry)) return arm(SETTLE_MS);
          timers.current.delete(id);
          queued.current.delete(id);
          void latest.current.commit(entry);
        }, wait),
      );
    }
    const running = timers.current.get(id);
    if (running) clearTimeout(running);
    queued.current.set(id, entry);
    arm(delay);
  }, []);

  useEffect(() => {
    const pending = timers.current;
    function flush() {
      for (const [id, entry] of queued.current) {
        if (latest.current.isBusy(entry)) continue;
        clearTimeout(pending.get(id));
        pending.delete(id);
        queued.current.delete(id);
        void latest.current.commit(entry);
      }
    }
    function onVisibility() {
      if (document.visibilityState === "hidden") flush();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      flush();
      for (const t of pending.values()) clearTimeout(t);
    };
  }, []);

  /** The value to show: the settling tap if there is one, else `persisted`. */
  const display = useCallback((id: string, persisted: number | null) => (targets.has(id) ? (targets.get(id) ?? null) : persisted), [targets]);

  /** One tap: advance from what's shown and queue the write. */
  const cycle = useCallback(
    (id: string, entry: T, persisted: number | null) => {
      const cur = targetsRef.current.has(id) ? (targetsRef.current.get(id) ?? null) : persisted;
      const next = cur == null ? 1 : cur >= 3 ? null : cur + 1;
      write(new Map(targetsRef.current).set(id, next));
      schedule(id, entry);
    },
    [schedule, write],
  );

  /** Shows `value` and writes it without waiting for more taps (Undo). */
  const set = useCallback(
    (id: string, entry: T, value: number | null) => {
      write(new Map(targetsRef.current).set(id, value));
      schedule(id, entry, 0);
    },
    [schedule, write],
  );

  /** The value the taps settled on (undefined when there were none). */
  const target = useCallback((id: string) => targetsRef.current.get(id), []);

  /** Drops the shown value once `saved` is written, unless another tap
   * changed it meanwhile — that one has its own write queued. */
  const settle = useCallback(
    (id: string, saved: number | null | undefined) => {
      if (timers.current.has(id) || targetsRef.current.get(id) !== saved) return;
      const next = new Map(targetsRef.current);
      next.delete(id);
      write(next);
    },
    [write],
  );

  return { display, cycle, set, target, settle };
}
