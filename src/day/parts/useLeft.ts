import { useEffect, useState } from "react";
import { useData } from "@/data/DataProvider";
import { dayOf } from "../time";

const KEY = "lauva-left";
type Left = { owner: string; on: string; values: Record<string, unknown> };

/** How this person left the screen today. A new day starts afresh. */
export function leftBy(owner: string): Record<string, unknown> {
  try {
    const left = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Left | null;
    return left?.owner === owner && left.on === dayOf(new Date()) ? left.values : {};
  } catch {
    return {};
  }
}

/** Keeps it on this device, because a phone may close the app at any moment. */
export function keepLeft(owner: string, name: string, value: unknown) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ owner, on: dayOf(new Date()), values: { ...leftBy(owner), [name]: value } } satisfies Left));
  } catch {
    // Without storage the app opens as on a new day.
  }
}

/** A state that is still there when the app opens again on the same day. Without a `name` it isn't kept, and `given` wins over what was left. */
export function useLeft<T>(name: string | undefined, start: T, given?: T) {
  const { owner } = useData();
  const [value, set] = useState<T>(() => (given !== undefined ? given : ((name && (leftBy(owner)[name] as T | undefined)) || start)));
  useEffect(() => {
    if (name) keepLeft(owner, name, value);
  }, [owner, name, value]);
  return [value, set] as const;
}
