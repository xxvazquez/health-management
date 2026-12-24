import type { ReactNode } from "react";

/** One choice out of a few in a slim line, for what the things below it follow. */
export function Slim<T extends string>({ label, words, chosen, name, icon, tone, onPick }: { label: string; words: readonly T[]; chosen: T; name: (word: T) => string; icon?: (word: T) => ReactNode; tone?: (word: T) => string; onPick: (word: T) => void }) {
  return (
    <div className="slim" role="group" aria-label={label}>
      {words.map((word) => (
        <button key={word} aria-label={name(word)} aria-pressed={word === chosen} className={tone?.(word)} onClick={() => onPick(word)}>
          <span>{icon ? icon(word) : name(word)}</span>
        </button>
      ))}
    </div>
  );
}
