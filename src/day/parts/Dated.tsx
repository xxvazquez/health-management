import { dayAndMonth, daysBetween, write } from "../time";

/** "Sat 26 Dec, 2 days ago", for a screen reader. */
export function datedText(date: string, day: string) {
  const days = daysBetween(date, day);
  return `${write(date, { weekday: "short" })} ${dayAndMonth(date)}, ${days} ${days === 1 ? "day" : "days"} ago`;
}

/** "Today · 11:30", or "28 Dec · 11:30" for what was done on an earlier day that is open. */
export const Marked = ({ date, today, clock }: { date: string; today: string; clock: string }) => <span className="marked">{[date === today ? "Today" : dayAndMonth(date), clock].filter(Boolean).join(" · ")}</span>;

/** "26 Dec · 2d", counted to `day`. Each part has a column of its own, at the same place in every row. */
export function Dated({ date, day }: { date: string; day: string }) {
  const [number, month] = dayAndMonth(date).split(" ");
  return (
    <span className="dated">
      <span>{number}</span> <span>{month}</span> <span>·</span> <span>{daysBetween(date, day)}d</span>
    </span>
  );
}
