import { Field } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { addDays, addMonths, dayAndMonth, monthName, wholeDay } from "../time";
import { UNITS, type HomeTask, type Repeat } from "./home";
import { isOn, weekStart } from "./sheets";

/** The next days, weeks or months one can start in: as many as there are until it would come again. */
function startsFrom(repeat: Repeat, every: number, today: string) {
  return Array.from({ length: every }, (_, i) => {
    if (repeat === "monthly") {
      const month = addMonths(today.slice(0, 7), i);
      return { date: `${month}-01`, says: monthName(month) };
    }
    if (repeat === "weekly") {
      const date = addDays(weekStart(today), 7 * i);
      return { date, says: `Week of ${dayAndMonth(date)}` };
    }
    const date = addDays(today, i);
    return { date, says: wholeDay(date) };
  });
}

/** A frequency of one's own: once in so many days, weeks or months, and which of them come first. */
export function Turns({ repeat, every, starts, today, onPick }: { repeat: Repeat; every: number; starts: string; today: string; onPick: (repeat: Repeat, every: number, starts?: string) => void }) {
  const next = startsFrom(repeat, every, today);
  return (
    <>
      <Field label="Every">
        <select aria-label="Every how many" value={every} onChange={({ target }) => onPick(repeat, Number(target.value))}>
          {Array.from({ length: UNITS[repeat]!.most - 1 }, (_, i) => i + 2).map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <Icon name="choose" size={16} />
        <select aria-label="Days, weeks or months" value={repeat} onChange={({ target }) => onPick(target.value as Repeat, Math.min(every, UNITS[target.value as Repeat]!.most))}>
          {Object.entries(UNITS).map(([unit, { name }]) => (
            <option key={unit} value={unit}>
              {name}
            </option>
          ))}
        </select>
        <Icon name="choose" size={16} />
      </Field>
      <Field label="Starting">
        <select value={next.find(({ date }) => isOn({ repeat, every, starts } as HomeTask, date))?.date} onChange={({ target }) => onPick(repeat, every, target.value)}>
          {next.map(({ date, says }) => (
            <option key={date} value={date}>
              {says}
            </option>
          ))}
        </select>
        <Icon name="choose" size={16} />
      </Field>
    </>
  );
}
