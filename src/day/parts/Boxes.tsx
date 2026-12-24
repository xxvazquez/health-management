import type { ReactNode } from "react";

export interface BoxGroup {
  words: string[];
  chosen: string[];
  /** What to read below a box or to a screen reader, for a stored word. */
  name?: (word: string) => string;
  /** Shown in the box, with the word below it. */
  icon?: (word: string) => ReactNode;
  /** Shown in the box instead, with nothing below. */
  inside?: (word: string) => ReactNode;
  row?: 4 | 5 | 7;
  onPick: (word: string) => void;
}

/** One group of choices. Every choice is a box of the same size. Four in a row
 * leave longer words on one line; seven line up with the types of a stool. */
export function Boxes({ heading, words, chosen, name = (word) => word, icon, inside, row = 5, onPick }: BoxGroup & { heading: string }) {
  return (
    <section>
      <h3>{heading}</h3>
      <div className={`tiles row${row}`} role="group" aria-label={heading}>
        {words.map((word) => (
          <button key={word} aria-label={name(word)} aria-pressed={chosen.includes(word)} onClick={() => onPick(word)}>
            <span className="tile">{inside ? inside(word) : icon?.(word)}</span>
            {!inside && name(word)}
          </button>
        ))}
      </div>
    </section>
  );
}
