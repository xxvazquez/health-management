"use client";

import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { addDays, dateOfMonth, dayAndMonth, daysBetween, wholeDay, write } from "./time";

/** Ten years. Fixed, because a strip that grows during a swipe lands in the wrong place. */
const DAYS = 3640;

interface Days {
  /** How many of them, as chosen in Settings. */
  days: number;
  day: string;
  today: string;
  onPick: (day: string) => void;
}

/** What a day holds, told with which days it is shown. */
export type Boxes = (day: string, week: string[]) => ReactNode;
/** What each day holds, in the card of what is recorded. The dates stand at the top of the page, over the same columns. */
type InCard = { of: string; boxes: Boxes };
/** Only the dates. `onToday` is what a tap on today does instead. */
type WithDates = { of?: undefined; period: Set<string>; onToday?: () => void };

/** As many `days` as chosen in Settings with today last, and those before them a swipe to the right
 * away. Seven days are a week here, and so are fewer. Beside a whole one the last day of the
 * week before shows at the left. Weeks are counted back from this one, 0. The week on screen
 * always holds the chosen day: a swipe takes the day in the same place of the other week, and
 * every strip on the page goes there. */
export function Week({ days, day, today, onPick, ...which }: Days & (InCard | WithDates)) {
  const strip = useRef<HTMLElement>(null);
  const timer = useRef(0);
  const chosen = Math.floor(daysBetween(day, today) / days);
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
    if (week !== chosen && Math.abs(at - week) < 0.02) onPick(addDays(day, days * (chosen - week)));
  };
  const moved = () => {
    setNear(Math.max(0, Math.round(position())));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(settle, 120);
  };

  const last = addDays(today, -days * chosen);
  // Weeks off screen take no taps themselves, so one on the day that shows lands on the strip.
  const tapped = (event: MouseEvent) => {
    // The few pixels at the right belong to the week after.
    const { left, width: wide } = event.currentTarget.getBoundingClientRect();
    if (event.target === event.currentTarget && event.clientX < left + wide / 2) onPick(addDays(last, -days));
  };

  const span = chosen === 0 ? (days === 7 ? "This week" : `Last ${days} days`) : `${dayAndMonth(addDays(last, 1 - days))} to ${dayAndMonth(last)}`;
  /** One day: its date, or in a card only its name for a screen reader. */
  const column = (date: string, _: number, shown: string[]) => {
    if (which.of !== undefined)
      return (
        <div key={date} data-on={date === day || undefined} role="group" aria-label={wholeDay(date)}>
          <div className="kind">{which.boxes(date, shown)}</div>
        </div>
      );
    const { period, onToday } = which;
    const opens = date === today ? onToday : undefined;
    return (
      <div key={date} data-on={date === day || undefined}>
        <button className={`date${date === today ? " now" : ""}${period.has(date) ? " period" : ""}`} aria-pressed={date === day} aria-haspopup={opens && "dialog"} aria-label={`${wholeDay(date)}${period.has(date) ? ", period" : ""}`} onClick={opens ?? (() => onPick(date))}>
          {write(date, { weekday: "short" })}
          <span>{dateOfMonth(date)}</span>
        </button>
      </div>
    );
  };

  return (
    <section className={`week days${days}`} aria-label={which.of ? `${which.of}: ${span}` : span} ref={strip} onClick={tapped} onScroll={moved} onScrollEnd={settle}>
      {Array.from({ length: Math.max(Math.ceil(DAYS / days), chosen + 2) }, (_, week) => (
        <div key={week} className={days === 7 && week === chosen + 1 ? "stretch beside" : "stretch"} inert={week !== chosen}>
          {(week === chosen || Math.abs(week - near) < 2) && Array.from({ length: days }, (_, i) => addDays(today, i + 1 - days * (week + 1))).map(column)}
        </div>
      ))}
    </section>
  );
}
