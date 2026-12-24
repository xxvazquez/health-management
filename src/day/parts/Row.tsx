import type { ReactNode } from "react";

/** One line of a list: a picture, a name with a note under it, and something at the right. With `onClick` all of it is a button. */
export function Row({ picture, name, note, end, tone, onClick }: { picture: ReactNode; name: string; note?: ReactNode; end?: ReactNode; tone?: "bad"; onClick?: () => void }) {
  const Whole = onClick ? "button" : "div";
  return (
    <Whole className={tone ? `row ${tone}` : "row"} onClick={onClick}>
      {picture}
      <span>
        {name}
        {note && <small>{note}</small>}
      </span>
      {end}
    </Whole>
  );
}
