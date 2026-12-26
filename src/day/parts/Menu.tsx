import { useState, type ReactNode } from "react";
import { Icon } from "./icons";

/** Looks like a `Menu`, and opens a panel of the app instead of the phone's own menu. */
export function MenuButton({ label, shown, disabled, onClick }: { label: string; shown: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button className="lookback" aria-label={label} disabled={disabled} onClick={onClick}>
      {shown}
      <Icon name="choose" size={16} />
    </button>
  );
}

/** What is chosen, with the arrows of a menu. A tap opens the phone's own menu with the options in `children`. */
export function Menu({ label, shown, value = shown, onPick, children }: { label: string; shown: string; value?: string; onPick: (value: string) => void; children: ReactNode }) {
  // The frame is only for someone who came here with the Tab key. A browser would also show it after a tap, or on coming back to the window.
  const [tabbed, setTabbed] = useState(false);
  return (
    <label className={`lookback${tabbed ? " tabbed" : ""}`} onKeyUp={({ key, metaKey, altKey }) => key === "Tab" && !metaKey && !altKey && setTabbed(true)} onPointerDown={() => setTabbed(false)} onBlur={() => setTabbed(false)}>
      {shown}
      <Icon name="choose" size={16} />
      <select aria-label={label} value={value} onChange={({ target }) => onPick(target.value)}>
        {children}
      </select>
    </label>
  );
}
