import type { ReactNode } from "react";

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

const ICONS = {
  back: <><path d="m15 5-7 7 7 7"/></>,
  next: <><path d="m9 5 7 7-7 7"/></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/></>,
  clock: <><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></>,
  smelly: <><path d="M7 20c-2-3 2-5 0-8s2-5 0-8M12 20c-2-3 2-5 0-8s2-5 0-8M17 20c-2-3 2-5 0-8s2-5 0-8"/></>,
  sticky: <><path d="M4 5h16M7 5v7a2 2 0 0 0 4 0V5M13 5v12a2 2 0 0 0 4 0V5"/></>,
  straining: <><path d="M12 3v10M8 9l4 4 4-4M4 17c4 4 12 4 16 0"/></>,
  floats: <><ellipse cx="12" cy="8" rx="6" ry="3"/><path d="M3 15c3-3 6 3 9 0s6 3 9 0M3 20c3-3 6 3 9 0s6 3 9 0"/></>,
  partly: <><path d="M6 13a6 4 0 0 1 12 0M3 14c3-3 6 3 9 0s6 3 9 0M8 18a5 3 0 0 0 8 0"/></>,
  water: <><path d="M8 4s4 4.5 4 7.5a4 4 0 0 1-8 0C4 8.5 8 4 8 4zM17 11s3 3.5 3 6a3 3 0 0 1-6 0c0-2.5 3-6 3-6z"/></>,
  soap: <><rect x="4" y="12" width="16" height="8" rx="3"/><circle cx="8" cy="7" r="2"/><circle cx="14" cy="5" r="1.5"/><path d="M8 16h5"/></>,
  wipes: <><path d="M5 4h10l4 4v12H5zM15 4v4h4M9 13c2-2 4 2 6 0"/></>,
  small: <circle cx="12" cy="12" r="3"/>,
  medium: <circle cx="12" cy="12" r="6"/>,
  large: <circle cx="12" cy="12" r="9.5"/>,
  paper0: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/></>,
  paper1: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><circle cx="12" cy="11" r="1" fill="currentColor"/></>,
  paper2: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><circle cx="10" cy="9" r="1" fill="currentColor"/><circle cx="14" cy="13" r="1" fill="currentColor"/></>,
  paper3: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><circle cx="10" cy="8" r="1" fill="currentColor"/><circle cx="14" cy="8" r="1" fill="currentColor"/><circle cx="10" cy="13" r="1" fill="currentColor"/><circle cx="14" cy="13" r="1" fill="currentColor"/></>,
  edit: <><path d="M14 17H5M19 7h-9"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></>,
  grip: <path d="M5 9h14M5 15h14"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  with: <><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></>,
  pellets: <><circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="9" r="2.5"/><circle cx="9" cy="16" r="2.5"/><circle cx="16.5" cy="16.5" r="2"/></>,
  pieces: <><rect x="4" y="5" width="12" height="5.5" rx="2.7"/><rect x="8" y="13.5" width="12" height="5.5" rx="2.7"/></>,
  colour: <><path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/></>,
  note: <><path d="M5 4h10l4 4v12H5zM15 4v4h4M9 12h6M9 16h4"/></>,
  other: <circle cx="12" cy="12" r="4"/>,
};
export type IconName = keyof typeof ICONS;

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

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <Line size={size}>{ICONS[name]}</Line>;
}

/** The icon of one of the person's own words for a stool. */
export function WordIcon({ word }: { word: string }) {
  return <Line size={20}>{WITH[word] ?? ICONS[HOW[word] ?? "other"]}</Line>;
}

export function TypeIcon({ type, size = 24 }: { type: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {TYPES[type]}
    </svg>
  );
}

function Line({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
