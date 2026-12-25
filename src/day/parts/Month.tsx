import { addMonths, monthName } from "../time";
import { Icon } from "./icons";

/** The name of a month, with the one before and after it, up to the `last`. */
export function Month({ month, last, onPick }: { month: string; last: string; onPick: (month: string) => void }) {
  return (
    <div className="month">
      <h3>{monthName(month)}</h3>
      <button className="icon" aria-label="Previous month" onClick={() => onPick(addMonths(month, -1))}>
        <Icon name="back" />
      </button>
      <button className="icon" aria-label="Next month" disabled={month >= last} onClick={() => onPick(addMonths(month, 1))}>
        <Icon name="next" />
      </button>
    </div>
  );
}
