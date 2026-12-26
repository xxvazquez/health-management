/** What the colours mean, each to tap to show only that. At the `side` of a picture they stand below each other. */
export function Legend<T extends string>({ label, kinds, chosen, side, onPick }: { label: string; kinds: readonly { band: T; name: string }[]; chosen: (kind: T) => boolean; side?: boolean; onPick: (kind: T) => void }) {
  return (
    <div className={side ? "legend side" : "legend"} role="group" aria-label={label}>
      {kinds.map(({ band, name }) => (
        <button key={band} className={`t-${band}`} aria-pressed={chosen(band)} onClick={() => onPick(band)}>
          {name}
        </button>
      ))}
    </div>
  );
}
