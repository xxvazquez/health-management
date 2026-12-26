import type { ReactNode } from "react";

/** One record in the week: its icon with a short text below, and what that counts. */
export function DayBox({ tone, icon, text, unit, says, onOpen }: { tone: string; icon: ReactNode; text: ReactNode; unit?: string; says: string; onOpen: () => void }) {
  return (
    <button className={`box ${tone}`} aria-label={says} onClick={onOpen}>
      <span>
        {icon}
        {text}
        {unit && <small>{unit}</small>}
      </span>
    </button>
  );
}
