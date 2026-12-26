"use client";

import { useState } from "react";
import { Icon } from "./parts/icons";
import { Legend } from "./parts/Legend";
import { Month } from "./parts/Month";
import { TypeIcon } from "./stool/stoolIcons";
import { Sheet, Tools } from "./parts/Sheet";
import type { Counts, Who } from "./home/home";
import { band, BANDS, face, furthest, type Stool } from "./stool/stool";
import { dateOfMonth, dayAndMonth, monthDays, WEEKDAYS } from "./time";

const KINDS = [{ band: "period", name: "Period" }, ...BANDS] as const;
type Kind = (typeof KINDS)[number]["band"];

/** Stool and period by month. The month is chosen in the header. The weekdays stand above the days, and what was recorded stands below its date: a box in the colour of its stool, and the period as a line above it.
 * The legend chooses which of them to show, and with none chosen all are. With several stools in a day the icon is the
 * type furthest from 4, over a dot for each, up to four. On Us it has the `home` tasks instead: how many each person did, in their colours. */
export function Calendar({ day, today, stools, period, home, onPick, onClose }: { day: string; today: string; stools?: Map<string, Stool[]>; period: Set<string>; home?: { counts: Counts; names: Record<Who, string>; looks: Record<Who, Who> }; onPick: (day: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const [only, setOnly] = useState<readonly Kind[]>([]);
  const shows = (kind: Kind) => only.length === 0 || only.includes(kind);
  const kinds = stools ? KINDS : period.size ? KINDS.filter(({ band }) => band === "period") : [];
  const { lead, days } = monthDays(month);
  const places = [...Array<null>(lead).fill(null), ...days];
  const weeks = Array.from({ length: Math.ceil(places.length / 7) }, (_, week) => Array.from({ length: 7 }, (_, i) => places[week * 7 + i] ?? null));
  return (
    <Sheet title="Calendar" icon={<Icon name="calendar" />} tone="app" onClose={onClose} left={<Month month={month} last={today.slice(0, 7)} recorded={[...(stools?.keys() ?? []), ...period, ...(home?.counts.keys() ?? [])]} onPick={setMonth} />} also={day !== today && <Tools><button aria-label="Today" onClick={() => onPick(today)}><Icon name="latest" /></button></Tools>}>
      <div className={weeks.length > 5 ? "days six" : "days"}>
        <div className="weekdays">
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
              const did = (["me", "partner"] as const).flatMap((who) => (home?.counts.get(date)?.[who] ? [{ who, n: home.counts.get(date)![who] }] : []));
              const said = [dayAndMonth(date), bleeding && "period", faces.length && `${faces.length} ${faces.length === 1 ? "stool" : "stools"}`, ...did.map(({ who, n }) => `${home!.names[who]} ${n}`)].filter(Boolean).join(", ");
              return (
                <button key={date} disabled={date > today} aria-pressed={date === day} aria-label={said} className={date === today ? "now" : undefined} onClick={() => onPick(date)}>
                  <span className={bleeding ? "number period" : "number"}>{dateOfMonth(date)}</span>
                  <span className={top === null ? "cell" : `cell t-${band(top)}`}>
                    {did.length > 0 && <span className="split">{did.map(({ who, n }) => <b key={who} className={`c-${home!.looks[who]}`}>{n}</b>)}</span>}
                    {top !== null && <TypeIcon type={top} size={20} />}
                    {faces.length > 1 && (
                      <span>
                        {faces.slice(0, 4).map((type, k) => (
                          <u key={k} className={`t-${band(type)}`} />
                        ))}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {kinds.length > 0 && (
        <Legend label="Show only" kinds={kinds} chosen={(kind) => only.includes(kind)} onPick={(kind) => setOnly(only.includes(kind) ? only.filter((one) => one !== kind) : [...only, kind])} />
      )}
    </Sheet>
  );
}
