/** A row that is on or off. */
export const Switch = ({ label, on, onTurn }: { label: string; on: boolean; onTurn: (on: boolean) => void }) => (
  <label className="turn">
    {label}
    <input type="checkbox" role="switch" checked={on} onChange={(event) => onTurn(event.target.checked)} />
  </label>
);
