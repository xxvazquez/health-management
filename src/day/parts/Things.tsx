"use client";

import type { CSSProperties, ReactNode } from "react";
import { Choices, type ChoiceGroup, type Placed } from "./Choices";
import { Ticked } from "./Ticked";

export interface ThingGroup extends ChoiceGroup {
  icon?: (word: string) => ReactNode;
  /** What a screen reader adds to the name. */
  about?: (word: string) => string | undefined;
  /** The colour of its icon once done, such as that of whoever did it. */
  tone?: (word: string) => string;
  /** When it was last, at the right margin so that every date stands below the other, and whether it stands in red. */
  last?: (word: string) => ReactNode;
  late?: (word: string) => boolean;
  /** How often it was done, of how many times. Once of one without it. */
  count?: (word: string) => { n: number; most: number };
}

/** Things with a name, one below the other: the icon is what one taps, with the whole row around it. Once done it has a tick and is a little darker, and before that the right says how many of the planned times are.
 * `beside` puts them in two columns where their names have room: those it names at the right, or else the second half.
 * `days` is the longest count of days, so that its column is as wide in every row and no wider. */
export function Things({ chosen, name = (word) => word, says = name, icon, tone, about, last, late, count, beside, days = 1, ...rest }: ThingGroup & Placed & { beside?: boolean | ((word: string) => boolean); days?: number }) {
  const columns = { "--figures": String(days).length } as CSSProperties;
  return (
    <Choices look={beside ? "things twos" : "things"} style={columns} onRight={beside ? (word, order) => (beside === true ? order.indexOf(word) >= order.length / 2 : beside(word)) : undefined} {...rest}>
      {(word, pick) => {
        const on = chosen.includes(word);
        const before = last?.(word);
        const { n, most } = count?.(word) ?? { n: on ? 1 : 0, most: 1 };
        const some = n > 0 && n < most && `${n} of ${most}`;
        return (
          <button aria-label={says(word)} aria-description={about?.(word)} aria-pressed={on} onClick={pick}>
            <span className={`tile${on && tone ? ` ${tone(word)}` : ""}`}>
              {icon?.(word)}
              {on && !some && <Ticked />}
            </span>
            <span className="called">{name(word)}</span>
            {some && <span className="answer">{some}</span>}
            {before && <span className={`since${late?.(word) ? " late" : ""}`}>{before}</span>}
          </button>
        );
      }}
    </Choices>
  );
}
