"use client";

import { useState } from "react";
import { Word } from "./parts/Button";
import { Icon } from "./parts/icons";
import { Legend } from "./parts/Legend";
import { Month } from "./parts/Month";
import { TypeIcon } from "./stool/stoolIcons";
import { Sheet, useBackCloses } from "./parts/Sheet";
import { band, BANDS, face, furthest, type Stool } from "./stool/stool";
import { weekStart } from "./home/sheets";
import { addDays, dateOfMonth, dayAndMonth, monthDays, write } from "./time";

const KINDS = [{ band: "period", name: "Period" }, ...BANDS] as const;
type Kind = (typeof KINDS)[number]["band"];

const WEEKDAYS = Array.from({ length: 7 }, (_, i) => write(addDays(weekStart("2026-01-01"), i), { weekday: "short" }));

/** Stool and period by month. As in the week, the weekdays stand on a band, and what was recorded below its date: a box in the colour of its stool, and the period as a line above it.
 * The legend chooses which of them to show, and with none chosen all are. With several stools in a day the icon is the
 * type furthest from 4, over a dot for each, up to four. Without `stools` it only chooses a day. */
export function Calendar({ day, today, stools, period, onPick, onClose }: { day: string; today: string; stools?: Map<string, Stool[]>; period: Set<string>; onPick: (day: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const [only, setOnly] = useState<readonly Kind[]>([]);
  const shows = (kind: Kind) => only.length === 0 || only.includes(kind);
  useBackCloses(true, () => (onClose(), true));
  const { lead, days } = monthDays(month);
  const places = [...Array<null>(lead).fill(null), ...days];
  const weeks = Array.from({ length: Math.ceil(places.length / 7) }, (_, week) => Array.from({ length: 7 }, (_, i) => places[week * 7 + i] ?? null));
  return (
    <Sheet page={days.at(-1)! > today ? "this month" : "a whole month"} title="Calendar" icon={<Icon name="calendar" />} tone="app" onClose={onClose} left={day !== today && <Word onClick={() => onPick(today)}>Today</Word>}>
      <Month month={month} last={today.slice(0, 7)} onPick={setMonth} />
      <div className={weeks.length > 5 ? "days six" : "days"}>
        <div>
          {WEEKDAYS.map((name) => (
            <small key={name}>{name}</small>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week.find(Boolean)}>
            {week.map((date, i) => {
              if (!date) return <i key={i} />;
              const faces = stools?.get(date)?.map(face).filter((type) => shows(band(type))) ?? [];
              const bleeding = period.has(date) && shows("period");
              const top = faces.length ? furthest(faces) : null;
              const said = [dayAndMonth(date), bleeding && "period", faces.length && `${faces.length} ${faces.length === 1 ? "stool" : "stools"}`].filter(Boolean).join(", ");
              return (
                <button key={date} disabled={date > today} aria-pressed={date === day} aria-label={said} className={date === today ? "now" : undefined} onClick={() => onPick(date)}>
                  <span className={bleeding ? "number period" : "number"}>{dateOfMonth(date)}</span>
                  {/* A week that hasn't begun has only its dates. */}
                  {week.find(Boolean)! <= today && (
                    <span className={top === null ? "cell" : `cell t-${band(top)}`}>
                      {top !== null && <TypeIcon type={top} size={20} />}
                      {faces.length > 1 && (
                        <span>
                          {faces.slice(0, 4).map((type, k) => (
                            <u key={k} className={`t-${band(type)}`} />
                          ))}
                        </span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {stools && (
        <Legend label="Show only" kinds={KINDS} chosen={(kind) => only.includes(kind)} onPick={(kind) => setOnly(only.includes(kind) ? only.filter((one) => one !== kind) : [...only, kind])} />
      )}
    </Sheet>
  );
}
