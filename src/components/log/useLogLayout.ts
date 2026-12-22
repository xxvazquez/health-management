"use client";

import { useSyncExternalStore } from "react";

export type LogLayout = "phone" | "tablet" | "desktop";

const DESKTOP = "(min-width: 1024px)";
/** Tall enough too, so a phone turned sideways keeps the phone layout. */
const TABLET = "(min-width: 768px) and (min-height: 500px)";

function current(): LogLayout {
  if (window.matchMedia(DESKTOP).matches) return "desktop";
  return window.matchMedia(TABLET).matches ? "tablet" : "phone";
}

function subscribe(onChange: () => void) {
  const queries = [DESKTOP, TABLET].map((q) => window.matchMedia(q));
  for (const q of queries) q.addEventListener("change", onChange);
  return () => {
    for (const q of queries) q.removeEventListener("change", onChange);
  };
}

/** Which of Log's three layouts fits the window. */
export function useLogLayout(): LogLayout {
  return useSyncExternalStore(subscribe, current, () => "phone");
}
