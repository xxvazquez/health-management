import { useState } from "react";
import { Field } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { addDays, clockOf, namedDay, throughDay, two } from "../time";
import { firstEmails, nextEmail, REMIND_AT, type Done, type HomeTask, type TaskWords } from "./home";

const HOURS = Array.from({ length: 24 }, (_, hour) => `${two(hour)}:00`);

/** Whether an email reminds of a task, at what hour, and when the next one comes. The first one can be chosen only for a
 * task never recorded: any other counts from the last time it was done. */
export function Reminder({ task, last, today, onPick }: { task: HomeTask; last?: Done; today: string; onPick: (changed: Pick<TaskWords, "remindFrom" | "remindAt">) => void }) {
  const [clock] = useState(() => clockOf(new Date()));
  const from = task.remindFrom ?? "";
  const at = task.remindAt ?? REMIND_AT;
  const next = nextEmail(task, last, throughDay(clock) < throughDay(at) ? today : addDays(today, 1));
  const days = firstEmails(task, today);
  return (
    <>
      <Field label="Email reminder">
        <select value={from ? "on" : ""} onChange={({ target }) => onPick({ remindFrom: target.value && addDays(today, 1) })}>
          <option value="">Off</option>
          <option value="on">When it’s overdue</option>
        </select>
        <Icon name="choose" size={16} />
      </Field>
      {next && (last || from <= today) && (
        <Field label="Next email">
          <input readOnly value={namedDay(next)} />
        </Field>
      )}
      {from > today && !last && (
        <Field label="First email">
          <select value={from} onChange={({ target }) => onPick({ remindFrom: target.value })}>
            {[...new Set([...days, from])].sort().map((day) => (
              <option key={day} value={day}>
                {namedDay(day)}
              </option>
            ))}
          </select>
          <Icon name="choose" size={16} />
        </Field>
      )}
      {from && (
        <Field label="Time">
          <select value={at} onChange={({ target }) => onPick({ remindAt: target.value })}>
            {HOURS.map((hour) => (
              <option key={hour}>{hour}</option>
            ))}
          </select>
          <Icon name="choose" size={16} />
        </Field>
      )}
    </>
  );
}
