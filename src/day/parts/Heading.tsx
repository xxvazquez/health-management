import { useState, type ReactNode } from "react";
import { Icon } from "./icons";

export interface Fold {
  open: boolean;
  onToggle: () => void;
}

/** Which headings are open, by name. All start open, unless `starts` says otherwise. */
export function useFolds(starts: (name: string) => boolean = () => true) {
  const [turned, setTurned] = useState<string[]>([]);
  return (name: string): Fold => ({
    open: starts(name) !== turned.includes(name),
    onToggle: () => setTurned((now) => (now.includes(name) ? now.filter((one) => one !== name) : [...now, name])),
  });
}

/** The band above a group. `end` stands at its right. With `fold` a tap opens and closes the
 * group, and `end` is only there while it is open. */
export const Heading = ({ children, end, fold }: { children: ReactNode; end?: ReactNode; fold?: Fold }) => (
  <h3>
    {fold ? (
      <button className="fold" aria-expanded={fold.open} onClick={fold.onToggle}>
        {children}
        <Icon name="next" size={16} />
      </button>
    ) : (
      children
    )}
    {(!fold || fold.open) && end}
  </h3>
);

/** Buttons at the right of a heading, which keep it as slim as it is. */
export const OnBand = ({ children }: { children: ReactNode }) => <span className="on-band">{children}</span>;
