import type { ReactNode } from "react";
import { WEEKDAYS } from "../time";

/** A day of a month: its number, or the name of a longer time, with its box below. */
export const DayCell = ({ day, period = false, tone, children }: { day: ReactNode; period?: boolean; tone?: string; children: ReactNode }) => (
  <>
    <span className={period ? "number period" : "number"}>{day}</span>
    <span className={tone ? `cell ${tone}` : "cell"}>{children}</span>
  </>
);

/** The names of the weekdays, above the days of a month. */
export const Weekdays = () => (
  <div className="weekdays">
    {WEEKDAYS.map((name) => (
      <small key={name}>{name}</small>
    ))}
  </div>
);
