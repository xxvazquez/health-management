"use client";

import { useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import { Icon } from "./parts/icons";
import { Legend } from "./parts/Legend";
import { Month } from "./parts/Month";
import { NotSaved } from "./parts/NotSaved";
import { TypeIcon } from "./stool/stoolIcons";
import { Confirm, Sheet, Tools } from "./parts/Sheet";
import { useChanges } from "./parts/useSaving";
import type { Counts, Who } from "./home/home";
import { band, BANDS, clockIn, face, furthest, type Stool } from "./stool/stool";
import { dateOfMonth, dayAndMonth, monthDays, WEEKDAYS } from "./time";

const KINDS = [{ band: "period", name: "Period" }, ...BANDS] as const;
type Kind = (typeof KINDS)[number]["band"];

/** Stool and period by month. The month is chosen in the header. The weekdays stand above the days, and what was recorded stands below its date: a box in the colour of its stool, and the period as a line above it.
 * The legend chooses which of them to show, and with none chosen all are. With several stools in a day the icon and the hour are
 * those of the type furthest from 4, beside a dot for each, up to four. On Home it has the `home` tasks instead: how many each person did, in their colours.
 * With `recording`, holding Period in the legend turns it into marking: a tap on a day then makes it one of the period, or takes that away, until the next tap on the legend. */
export function Calendar({ day, today, stools, period, recording = false, home, onPick, onClose }: { day: string; today: string; stools?: Map<string, Stool[]>; period: Set<string>; recording?: boolean; home?: { counts: Counts; names: Record<Who, string>; looks: Record<Who, Who> }; onPick: (day: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const [only, setOnly] = useState<readonly Kind[]>([]);
  const { read } = useData();
  const { failed, change } = useChanges();
  const [marking, setMarking] = useState(false);
  /** Days marked since this opened go with another tap. One from before is asked about first. */
  const added = useRef(new Set<string>());
  const [asked, setAsked] = useState<string | null>(null);
  const take = (date: string) => void change(async () => [{ table: "period_logs", remove: { date } }]);
  const mark = (date: string) => {
    if (period.has(date) && !added.current.has(date)) return setAsked(date);
    void change(async () => {
      if (!(await read("period_logs")).some((row) => row.date === date)) {
        added.current.add(date);
        return [{ table: "period_logs", row: { date, collection_methods: [] } }];
      }
      return added.current.has(date) ? [{ table: "period_logs", remove: { date } }] : [];
    });
  };
  const shows = (kind: Kind) => only.length === 0 || only.includes(kind);
  const kinds = stools ? KINDS : recording || period.size ? KINDS.filter(({ band }) => band === "period") : [];
  const { lead, days } = monthDays(month);
  const places = [...Array<null>(lead).fill(null), ...days];
  const weeks = Array.from({ length: Math.ceil(places.length / 7) }, (_, week) => Array.from({ length: 7 }, (_, i) => places[week * 7 + i] ?? null));
  return (
    <Sheet title={marking ? "Tap your days" : "Calendar"} icon={<Icon name="calendar" />} tone="app" onClose={onClose} left={<Month month={month} last={today.slice(0, 7)} recorded={[...(stools?.keys() ?? []), ...period, ...(home?.counts.keys() ?? [])]} onPick={setMonth} />} also={day !== today && <Tools><button aria-label="Today" onClick={() => onPick(today)}><Icon name="latest" /></button></Tools>}>
      {failed && <NotSaved />}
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
              const seen = stools?.get(date)?.filter((stool) => shows(band(face(stool)))) ?? [];
              const faces = seen.map(face);
              const bleeding = period.has(date) && shows("period");
              const top = faces.length ? furthest(faces) : null;
              const shown = seen.find((stool) => face(stool) === top);
              const did = (["me", "partner"] as const).flatMap((who) => (home?.counts.get(date)?.[who] ? [{ who, n: home.counts.get(date)![who] }] : []));
              const said = [dayAndMonth(date), bleeding && "period", faces.length && `${faces.length} ${faces.length === 1 ? "stool" : "stools"} at ${seen.map(clockIn).join(" and ")}`, ...did.map(({ who, n }) => `${home!.names[who]} ${n}`)].filter(Boolean).join(", ");
              return (
                <button key={date} disabled={date > today} aria-pressed={date === day} aria-label={said} className={date === today ? "now" : undefined} onClick={() => (marking ? mark(date) : onPick(date))}>
                  <span className={bleeding ? "number period" : "number"}>{dateOfMonth(date)}</span>
                  <span className={top === null ? "cell" : `cell t-${band(top)}`}>
                    {did.length > 0 && <span className="split">{did.map(({ who, n }) => <b key={who} className={`c-${home!.looks[who]}`}>{n}</b>)}</span>}
                    {top !== null && <TypeIcon type={top} size={18} />}
                    {shown && <time>{clockIn(shown)}</time>}
                    {faces.length > 1 && (
                      <span className="dots">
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
        <Legend label="Show only" kinds={kinds} chosen={(kind) => only.includes(kind)} onPick={(kind) => {
            setMarking(false);
            setOnly(only.includes(kind) ? only.filter((one) => one !== kind) : [...only, kind]);
          }}
          holds={
            recording
              ? {
                  kind: "period",
                  onHold: () => {
                    setMarking(true);
                    setOnly(["period"]);
                  },
                }
              : undefined
          }
        />
      )}
      {asked && (
        <Confirm
          question={`Delete the period of ${dayAndMonth(asked)}?`}
          action="Delete"
          onYes={() => {
            take(asked);
            setAsked(null);
          }}
          onNo={() => setAsked(null)}
        />
      )}
    </Sheet>
  );
}
