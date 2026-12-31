"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { WEEK } from "./daysShown";
import { addDays, dateOfMonth, dayAndMonth, daysBetween, wholeDay, write } from "./time";

/** Ten years. Fixed, because a strip that grows during a swipe lands in the wrong place. */
const DAYS = 3640;

interface Days {
  /** How many of them, as chosen in Settings. */
  days: number;
  day: string;
  today: string;
  onPick: (day: string) => void;
  /** The days of the period, with a line under their date. */
  period: Set<string>;
  /** What a tap on today does instead. */
  onToday?: () => void;
  /** The card it stands in, and what each day holds there. */
  of?: string;
  boxes?: Boxes;
}

/** What a day holds, told with which days it is shown. */
export type Boxes = (day: string, week: string[]) => ReactNode;

/** As many `days` as chosen in Settings with today last, and those before them a swipe to the right
 * away. Seven days are a week here, and so are fewer. Beside a whole one the last day of the
 * week before shows at the left, and can be chosen there without leaving the week. Weeks are counted back from this one, 0. The week on screen
 * always holds the chosen day: a swipe takes the day in the same place of the other week. */
export function Week({ days, day, today, onPick, period, onToday, of, boxes }: Days) {
  const strip = useRef<HTMLElement>(null);
  const timer = useRef(0);
  /** The day chosen in the column of the week before, which leaves the strip where it is. */
  const [aside, setAside] = useState<string | null>(null);
  const chosen = Math.floor(daysBetween(day, today) / days) - (aside === day ? 1 : 0);
  const choose = (date: string, beside: boolean) => {
    setAside(beside ? date : null);
    onPick(date);
  };
  const [near, setNear] = useState(chosen);

  // The strip runs right to left, so its start is this week and older weeks count below zero.
  // Measured with its fraction: rounded, it would be off by more with every week back.
  const width = () => strip.current?.firstElementChild?.getBoundingClientRect().width ?? 0;
  const position = () => (width() ? -strip.current!.scrollLeft / width() : chosen);
  useLayoutEffect(() => {
    const box = strip.current;
    const wide = width();
    if (box && wide && Math.round(-box.scrollLeft / wide) !== chosen) box.scrollLeft = -chosen * wide;
  }, [chosen]);
  useLayoutEffect(() => () => window.clearTimeout(timer.current), []);

  const settle = () => {
    window.clearTimeout(timer.current);
    const at = position();
    const week = Math.round(at);
    if (week !== chosen && Math.abs(at - week) < 0.02) choose(addDays(day, days * (chosen - week)), aside === day);
  };
  const moved = () => {
    setNear(Math.max(0, Math.round(position())));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(settle, 120);
  };

  const last = addDays(today, -days * chosen);
  const daysOf = (week: number) => Array.from({ length: days }, (_, i) => addDays(today, i + 1 - days * (week + 1)));
  const span = chosen === 0 ? (days === WEEK ? "This week" : `Last ${days} days`) : `${dayAndMonth(addDays(last, 1 - days))} to ${dayAndMonth(last)}`;
  /** One day: its date, and in a card what it holds. */
  const column = (date: string, shown: string[], beside: boolean, out: boolean) => {
    const opens = date === today ? onToday : undefined;
    return (
      <div key={date} data-on={date === day || undefined} inert={out} role={boxes && "group"} aria-label={boxes && wholeDay(date)}>
        <button className={`date${date === today ? " now" : ""}${period.has(date) ? " period" : ""}`} aria-pressed={date === day} aria-haspopup={opens && "dialog"} aria-label={`${wholeDay(date)}${period.has(date) ? ", period" : ""}`} onClick={opens ?? (() => choose(date, beside))}>
          {write(date, { weekday: "short" })}
          <span>{dateOfMonth(date)}</span>
        </button>
        {boxes && <div className="kind">{boxes(date, shown)}</div>}
      </div>
    );
  };

  return (
    <section className={`week days${days}`} aria-label={of ? `${of}: ${span}` : span} ref={strip} onScroll={moved} onScrollEnd={settle}>
      {Array.from({ length: Math.max(Math.ceil(DAYS / days), chosen + 2) }, (_, week) => {
        const beside = days === WEEK && week === chosen + 1;
        const own = week === chosen || Math.abs(week - near) < 2 ? daysOf(week) : [];
        // What is on screen together has its lines at the same height.
        const shown = days === WEEK && (beside || week === chosen) ? [addDays(last, -days), ...daysOf(chosen)] : own;
        return (
          <div key={week} className={beside ? "stretch beside" : "stretch"} inert={week !== chosen && !beside}>
            {own.map((date, i) => column(date, shown, beside, beside && i < days - 1))}
          </div>
        );
      })}
    </section>
  );
}
