"use client";

import type { CSSProperties, ReactNode } from "react";
import { Choices, type ChoiceGroup, type Placed } from "./Choices";
import { Icon } from "./icons";

export const Answer = ({ children }: { children: ReactNode }) => <span className="answer">{children}</span>;
/** One tick once it is done, and before that how many of the planned times are. Nothing for none. */
export const Done = ({ n, most = 1 }: { n: number; most?: number }) => (n > 0 ? <Answer>{n < most ? `${n} of ${most}` : <Icon name="done" />}</Answer> : null);

export interface ThingGroup extends ChoiceGroup {
  icon?: (word: string) => ReactNode;
  /** What a screen reader adds to the name. */
  about?: (word: string) => string | undefined;
  /** What was last, at the right, and whether it stands in red. */
  last?: (word: string) => ReactNode;
  late?: (word: string) => boolean;
  /** The answer at the right. A tick without one. */
  answer?: (word: string) => ReactNode;
}

/** Things with a name, one below the other: the icon is what one taps, darker once chosen, with the whole row around it, and the answer stands at the right.
 * `days` is the longest count of days, so that its column is as wide in every row and no wider. */
export function Things({ chosen, name = (word) => word, says = name, icon, about, last, late, answer, days = 1, ...rest }: ThingGroup & Placed & { days?: number }) {
  const columns = { "--figures": String(days).length } as CSSProperties;
  return (
    <Choices look="things" style={columns} {...rest}>
      {(word, pick) => {
        const on = chosen.includes(word);
        const before = last?.(word);
        return (
          <button aria-label={says(word)} aria-description={about?.(word)} aria-pressed={on} onClick={pick}>
            <span className="tile">{icon?.(word)}</span>
            <span className="called">{name(word)}</span>
            {before && <span className={`since${late?.(word) ? " late" : ""}`}>{before}</span>}
            {answer ? answer(word) : <Done n={on ? 1 : 0} />}
          </button>
        );
      }}
    </Choices>
  );
}
