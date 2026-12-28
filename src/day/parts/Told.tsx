import type { ReactNode } from "react";
import { Icon } from "./icons";
import { Value } from "./Row";

/** One thing in Trends: its name, what is known about it at the right, and more below. With `onOpen` a tap opens it. */
export function Told({ id, icon, name, value, note, onOpen, children }: { id: string; icon: ReactNode; name: string; value: string; note?: ReactNode; onOpen?: () => void; children?: ReactNode }) {
  const says = `${id}-says`;
  const inside = (
    <>
      {icon}
      <span id={says}>
        <b>
          {name}
          <Value>{value}</Value>
        </b>
        {note && <small>{note}</small>}
      </span>
      {onOpen && <Icon name="next" size={16} />}
      {children}
    </>
  );
  return onOpen ? (
    <button className="exercise" aria-haspopup="dialog" aria-label={name} aria-describedby={says} onClick={onOpen}>
      {inside}
    </button>
  ) : (
    <div className="exercise">{inside}</div>
  );
}
