import { Ticked } from "./Ticked";

/** One choice out of a few in a slim line, for what the things below it follow. */
export function Slim<T extends string>({ label, words, chosen, name, short = name, tone, onPick }: { label: string; words: readonly T[]; chosen: T; name: (word: T) => string; short?: (word: T) => string; tone?: (word: T) => string; onPick: (word: T) => void }) {
  return (
    <div className="slim" role="group" aria-label={label}>
      {words.map((word) => (
        <button key={word} aria-label={name(word)} aria-pressed={word === chosen} className={tone?.(word)} onClick={() => onPick(word)}>
          <span>
            {short(word)}
            {word === chosen && <Ticked />}
          </span>
        </button>
      ))}
    </div>
  );
}
