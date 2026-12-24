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
  up: <path d="m6 15 6-6 6 6"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  symptoms: <path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>,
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

const HEAD = "M15.5 21.5v-3h1.5q2 0 2-2v-2.5h2l-2.3-4.3a7.5 7.5 0 1 0-12.7 5.8v6";
const WAIST = "M5 2.5q2 5-1 10.5-1 4 .5 8.5M19 2.5q-2 5 1 10.5 1 4-.5 8.5";
/** Symptoms are drawn on the part of the body their name speaks of. The first
 * that fits counts, so the narrower words come first. */
const BODY: [RegExp, ReactNode][] = [
  [/tension|pressure in .*head/, <g key="drawn"><circle cx="12" cy="13.5" r="7.5"/><path d="M4.8 11.5q7.2-3.5 14.4 0M12 1.5v3M5 3.5l2 2.3M19 3.5l-2 2.3M9.5 16.5h5"/></g>],
  [/dizz|vertigo|light.?headed/, <g key="drawn"><path d={HEAD}/><path d="M11.8 10.3a.9.9 0 1 1 1.2-.8 2.3 2.3 0 0 1-4.3.8 3.5 3.5 0 0 1 5.3-4.3"/></g>],
  [/head|migraine/, <g key="drawn"><path d={HEAD}/><path d="M12.5 5l-3 4.7h4l-3 4.3"/></g>],
  [/tired|fatigue|exhaust|sleepy|drows/, <path key="drawn" d="M20 13.5a8 8 0 1 1-8.5-8.5M7.5 13q1.3 1 2.5 0M13.5 13q1.3 1 2.5 0M10.5 17h3M15.5 2.5h5l-5 5.5h5"/>],
  [/nausea|sick|vomit/, <g key="drawn"><circle cx="12" cy="12" r="10"/><path d="M15 10V9M9 10V9M9 16a5 5 0 0 1 6 0"/></g>],
  [/appetite/, <path key="drawn" d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7M2.1 21.8l6.4-6.3M19 5l-7 7"/>],
  [/bloat|swollen belly/, <g key="drawn"><path d="M8.5 2.5q.5 3-2.5 6-5 7 1.5 13M15.5 2.5q-.5 3 2.5 6 5 7-1.5 13"/><circle cx="12" cy="14" r="1"/></g>],
  [/flatul|\bgas\b|\bwind\b/, <path key="drawn" d="M12.8 19.6A2 2 0 1 0 14 16H2M17.5 8a2.5 2.5 0 1 1 2 4H2M9.8 4.4A2 2 0 1 1 11 8H2"/>],
  [/cramp/, <g key="drawn"><path d={WAIST}/><path d="M8.5 11q1.2-1.5 2.3 0t2.3 0 2.3 0M8.5 15q1.2-1.5 2.3 0t2.3 0 2.3 0"/></g>],
  [/(abdom|stomach|belly|tummy).*pressure/, <g key="drawn"><path d={WAIST}/><path d="M8.5 10l2.3 2.5-2.3 2.5M15.5 10l-2.3 2.5 2.3 2.5"/></g>],
  [/abdom|stomach|belly|tummy/, <g key="drawn"><path d={WAIST}/><path d="M12.5 8l-3 4.7h4l-3 4.3"/></g>],
  [/heartburn|reflux|o?esophag|chest/, <path key="drawn" d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>],
  [/dry|thirst/, <path key="drawn" d="M18.7 13.2C18.3 11.9 17.4 10.6 16 9.5c-2-1.6-3.5-4-4-6.5a10.7 10.7 0 0 1-.9 2.6M2 2l20 20M8.8 8.8A11 11 0 0 1 8 9.5C6 11.1 5 13 5 15a7 7 0 0 0 13.2 3.2"/>],
  [/hoarse|voice|throat|cough/, <path key="drawn" d="M12 19v3M15 9.3V5a3 3 0 0 0-5.7-1.3M17 17A7 7 0 0 1 5 12v-2M18.9 13.2A7 7 0 0 0 19 12v-2M2 2l20 20M9 9v3a3 3 0 0 0 5.1 2.1"/>],
  [/neck|cervical|shoulder/, <g key="drawn"><circle cx="12" cy="5.5" r="3.5"/><path d="M9.8 8.5v3.5q-6 .8-6.3 6.5M14.2 8.5v3.5q6 .8 6.3 6.5"/><circle cx="12" cy="16.5" r="1"/><path d="M12 13v.6M12 19.4v.6M8.5 16.5h.6M14.9 16.5h.6"/></g>],
  [/lower back|hip|pelvi/, <g key="drawn"><path d={WAIST}/><circle cx="12" cy="15.5" r="1"/><path d="M12 2.5v.01M12 5.5v.01M12 8.5v.01M12 12v.6M12 18.4v.6M8.5 15.5h.6M14.9 15.5h.6"/></g>],
  [/back|spine/, <g key="drawn"><circle cx="12" cy="4.8" r="2.8"/><path d="M4.5 21.5v-7q0-4 4-4h7q4 0 4 4v7"/><circle cx="12" cy="14.5" r="1"/><path d="M12 11v.6M12 17.4v.6M8.5 14.5h.6M14.9 14.5h.6"/></g>],
  [/toe|nail|finger/, <path key="drawn" d="M5.5 21.5V10a6.5 6.5 0 0 1 13 0v11.5M8.8 13V9.8a3.2 3.2 0 0 1 6.4 0V13q-3.2 1.5-6.4 0Z"/>],
];

export function SymptomIcon({ name }: { name: string }) {
  const word = name.toLowerCase();
  return <Line size={22}>{BODY.find(([part]) => part.test(word))?.[1] ?? ICONS.symptoms}</Line>;
}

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
