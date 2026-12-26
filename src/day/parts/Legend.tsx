import { useLongPress } from "./useLongPress";

interface Kind<T extends string> {
  band: T;
  name: string;
}

function One<T extends string>({ kind: { band, name }, chosen, onPick, onHold }: { kind: Kind<T>; chosen: boolean; onPick: () => void; onHold?: () => void }) {
  const holding = useLongPress(() => onHold?.());
  return (
    <button className={`t-${band}`} aria-pressed={chosen} onClick={onPick} {...(onHold && holding)}>
      {name}
    </button>
  );
}

/** What the colours mean, each to tap to show only that. One that `holds` does something else when it is held. */
export function Legend<T extends string>({ label, kinds, chosen, onPick, holds }: { label: string; kinds: readonly Kind<T>[]; chosen: (kind: T) => boolean; onPick: (kind: T) => void; holds?: { kind: T; onHold: () => void } }) {
  return (
    <div className="legend" role="group" aria-label={label}>
      {kinds.map((kind) => (
        <One key={kind.band} kind={kind} chosen={chosen(kind.band)} onPick={() => onPick(kind.band)} onHold={holds?.kind === kind.band ? holds.onHold : undefined} />
      ))}
    </div>
  );
}
