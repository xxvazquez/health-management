/** The switch by itself, for a row of `Fields`, which has its name. */
export const Switch = ({ says, on, onTurn }: { says?: string; on: boolean; onTurn: (on: boolean) => void }) => <input className="switch" type="checkbox" role="switch" aria-label={says} checked={on} onChange={(event) => onTurn(event.target.checked)} />;

/** Turns one thing on or off, at the right of the heading or row it belongs to. Where that names it already, only `says` does. Choosing between several is for boxes and `Slim`. */
export const Toggle = ({ children, says = children, on, onTurn }: { children?: string; says?: string; on: boolean; onTurn: (on: boolean) => void }) => (
  <label className="toggle">
    {children}
    <Switch says={says} on={on} onTurn={onTurn} />
  </label>
);
