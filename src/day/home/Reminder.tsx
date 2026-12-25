import { Field } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { addDays, shortDay } from "../time";
import { firstEmails, nextEmail, type Done, type HomeTask } from "./home";

/** Whether an email reminds of a task, and when the next one comes. The first one can be chosen only for a task never
 * recorded: any other counts from the last time it was done. */
export function Reminder({ task, last, today, onPick }: { task: HomeTask; last?: Done; today: string; onPick: (from: string) => void }) {
  const from = task.remindFrom ?? "";
  const next = nextEmail(task, last, today);
  const days = firstEmails(task, today);
  return (
    <>
      <Field label="Email reminder">
        <select value={from ? "on" : ""} onChange={({ target }) => onPick(target.value && addDays(today, 1))}>
          <option value="">Off</option>
          <option value="on">When it’s due</option>
        </select>
        <Icon name="choose" size={16} />
      </Field>
      {from && (last || from <= today) && (
        <Field label="Next email">
          <input readOnly value={next ? shortDay(next) : "Once it’s done again"} />
        </Field>
      )}
      {from > today && !last && (
        <Field label="First email">
          <select value={from} onChange={({ target }) => onPick(target.value)}>
            {[...new Set([...days, from])].sort().map((day) => (
              <option key={day} value={day}>
                {shortDay(day)}
              </option>
            ))}
          </select>
          <Icon name="choose" size={16} />
        </Field>
      )}
    </>
  );
}
