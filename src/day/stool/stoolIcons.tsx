import type { ReactNode } from "react";
import { Icon, type IconName } from "../parts/icons";

/** The seven Bristol types, each drawn as it looks. No icon set has them. */
const TYPES: Record<number, ReactNode> = {
  1: <><circle cx="8" cy="10" r="3"/><circle cx="17" cy="8" r="2.6"/><circle cx="20" cy="16" r="3"/><circle cx="11" cy="18" r="2.8"/></>,
  2: <><path d="M5 15c-1-4 3-6 5-4 1-3 6-3 7 0 3-2 7 1 6 4s-4 4-6 2c-2 3-5 3-7 1-2 1-4.5 0-5-3Z"/></>,
  3: <><rect x="4" y="10" width="20" height="9" rx="4.5"/><path d="M10 11v4M15 11v3M19 12v4"/></>,
  4: <><rect x="4" y="10.5" width="20" height="7.5" rx="3.75"/></>,
  5: <><path d="M4 11.5c-.3-2.6 1.8-4.4 4-3.9 1.4-1.6 4.3-1.3 5.2.6 1.9.5 2.6 2.8 1.3 4.3-.6 1.7-2.8 2.2-4.2 1.3-2 1.3-6 .6-6.3-2.3Z"/><path d="M13 20c-.1-2.2 1.7-3.5 3.5-3 1.3-1.5 3.9-1.2 4.8.5 2 .3 3 2.3 1.9 3.9-.8 1.5-2.9 1.7-4.1.7-2.1 1.2-5.9.7-6.1-2.1Z"/></>,
  6: <><path d="M5 15.5c-.3-1 .3-2 1.5-2.3-.3-1.2.6-2.4 2-2.2.2-1.3 1.7-2 2.8-1.2.8-1 2.4-.8 3 .3 1.2-.5 2.6.4 2.6 1.7 1.3.1 2.1 1.4 1.6 2.6 1 .5 1.1 2-.1 2.6-4.4 1.4-9 1.6-13.4-.1Z"/></>,
  7: <><path d="M4 11c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M4 16c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/></>,
};

/** The words Day offers, by their stored name. */
const WORDS: Record<string, IconName> = {
  "Abdominal cramps": "cramps",
  "Anal cramping": "stab",
  "Anal pressure": "pressure",
  Bleeding: "blood",
  "Burning sensation": "burning",
  "Incomplete evacuation": "unfinished",
  Mucus: "mucus",
  "Tense pelvic floor": "tense",
  Urgency: "urgent",
  "Visible food particles": "food",
  "Excessive flatulence": "gas",
  Smelly: "smelly",
  Sticky: "sticky",
  Straining: "straining",
  Floats: "floats",
  "Partially Floats": "partly",
  Clean: "clean",
  "Slightly Dirty": "paper",
  Dirty: "dirty",
  "Very Dirty": "dirtiest",
  Water: "water",
  "Water and soap": "soap",
  "Wet wipes": "wipes",
};
/** The same ball, larger each time. */
const SIZE: Record<string, number> = { Small: 0.4, Medium: 0.7, Large: 1 };

/** The icon of a word for a stool. The person's own words share one. */
export function WordIcon({ word }: { word: string }) {
  return word in SIZE ? <Icon name="ball" share={SIZE[word]} /> : <Icon name={WORDS[word] ?? "own"} />;
}

export function TypeIcon({ type, size = 24 }: { type: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {TYPES[type]}
    </svg>
  );
}
