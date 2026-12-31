import type { ReactNode } from "react";

/** One record in the week: its icon with a short text below. */
export function DayBox({ tone = "", icon, text, says, onOpen }: { tone?: string; icon: ReactNode; text: ReactNode; says: string; onOpen: () => void }) {
  return (
    <button className={`box ${tone}`} aria-label={says} onClick={onOpen}>
      <span>
        {icon}
        {text}
      </span>
    </button>
  );
}

/** The empty place of something that has the same line on every day. */
export const NoBox = () => <span className="box" />;
