import { dayAndMonth } from "../time";
import { Hint } from "./Message";

/** Warns that what is being filled in belongs to an earlier day. Nothing on today. */
export const Earlier = ({ day, today }: { day: string; today: string }) =>
  day === today ? null : (
    <Hint>You’re editing a past day: {dayAndMonth(day)}.</Hint>
  );
