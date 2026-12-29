import { dayAndMonth, daysBetween, write } from "../time";

/** "Sat 26 Dec, 2 days ago", for a screen reader. */
export function datedText(date: string, day: string) {
  const days = daysBetween(date, day);
  return `${write(date, { weekday: "short" })} ${dayAndMonth(date)}, ${days} ${days === 1 ? "day" : "days"} ago`;
}

/** "26 Dec · 2d", counted to `day`. Each part has a column of its own, at the same place in every row. */
export function Dated({ date, day }: { date: string; day: string }) {
  const [number, month] = dayAndMonth(date).split(" ");
  return (
    <span className="dated">
      <span>{number}</span> <span>{month}</span> <span>·</span> <span>{daysBetween(date, day)}d</span>
    </span>
  );
}
