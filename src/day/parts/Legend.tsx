import type { ReactNode } from "react";

interface Kind<T extends string> {
  band: T;
  name: string;
  /** Stands in place of its colour. */
  icon?: ReactNode;
}

/** What the colours mean, each to tap to show only that. Many slide in one row. */
export function Legend<T extends string>({ label, sliding = false, kinds, chosen, onPick }: { label: string; sliding?: boolean; kinds: readonly Kind<T>[]; chosen: (kind: T) => boolean; onPick: (kind: T) => void }) {
  return (
    <div className={sliding ? "legend sliding" : "legend"} role="group" aria-label={label}>
      {kinds.map(({ band, name, icon }) => (
        <button key={band} className={icon ? "pictured" : `t-${band}`} aria-pressed={chosen(band)} onClick={() => onPick(band)}>
          {icon}
          {name}
        </button>
      ))}
    </div>
  );
}
