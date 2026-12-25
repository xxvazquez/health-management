/** Turns one thing on or off, at the right of the heading or row it belongs to. Where that names it already, only `says` does. Choosing between several is for boxes and `Slim`. */
export const Toggle = ({ children, says = children, on, onTurn }: { children?: string; says?: string; on: boolean; onTurn: (on: boolean) => void }) => (
  <label className="toggle">
    {children}
    <input type="checkbox" role="switch" aria-label={says} checked={on} onChange={(event) => onTurn(event.target.checked)} />
  </label>
);
