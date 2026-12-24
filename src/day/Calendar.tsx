"use client";

import { useState } from "react";
import { Icon, TypeIcon } from "./parts/icons";
import { Sheet, useBackCloses } from "./parts/Sheet";
import { band, face, type Stool } from "./stool/stool";
import { addMonths, dateOfMonth, monthDays, write } from "./time";

/** Stool and period by month. With several stools in a day the icon is the
 * type furthest from 4, over a dot for each. */
export function Calendar({ day, today, stools, period, onPick, onClose }: { day: string; today: string; stools: Map<string, Stool[]>; period: Set<string>; onPick: (day: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState(day.slice(0, 7));
  useBackCloses(true, () => (onClose(), true));
  const { lead, days } = monthDays(month);
  return (
    <Sheet title="Calendar" icon={<Icon name="calendar" />} tone="app" onClose={onClose} left={day !== today && <button onClick={() => onPick(today)}>Today</button>} right={<button onClick={onClose}>Done</button>}>
      <div className="month">
        <h3>{write(`${month}-01`, { month: "long", year: "numeric" })}</h3>
        <button className="icon" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
          <Icon name="back" />
        </button>
        <button className="icon" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(addMonths(month, 1))}>
          <Icon name="next" />
        </button>
      </div>
      <div className="days">
        {["M", "T", "W", "T", "F", "S", "S"].map((name, i) => (
          <small key={i}>{name}</small>
        ))}
        {days.map((date, i) => {
          const faces = stools.get(date)?.map(face) ?? [];
          const top = faces.length ? faces.reduce((a, b) => (Math.abs(b - 4) > Math.abs(a - 4) ? b : a)) : null;
          const said = [write(date, { day: "numeric", month: "long" }), period.has(date) && "period", faces.length && `${faces.length} ${faces.length === 1 ? "stool" : "stools"}`].filter(Boolean).join(", ");
          return (
            <button key={date} style={i === 0 ? { gridColumnStart: lead + 1 } : undefined} disabled={date > today} aria-pressed={date === day} aria-label={said} className={date === today ? "now" : undefined} onClick={() => onPick(date)}>
              {dateOfMonth(date)}
              <span className={period.has(date) ? "cell period" : "cell"}>
                {top !== null && (
                  <i className={`t-${band(top)}`}>
                    <TypeIcon type={top} size={18} />
                  </i>
                )}
                {faces.length > 1 && (
                  <span>
                    {faces.map((type, k) => (
                      <u key={k} className={`t-${band(type)}`} />
                    ))}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <div className="legend">
        <span className="t-period">Period</span>
        <span className="t-hard">Hard</span>
        <span className="t-usual">Usual</span>
        <span className="t-loose">Loose</span>
      </div>
    </Sheet>
  );
}
