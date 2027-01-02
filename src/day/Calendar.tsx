"use client";

import { Fragment, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import type { Area } from "./areas";
import { DayCell, Weekdays } from "./parts/DayCell";
import { shadeClass } from "./parts/shade";
import { Icon } from "./parts/icons";
import { Legend } from "./parts/Legend";
import { Month, monthsUpTo } from "./parts/Month";
import { NotSaved } from "./parts/NotSaved";
import { Split } from "./parts/Split";
import { Confirm, Sheet, Tools } from "./parts/Sheet";
import { useSwipe } from "./parts/useSwipe";
import { useChanges } from "./parts/useSaving";
import { sortedBy } from "./parts/words";
import { sidesOf, type Counts, type Who } from "./home/home";
import { TypeIcon } from "./stool/stoolIcons";
import { band, BANDS, clockIn, face, type Stool } from "./stool/stool";
import { addMonths, dateOfMonth, dayAndMonth, monthDays } from "./time";
import { some } from "../../supabase/functions/_shared/records";

const KINDS = [{ band: "period", name: "Period" }, ...BANDS] as const;

/** How many of a day are shown, until all of them are. */
const FEW = 4;

/** What was done each day, such as exercises or routines: each kind with its icon in the order of its card, and those of a day in that order. Kinds without an icon have a colour each (`t-<id>`) instead, and one without a name isn’t in the legend. */
export interface Things {
  tone: Area;
  kinds: { id: string; name?: string; icon?: (size: number) => ReactNode }[];
  /** Kinds that have an order of their own. All others stand A–Z in the legend. */
  ordered?: boolean;
  /** With a `shade` from 1 to 5 the box is darker the more it was. `line` is what it says among several of a day, and `text` when it is alone. */
  byDay: Map<string, { id: string; text?: ReactNode; line?: string; says: string; shade?: number }[]>;
}

/** Stool and period by month. It opens at the month of the chosen day or at `start`, and another is chosen in the header, or with a swipe over the days. The weekdays stand above the days, and what was recorded stands below its date: a box in the colour of its stool, and the period as a line above it.
 * The legend chooses which of them to show, and with none chosen all are. What was done in a day fills coloured squares of the same size from the top left, and so do several stools. Several with a `line` stand in one box, one below the other, and the box grows with them. On Home it has the `home` tasks instead: how many each person did, in their colours.
 * In that of the period a tap on a day makes it one of the period, or takes that away. */
export function Calendar({ tone, day, start, today, stools, things, period, home, onPick, onClose }: { tone: Area | "home"; day: string; start?: string; today: string; stools?: Map<string, Stool[]>; things?: Things; period: Set<string>; home?: { counts: Counts; names: Record<Who, string>; looks: Record<Who, Who> }; onPick: (day: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState(start ?? day.slice(0, 7));
  /** Which way a swipe went, so that the month comes in from there. */
  const [way, setWay] = useState<-1 | 1 | null>(null);
  const [only, setOnly] = useState<readonly string[]>([]);
  const { read } = useData();
  const { failed, change } = useChanges();
  /** In that of the period a tap marks a day, and there is nothing else to choose. */
  const marking = tone === "period";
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
  const [all, setAll] = useState(false);
  const shows = (kind: string) => only.length === 0 || only.includes(kind);
  const { lead, days } = monthDays(month);
  const named = (things?.kinds ?? []).flatMap(({ name, ...kind }) => (name ? [{ ...kind, name }] : []));
  const kinds: { band: string; name: string; icon?: ReactNode }[] = stools ? [...KINDS] : marking ? [] : (things?.ordered ? named : sortedBy(named, ({ name }) => name)).map(({ id, name, icon }) => ({ band: id, name, icon: icon?.(16) }));
  /** One thing fills the box of a day. With one chosen, its number stands below its icon. */
  const alone = marking || only.filter((kind) => kind !== "period").length === 1;
  /** How many the fullest day has. Every box is as high as that day needs, whatever the month and the legend, so that a tap there moves nothing. */
  const most = Math.max(0, ...[...(things?.byDay ?? stools ?? new Map<string, unknown[]>()).values()].map((those) => those.length));
  const room = all ? most : FEW;
  const pictureOf = (id: string, size: number) => things?.kinds.find((kind) => kind.id === id)?.icon?.(size);
  /** Kinds told apart by their colour: a day with one of them has its box in that, with its number. */
  const coloured = things !== undefined && !things.kinds.some(({ icon }) => icon);
  const rows = { "--rows": coloured ? 0 : Math.ceil(Math.min(most, room) / 2) } as CSSProperties;
  const places = [...Array<null>(lead).fill(null), ...days];
  const weeks = Array.from({ length: Math.ceil(places.length / 7) }, (_, week) => Array.from({ length: 7 }, (_, i) => places[week * 7 + i] ?? null));
  const last = today.slice(0, 7);
  const recorded = [...(stools?.keys() ?? []), ...(things?.byDay.keys() ?? []), ...period, ...(home?.counts.keys() ?? [])];
  const swipe = useSwipe((to) => {
    const next = addMonths(month, to);
    if (!monthsUpTo(last, [...recorded, month]).includes(next)) return;
    setWay(to);
    setMonth(next);
  });
  const more = most > FEW && !coloured && (
    <Tools>
      <button aria-label={all ? "Show less" : "Show all"} onClick={() => setAll(!all)}>
        <Icon name={all ? "shrink" : "expand"} />
      </button>
    </Tools>
  );
  return (
    <Sheet title={marking ? "Tap your days" : "Calendar"} icon={<Icon name="calendar" />} tone={tone} onClose={onClose} also={more} left={<Month month={month} last={last} recorded={recorded} onPick={(one) => { setWay(null); setMonth(one); }} />}>
      {failed && <NotSaved />}
      <div className={way ? (way < 0 ? "days earlier" : "days later") : "days"} style={rows} {...swipe}>
        <Weekdays />
        {weeks.map((week) => (
          <div key={week.find(Boolean)}>
            {week.map((date, i) => {
              if (!date) return <i key={i} />;
              const seen = stools?.get(date)?.filter((stool) => shows(band(face(stool)))) ?? [];
              const faces = seen.map(face);
              const bleeding = !marking && period.has(date) && shows("period");
              const shown = faces.length === 1 && seen[0];
              const kept = things?.byDay.get(date)?.filter(({ id }) => shows(id)) ?? [];
              const whole = coloured || things?.kinds.length === 1 ? kept.length === 1 : alone;
              const each = home?.counts.get(date);
              const did = home && each ? sidesOf(each, home.looks) : [];
              const said = [dayAndMonth(date), bleeding && "period", faces.length && `${some(faces.length, "stool")} at ${seen.map(clockIn).join(" and ")}`, ...kept.map(({ says }) => says), ...did.map(({ who, n }) => `${home!.names[who]} ${n}`)].filter(Boolean).join(", ");
              return (
                <button key={date} disabled={date > today} aria-pressed={marking ? period.has(date) : date === day} aria-label={said} className={date === today ? "now" : undefined} onClick={() => (marking ? mark(date) : onPick(date))}>
                  <DayCell day={dateOfMonth(date)} period={bleeding} tone={things && whole && kept.length ? (coloured ? `t-${kept[0].id}` : `t-thing c-${things.tone} ${shadeClass(kept[0].shade)}`) : shown ? `t-${band(faces[0])}` : undefined}>
                    {did.length > 0 && <Split did={did} />}
                    {whole && kept.map(({ id, text }) => (
                      <Fragment key={id}>
                        {pictureOf(id, 18)}
                        {text}
                      </Fragment>
                    ))}
                    {!whole && coloured && kept.length > 0 && <Split piled did={kept.map(({ id, line = "" }, k) => ({ who: String(k), n: line, tone: `t-${id}` }))} />}
                    {!whole && !coloured && kept.length > 0 && (
                      <span className="squares">
                        {kept.slice(0, room).map(({ id, shade }, k) => (
                          <i key={k} className={`t-thing c-${things!.tone} ${shadeClass(shade)}`}>{pictureOf(id, 14)}</i>
                        ))}
                      </span>
                    )}
                    {shown && (
                      <>
                        <TypeIcon type={faces[0]} size={18} />
                        <time>{clockIn(shown)}</time>
                      </>
                    )}
                    {faces.length > 1 && (
                      <span className="squares">
                        {faces.slice(0, room).map((type, k) => (
                          <i key={k} className={`t-${band(type)}`}>
                            <TypeIcon type={type} size={14} />
                          </i>
                        ))}
                      </span>
                    )}
                  </DayCell>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {kinds.length > 0 && (
        <Legend label="Show only" sliding={!!things} kinds={kinds} chosen={(kind) => only.includes(kind)} onPick={(kind) => {
            setOnly(only.includes(kind) ? only.filter((one) => one !== kind) : [...only, kind]);
          }}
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
