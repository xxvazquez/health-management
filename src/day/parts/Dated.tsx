import { dayAndMonth, daysBetween, write } from "../time";

/** "Sat 26 Dec, 2 days ago", for a screen reader. */
export function datedText(date: string, day: string) {
  const days = daysBetween(date, day);
  return `${write(date, { weekday: "short" })} ${dayAndMonth(date)}, ${days} ${days === 1 ? "day" : "days"} ago`;
}

/** How long ago, "2d" or "Today", in a small box at the end of a row. A tap shows the date there instead, "26 Dec", in every row of the card. One of an earlier day that is open always has its date. */
export function Ago({ date, day, today, late, dates, onTurn }: { date: string; day: string; today: string; late?: boolean; dates: boolean; onTurn: () => void }) {
  const days = daysBetween(date, day);
  const ago = days ? `${days}d` : date === today ? "Today" : dayAndMonth(date);
  return (
    <button className={`ago${late ? " overdue" : ""}`} aria-label={`${days ? datedText(date, day) : ago}. Show ${dates ? "days" : "dates"}`} onClick={onTurn}>
      <span>{dates ? dayAndMonth(date) : ago}</span>
    </button>
  );
}
