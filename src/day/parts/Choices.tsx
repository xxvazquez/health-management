"use client";

import type { CSSProperties, ReactNode } from "react";
import { Section } from "./Section";
import { useHold } from "./useHold";

/** What a group of choices needs, whether they stand in boxes or in rows. */
export interface ChoiceGroup {
  words: string[];
  chosen: string[];
  /** What it is called, for a stored word. */
  name?: (word: string) => string;
  /** What a screen reader says, when that is more than the name. */
  says?: (word: string) => string;
  onPick: (word: string) => void;
  /** Stores another order. Without it they keep their places. */
  onMove?: (words: string[]) => Promise<unknown>;
}

/** Where a group stands. Without a heading, `label` says what it is. The rest is as in `Section`. */
export interface Placed {
  heading?: string;
  label?: string;
  end?: ReactNode;
  steady?: boolean;
  small?: boolean;
  closed?: boolean;
  keep?: string | null;
  arranging?: boolean;
  onHold?: () => void;
}

/** The choices of one group, which can be held and moved. `children` draws one, and nothing is chosen while they are moved. `onRight` says which stand in the right one of two columns. */
export function Choices({ words, onPick, onMove, heading, label = heading, arranging = false, onHold, look, style, onRight, children, ...section }: Pick<ChoiceGroup, "words" | "onPick" | "onMove"> & Placed & { look: string; style?: CSSProperties; onRight?: (word: string, order: string[]) => boolean; children: (word: string, pick: () => void) => ReactNode }) {
  const { order, dragged, group } = useHold({ words, arranging, onHold: onMove && onHold, onMove });
  const choices = (
    <div className={`${look}${arranging && onMove ? " arranging" : ""}`} role="group" aria-label={label} style={style} {...group}>
      {order.map((word) => (
        <div key={word} data-word={word} className={[dragged === word && "held", onRight?.(word, order) && "right"].filter(Boolean).join(" ") || undefined}>
          {children(word, () => !arranging && onPick(word))}
        </div>
      ))}
    </div>
  );
  return heading ? (
    <Section heading={heading} {...section}>
      {choices}
    </Section>
  ) : (
    <section>{choices}</section>
  );
}
