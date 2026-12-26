/** What the colours mean, each to tap to show only that. */
export function Legend<T extends string>({ label, kinds, chosen, onPick }: { label: string; kinds: readonly { band: T; name: string }[]; chosen: (kind: T) => boolean; onPick: (kind: T) => void }) {
  return (
    <div className="legend" role="group" aria-label={label}>
      {kinds.map(({ band, name }) => (
        <button key={band} className={`t-${band}`} aria-pressed={chosen(band)} onClick={() => onPick(band)}>
          {name}
        </button>
      ))}
    </div>
  );
}
