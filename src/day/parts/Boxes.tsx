"use client";

import type { ReactNode } from "react";
import { Choices, type ChoiceGroup, type Placed } from "./Choices";
import { Ticked } from "./Ticked";

export interface BoxGroup extends ChoiceGroup {
  /** What stands in the box. The name is only heard. */
  inside?: (word: string) => ReactNode;
  /** They share the whole width, for words. */
  wide?: boolean;
  /** What the numbers in the boxes count. */
  unit?: string;
}

/** One group of choices, every box as small as the icon of a row. What is chosen has a tick. */
export function Boxes({ chosen, name = (word) => word, says = name, inside = name, unit, wide, end, ...rest }: BoxGroup & Placed) {
  return (
    <Choices look={wide ? "tiles wide" : "tiles"} end={unit ? <small>{unit}</small> : end} {...rest}>
      {(word, pick) => (
        <button aria-label={says(word)} aria-pressed={chosen.includes(word)} onClick={pick}>
          <span className="tile">
            {inside(word)}
            {chosen.includes(word) && <Ticked />}
          </span>
        </button>
      )}
    </Choices>
  );
}
