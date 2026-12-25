import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export const Tile = ({ icon }: { icon: IconName }) => (
  <span className="tile">
    <Icon name={icon} />
  </span>
);

/** One line of a list. With `onClick` all of it is a button. */
export function Line({ onClick, children }: { onClick?: () => void; children: ReactNode }) {
  const Whole = onClick ? "button" : "div";
  return (
    <Whole className="row" onClick={onClick}>
      {children}
    </Whole>
  );
}

/** A line with a picture, a name with a note under it, and something at the right. */
export function Row({ picture, name, note, end, onClick }: { picture: ReactNode; name: string; note?: ReactNode; end?: ReactNode; onClick?: () => void }) {
  return (
    <Line onClick={onClick}>
      {picture}
      <span>
        {name}
        {note && <small>{note}</small>}
      </span>
      {end}
    </Line>
  );
}

/** What a row says at its right: a time or a count, smaller and quieter than its name. */
export const When = ({ children }: { children: ReactNode }) => <span className="when">{children}</span>;
