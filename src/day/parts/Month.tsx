import { addMonths, write } from "../time";
import { Icon } from "./icons";

export const monthName = (month: string, length: "long" | "short" = "long") => write(`${month}-01`, { month: length, year: "numeric" });

/** The name of a month, with the one before and after it, up to the `last`. `short` leaves room for something beside it. */
export function Month({ month, last, short, onPick }: { month: string; last: string; short?: boolean; onPick: (month: string) => void }) {
  return (
    <div className="month">
      <h3>{monthName(month, short ? "short" : "long")}</h3>
      <button className="icon" aria-label="Previous month" onClick={() => onPick(addMonths(month, -1))}>
        <Icon name="back" />
      </button>
      <button className="icon" aria-label="Next month" disabled={month >= last} onClick={() => onPick(addMonths(month, 1))}>
        <Icon name="next" />
      </button>
    </div>
  );
}
