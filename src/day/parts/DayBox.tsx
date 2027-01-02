import { Fragment, type ReactNode } from "react";
import { shadeClass } from "./shade";

/** One record in the week: its icon with a short text below. With a `shade` from 1 to 5 it is darker the more it was. */
export function DayBox({ tone, shade, icon, text, says, onOpen }: { tone?: string; shade?: number; icon: ReactNode; text?: ReactNode; says: string; onOpen: () => void }) {
  return (
    <button className={["box", tone, shadeClass(shade)].filter(Boolean).join(" ")} aria-label={says} onClick={onOpen}>
      <span>
        {icon}
        {text}
      </span>
    </button>
  );
}

/** The boxes of a day where each of the `lines` stands at the same height on every day. One without a box leaves its place empty, as long as another follows. */
export function linedUp<T>(lines: readonly T[], boxOf: (line: T) => ReactNode): ReactNode[] {
  const boxes = lines.map(boxOf);
  return boxes.slice(0, boxes.findLastIndex(Boolean) + 1).map((box, i) => <Fragment key={i}>{box || <span className="box" />}</Fragment>);
}
