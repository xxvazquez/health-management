"use client";

import type { ReactNode } from "react";
import { Choices, type ChoiceGroup, type Placed } from "./Choices";
import { Ticked } from "./Ticked";

export interface ThingGroup extends ChoiceGroup {
  icon?: (word: string) => ReactNode;
  /** What a screen reader adds to the name. */
  about?: (word: string) => string | undefined;
  /** The colour of its icon once done, such as that of whoever did it. */
  tone?: (word: string) => string;
  /** What is said at the right, such as when it was done, and whether it stands in red. */
  last?: (word: string) => ReactNode;
  late?: (word: string) => boolean;
  /** How long ago it was last (`Ago`), at the margin. It has a tap of its own. */
  ago?: (word: string) => ReactNode;
  /** How often it was done, of how many times. Once of one without it. With `over` the right also says how often when that is more than planned. */
  count?: (word: string) => { n: number; most: number; over?: boolean };
}

/** Things with a name, one below the other: the icon is what one taps, with the whole row around it. Once done it has a tick and is a little darker, and before that the right says how many of the planned times are.
 * `beside` puts them in two columns where their names have room: those it names at the right, or else the second half. Two or three have two columns as well. */
export function Things({ chosen, name = (word) => word, says = name, icon, tone, about, last, late, count, beside, ago, ...rest }: ThingGroup & Placed & { beside?: boolean | ((word: string) => boolean) }) {
  // Those named go to the right only while both columns get something.
  const right = (word: string, order: string[]) => (typeof beside === "function" && order.some(beside) && !order.every(beside) ? beside(word) : order.indexOf(word) >= order.length / 2);
  return (
    <Choices look={beside ? "things twos" : "things"} onRight={beside ? right : undefined} {...rest}>
      {(word, pick) => {
        const on = chosen.includes(word);
        const before = last?.(word);
        const { n, most, over } = count?.(word) ?? { n: on ? 1 : 0, most: 1, over: false };
        const some = n > 0 && n < most && `${n} of ${most}`;
        const answer = some || (over && n > most && `${n} times`);
        return (
          <>
            <button aria-label={says(word)} aria-description={about?.(word)} aria-pressed={on} onClick={pick}>
              <span className={`tile${on && tone ? ` ${tone(word)}` : ""}`}>
                {icon?.(word)}
                {on && !some && <Ticked />}
              </span>
              <span className="called">{name(word)}</span>
              {answer && <span className="answer">{answer}</span>}
              {before && <span className={`since${late?.(word) ? " late" : ""}`}>{before}</span>}
            </button>
            {ago?.(word)}
          </>
        );
      }}
    </Choices>
  );
}
