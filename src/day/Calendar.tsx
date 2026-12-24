"use client";

import { useState } from "react";
import { Icon } from "./parts/icons";
import { TypeIcon } from "./stool/stoolIcons";
import { Sheet, useBackCloses } from "./parts/Sheet";
import { band, BANDS, face, furthest, type Stool } from "./stool/stool";
import { addMonths, dateOfMonth, monthDays, write } from "./time";

const KINDS = [{ band: "period", name: "Period" }, ...BANDS] as const;
type Kind = (typeof KINDS)[number]["band"];

/** Stool and period by month. The legend chooses which of them to show, and with none chosen all are. With several stools in a day the icon is the
 * type furthest from 4, over a dot for each. */
export function Calendar({ day, today, stools, period, onPick, onClose }: { day: string; today: string; stools: Map<string, Stool[]>; period: Set<string>; onPick: (day: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const [only, setOnly] = useState<readonly Kind[]>([]);
  useBackCloses(true, () => (onClose(), true));
  const shows = (kind: Kind) => only.length === 0 || only.includes(kind);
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
          const faces = stools.get(date)?.map(face).filter((type) => shows(band(type))) ?? [];
          const bleeding = period.has(date) && shows("period");
          const top = faces.length ? furthest(faces) : null;
          const said = [write(date, { day: "numeric", month: "long" }), bleeding && "period", faces.length && `${faces.length} ${faces.length === 1 ? "stool" : "stools"}`].filter(Boolean).join(", ");
          return (
            <button key={date} style={i === 0 ? { gridColumnStart: lead + 1 } : undefined} disabled={date > today} aria-pressed={date === day} aria-label={said} className={date === today ? "now" : undefined} onClick={() => onPick(date)}>
              {dateOfMonth(date)}
              <span className={`cell ${top === null ? "none" : `t-${band(top)}`}${bleeding ? " period" : ""}`}>
                {top !== null && <TypeIcon type={top} />}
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
      <div className="legend" role="group" aria-label="Show only">
        {KINDS.map(({ band: kind, name }) => (
          <button key={kind} className={`t-${kind}`} aria-pressed={only.includes(kind)} onClick={() => setOnly((now) => (now.includes(kind) ? now.filter((one) => one !== kind) : [...now, kind]))}>
            {name}
          </button>
        ))}
      </div>
    </Sheet>
  );
}
