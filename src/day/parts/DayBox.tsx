import type { ReactNode } from "react";
import { shadeClass } from "./shade";

/** One record in the week: its icon with a short text below. With a `shade` from 1 to 5 it is darker the more it was. */
export function DayBox({ tone, shade, icon, text, says, onOpen }: { tone?: string; shade?: number; icon: ReactNode; text: ReactNode; says: string; onOpen: () => void }) {
  return (
    <button className={["box", tone, shadeClass(shade)].filter(Boolean).join(" ")} aria-label={says} onClick={onOpen}>
      <span>
        {icon}
        {text}
      </span>
    </button>
  );
}

/** The empty place of something that has the same line on every day. */
export const NoBox = () => <span className="box" />;
