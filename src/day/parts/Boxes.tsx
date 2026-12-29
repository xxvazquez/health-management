"use client";

import type { ReactNode } from "react";
import { Choices, type ChoiceGroup, type Placed } from "./Choices";

export interface BoxGroup extends ChoiceGroup {
  /** Shown in the box, with its name below. */
  icon?: (word: string) => ReactNode;
  /** Shown in the box instead, with nothing below. */
  inside?: (word: string) => ReactNode;
  /** What the numbers in the boxes count. */
  unit?: string;
}

/** Boxes side by side. */
export const BoxRow = ({ label, children }: { label: string; children: ReactNode }) => <div className="tiles" role="group" aria-label={label}>{children}</div>;

/** One group of choices, every box as large as a type of a stool. */
export function Boxes({ chosen, name = (word) => word, says = name, icon, inside, unit, end, ...rest }: BoxGroup & Placed) {
  return (
    <Choices look={inside ? "tiles" : "tiles named"} end={unit ? <small>{unit}</small> : end} {...rest}>
      {(word, pick) => (
        <button aria-label={says(word)} aria-pressed={chosen.includes(word)} onClick={pick}>
          <span className="tile">{inside ? inside(word) : icon?.(word)}</span>
          {!inside && (
            <span>
              <span className="two">{name(word)}</span>
            </span>
          )}
        </button>
      )}
    </Choices>
  );
}
