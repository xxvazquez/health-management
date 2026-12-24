import type { ReactNode } from "react";
import { Icon, Line, type IconName } from "../parts/icons";

/** The seven Bristol types, each drawn as it looks. */
const TYPES: Record<number, ReactNode> = {
  1: <><circle cx="8" cy="10" r="3"/><circle cx="17" cy="8" r="2.6"/><circle cx="20" cy="16" r="3"/><circle cx="11" cy="18" r="2.8"/></>,
  2: <><path d="M5 15c-1-4 3-6 5-4 1-3 6-3 7 0 3-2 7 1 6 4s-4 4-6 2c-2 3-5 3-7 1-2 1-4.5 0-5-3Z"/></>,
  3: <><rect x="4" y="10" width="20" height="9" rx="4.5"/><path d="M10 11v4M15 11v3M19 12v4"/></>,
  4: <><rect x="4" y="10.5" width="20" height="7.5" rx="3.75"/></>,
  5: <><ellipse cx="8" cy="11" rx="3.5" ry="2.7"/><ellipse cx="18.5" cy="10.5" rx="4" ry="2.7"/><ellipse cx="13" cy="18" rx="4.2" ry="2.8"/></>,
  6: <><path d="M5 15.5c-.3-1 .3-2 1.5-2.3-.3-1.2.6-2.4 2-2.2.2-1.3 1.7-2 2.8-1.2.8-1 2.4-.8 3 .3 1.2-.5 2.6.4 2.6 1.7 1.3.1 2.1 1.4 1.6 2.6 1 .5 1.1 2-.1 2.6-4.4 1.4-9 1.6-13.4-.1Z"/></>,
  7: <><path d="M4 11c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M4 16c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/></>,
};

/** What came with a stool, by its stored name. */
const WITH: Record<string, ReactNode> = {
  "Abdominal cramps": <><path d="M3 8c3-3 6 3 9 0s6 3 9 0M3 16c3-3 6 3 9 0s6 3 9 0"/></>,
  "Anal cramping": <><path d="m13 2-8 12h7l-1 8 8-12h-7z"/></>,
  "Anal pressure": <><circle cx="12" cy="12" r="3"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></>,
  "Bleeding": <><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></>,
  "Burning sensation": <><path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3 0-6 2-10z"/></>,
  "Incomplete evacuation": <><circle cx="12" cy="12" r="9" strokeDasharray="3 3"/><path d="M12 7v5h5"/></>,
  "Mucus": <><circle cx="8" cy="9" r="4"/><circle cx="16.5" cy="8" r="2.5"/><circle cx="14.5" cy="16" r="4"/></>,
  "Tense pelvic floor": <><path d="M4 7c0 7 3 11 8 11s8-4 8-11M9 11l3-3 3 3M9 15l3-3 3 3"/></>,
  "Urgency": <><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></>,
  "Visible food particles": <><path d="M12 21v-9M12 12c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2-5-6-5 0 3 2 5 6 5z"/></>,
  "Excessive flatulence": <path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7"/>,
};
const HOW: Record<string, IconName> = { Smelly: "smelly", Sticky: "sticky", Straining: "straining", Floats: "floats", "Partially Floats": "partly", Small: "small", Medium: "medium", Large: "large", Clean: "paper0", "Slightly Dirty": "paper1", Dirty: "paper2", "Very Dirty": "paper3", Water: "water", "Water and soap": "soap", "Wet wipes": "wipes" };

/** The icon of one of the person's own words for a stool. */
export function WordIcon({ word }: { word: string }) {
  return WITH[word] ? <Line size={20}>{WITH[word]}</Line> : <Icon name={HOW[word] ?? "other"} />;
}

export function TypeIcon({ type, size = 24 }: { type: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {TYPES[type]}
    </svg>
  );
}
