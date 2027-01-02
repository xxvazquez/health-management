import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import { Ticked } from "./Ticked";

/** An icon in a box: one of the shared ones by its name, or a drawing. With a tick once it is `done`. */
export const Tile = ({ icon, done }: { icon: IconName | Exclude<ReactNode, string>; done?: boolean }) => (
  <span className={done ? "tile done" : "tile"}>
    {typeof icon === "string" ? <Icon name={icon as IconName} /> : icon}
    {done && <Ticked />}
  </span>
);

/** One line of a list. With `onClick` all of it is a button. One that is `fresh` wasn't seen yet. */
export function Line({ fresh, onClick, children }: { fresh?: boolean; onClick?: () => void; children: ReactNode }) {
  const Whole = onClick ? "button" : "div";
  return (
    <Whole className={fresh ? "row fresh" : "row"} onClick={onClick}>
      {children}
    </Whole>
  );
}

/** A line with a picture, a name with a note under it, and something at the right. */
export function Row({ picture, name, note, end, fresh, onClick }: { fresh?: boolean; picture: ReactNode; name: ReactNode; note?: ReactNode; end?: ReactNode; onClick?: () => void }) {
  return (
    <Line fresh={fresh} onClick={onClick}>
      {picture}
      <span>
        {name}
        {note && <small>{note}</small>}
      </span>
      {end}
    </Line>
  );
}

/** What an empty card is waiting for: a plus, as wherever something is added. */
export const AddRow = ({ name, onClick }: { name: string; onClick: () => void }) => <Row picture={<Tile icon="plus" />} name={name} onClick={onClick} />;

/** The answer at the right of a name, as large as the name and in the colour of its area. */
export const Value = ({ children }: { children: ReactNode }) => <span className="value">{children}</span>;

/** What is only said about a row, at its right: a time or a count, smaller and quieter than its name. */
export const When = ({ children }: { children: ReactNode }) => <span className="when">{children}</span>;
