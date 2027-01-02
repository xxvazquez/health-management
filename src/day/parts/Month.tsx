import { addMonths, menuMonth } from "../time";
import { Menu } from "./Menu";

/** The months to choose from: `last` and the ones before it, back to the oldest of the `recorded` days and never less than a year. */
export function monthsUpTo(last: string, recorded: Iterable<string>) {
  let first = addMonths(last, -12);
  for (const day of recorded) if (day.slice(0, 7) < first) first = day.slice(0, 7);
  const months = [last];
  while (months[months.length - 1] > first) months.push(addMonths(months[months.length - 1], -1));
  return months;
}

/** Which month, of `monthsUpTo`. */
export function Month({ month, last, recorded, onPick }: { month: string; last: string; recorded: Iterable<string>; onPick: (month: string) => void }) {
  return (
    <Menu label="Month" shown={menuMonth(month, last)} value={month} onPick={onPick}>
      {monthsUpTo(last, [...recorded, month]).map((one) => (
        <option key={one} value={one}>{menuMonth(one, last)}</option>
      ))}
    </Menu>
  );
}
