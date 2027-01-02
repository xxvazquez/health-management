import { Icon } from "./icons";

/** The time of a record, in the heading of its sheet, with the day before it when that isn't today. A tap opens the wheels below. */
export const TimeButton = ({ day, clock, open, onTurn }: { day: string | false; clock: string; open: boolean; onTurn: () => void }) => (
  <button className="time" aria-expanded={open} onClick={onTurn}>
    <Icon name="clock" size={16} />
    {day && `${day}, `}
    {clock}
  </button>
);
