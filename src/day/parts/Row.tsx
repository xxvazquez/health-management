import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export const Tile = ({ icon }: { icon: IconName }) => (
  <span className="tile">
    <Icon name={icon} />
  </span>
);

/** One line of a list: a picture, a name with a note under it, and something at the right. With `onClick` all of it is a button. */
export function Row({ picture, name, note, end, onClick }: { picture: ReactNode; name: string; note?: ReactNode; end?: ReactNode; onClick?: () => void }) {
  const Whole = onClick ? "button" : "div";
  return (
    <Whole className="row" onClick={onClick}>
      {picture}
      <span>
        {name}
        {note && <small>{note}</small>}
      </span>
      {end}
    </Whole>
  );
}
