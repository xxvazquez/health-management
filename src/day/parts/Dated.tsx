import { Icon } from "./icons";
import { dayAndMonth, daysBetween, write } from "../time";
import { some } from "../../../supabase/functions/_shared/records";

/** "Sat 26 Dec, 2 days ago", for a screen reader. */
export function datedText(date: string, day: string) {
  const days = daysBetween(date, day);
  return `${write(date, { weekday: "short" })} ${dayAndMonth(date)}, ${some(days, "day")} ago`;
}

/** How long ago, "2d" or "Today", at the end of a row, in red with the icon of a warning once late. A tap shows the date there instead, "26 Dec", in every row of the card. One of an earlier day that is open always has its date. */
export function Ago({ date, day, today, late, dates, onTurn }: { date: string; day: string; today: string; late?: boolean; dates: boolean; onTurn: () => void }) {
  const days = daysBetween(date, day);
  const ago = days ? `${days}d` : date === today ? "Today" : dayAndMonth(date);
  return (
    <button className={`ago${late ? " overdue" : ""}`} aria-label={`${days ? datedText(date, day) : ago}. Show ${dates ? "days" : "dates"}`} onClick={onTurn}>
      {late && <Icon name="warning" size={14} />}
      <span>{dates ? dayAndMonth(date) : ago}</span>
    </button>
  );
}
