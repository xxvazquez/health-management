import { useState } from "react";

/** Keeps the newest order on screen until it is stored, so that the storing of
 * an earlier move can't put something back while it is being moved on. */
export function useStored(stored: string[], store?: (next: string[]) => Promise<unknown>): [string[], (next: string[]) => void] {
  const [wanted, setWanted] = useState<string[] | null>(null);
  return [
    wanted ?? stored,
    (next) => {
      setWanted(next);
      void store?.(next).then(() => setWanted((now) => (now === next ? null : now)));
    },
  ];
}
