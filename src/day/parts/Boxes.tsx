"use client";

import type { ReactNode } from "react";
import { Choices, type ChoiceGroup, type Placed } from "./Choices";

export interface BoxGroup extends ChoiceGroup {
  /** What stands in the box. The name is only heard. */
  inside?: (word: string) => ReactNode;
  /** Boxes as wide as two, for words. */
  wide?: boolean;
  /** What the numbers in the boxes count. */
  unit?: string;
}

/** Boxes side by side. */
export const BoxRow = ({ label, children }: { label: string; children: ReactNode }) => <div className="tiles" role="group" aria-label={label}>{children}</div>;

/** One group of choices, every box as large as a type of a stool. */
export function Boxes({ chosen, name = (word) => word, says = name, inside = name, wide, unit, end, ...rest }: BoxGroup & Placed) {
  return (
    <Choices look={wide ? "tiles wide" : "tiles"} end={unit ? <small>{unit}</small> : end} {...rest}>
      {(word, pick) => (
        <button aria-label={says(word)} aria-pressed={chosen.includes(word)} onClick={pick}>
          <span className="tile">{inside(word)}</span>
        </button>
      )}
    </Choices>
  );
}
