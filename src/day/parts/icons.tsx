import type { ReactNode } from "react";

// Some follow Lucide, whose licence is in public/licenses.txt.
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
  pencil: <path d="M4 20l1-4L16.5 4.5l3 3L8 19l-4 1zM14 7l3 3"/>,
  bin: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>,
  sort: <path d="m3 16 4 4 4-4M7 20V4M20 9h-5M15 11V6.5a2.5 2.5 0 0 1 5 0V11M15 14h5l-5 6h5"/>,
  waiting: <path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.5 1.06A4 4 0 0 1 17.5 18.5M12 19.5v-7M9.2 15.2 12 12.4l2.8 2.8"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  with: <><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></>,
  pellets: <><circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="9" r="2.5"/><circle cx="9" cy="16" r="2.5"/><circle cx="16.5" cy="16.5" r="2"/></>,
  pieces: <><rect x="4" y="5" width="12" height="5.5" rx="2.7"/><rect x="8" y="13.5" width="12" height="5.5" rx="2.7"/></>,
  colour: <><path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/></>,
  note: <><path d="M5 4h10l4 4v12H5zM15 4v4h4M9 12h6M9 16h4"/></>,
  other: <circle cx="12" cy="12" r="4"/>,
};
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <Line size={size}>{ICONS[name]}</Line>;
}

export function Line({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
