import { two } from "../time";
import { Field } from "./Fields";
import { Icon } from "./icons";

const HOURS = Array.from({ length: 24 }, (_, hour) => `${two(hour)}:00`);

/** The hour an email comes. */
export const HourField = ({ at, onPick }: { at: string; onPick: (at: string) => void }) => (
  <Field label="Time">
    <select value={at} onChange={({ target }) => onPick(target.value)}>
      {HOURS.map((hour) => (
        <option key={hour}>{hour}</option>
      ))}
    </select>
    <Icon name="choose" size={16} />
  </Field>
);
