"use client";

import { usePreferences } from "@/lib/usePreferences";

/** Which sections of a screen are folded, kept in the synced preferences so
 * every device opens the screen the way it was left. */
export function useCollapsedSections(screen: string) {
  const { prefs, update } = usePreferences();
  const folded = prefs.collapsed?.[screen] ?? [];
  const isOpen = (section: string) => !folded.includes(section);
  const toggle = (section: string) => {
    const next = folded.includes(section) ? folded.filter((s) => s !== section) : [...folded, section];
    update({ collapsed: { ...prefs.collapsed, [screen]: next } });
  };
  return { isOpen, toggle };
}
