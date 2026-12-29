"use client";

import type { CSSProperties, ReactNode } from "react";
import { Choices, type ChoiceGroup, type Placed } from "./Choices";
import { Icon } from "./icons";

export interface ThingGroup extends ChoiceGroup {
  icon?: (word: string) => ReactNode;
  /** What a screen reader adds to the name. */
  about?: (word: string) => string | undefined;
  /** When it was last, at the right margin so that every date stands below the other, and whether it stands in red. */
  last?: (word: string) => ReactNode;
  late?: (word: string) => boolean;
  /** How often it was done, of how many times. Once of one without it. */
  count?: (word: string) => { n: number; most: number };
  /** What else stands at the right once it is done, before the date. */
  answer?: (word: string) => ReactNode;
}

/** Things with a name, one below the other: the icon is what one taps, with the whole row around it. Once done it has a tick and is a little darker, and before that the right says how many of the planned times are.
 * `days` is the longest count of days, so that its column is as wide in every row and no wider. */
export function Things({ chosen, name = (word) => word, says = name, icon, about, last, late, count, answer, days = 1, ...rest }: ThingGroup & Placed & { days?: number }) {
  const columns = { "--figures": String(days).length } as CSSProperties;
  return (
    <Choices look="things" style={columns} {...rest}>
      {(word, pick) => {
        const on = chosen.includes(word);
        const before = last?.(word);
        const { n, most } = count?.(word) ?? { n: on ? 1 : 0, most: 1 };
        const some = n > 0 && n < most && `${n} of ${most}`;
        const more = on && answer?.(word);
        return (
          <button aria-label={says(word)} aria-description={about?.(word)} aria-pressed={on} onClick={pick}>
            <span className="tile">
              {icon?.(word)}
              {on && !some && (
                <span className="ticked">
                  <Icon name="done" size={10} />
                </span>
              )}
            </span>
            <span className="called">{name(word)}</span>
            {(more || some) && (
              <span className="answer">
                {more}
                {some}
              </span>
            )}
            {before && <span className={`since${late?.(word) ? " late" : ""}`}>{before}</span>}
          </button>
        );
      }}
    </Choices>
  );
}
