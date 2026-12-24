"use client";

import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { TypeIcon } from "./stool/stoolIcons";
import { band, face, typeText, type Stool } from "./stool/stool";
import { addDays, clockOf, dateOfMonth, daysBetween, write } from "./time";

/** Ten years. Fixed, because a strip that grows during a swipe lands in the wrong week. */
const WEEKS = 520;

/** Seven days with today last, and the weeks before it a swipe to the right
 * away; the last day of the one before shows at the left. Weeks are counted
 * back from this one, 0. The week on screen always holds the chosen day: a
 * swipe takes the same weekday of the other week. */
export function Week({ day, today, stools, period, onPick, onOpen }: { day: string; today: string; stools: Map<string, Stool[]>; period: Set<string>; onPick: (day: string) => void; onOpen: (stool: Stool) => void }) {
  const strip = useRef<HTMLElement>(null);
  const timer = useRef(0);
  const chosen = Math.floor(daysBetween(day, today) / 7);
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
    if (week !== chosen && Math.abs(at - week) < 0.02) onPick(addDays(day, 7 * (chosen - week)));
  };
  const moved = () => {
    setNear(Math.max(0, Math.round(position())));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(settle, 120);
  };

  const last = addDays(today, -7 * chosen);
  // Weeks off screen take no taps themselves, so one on the day that shows lands on the strip.
  const back = (event: MouseEvent) => {
    // The few pixels at the right belong to the week after.
    const { left, width: wide } = event.currentTarget.getBoundingClientRect();
    if (event.target === event.currentTarget && event.clientX < left + wide / 2) onPick(addDays(last, -7));
  };

  const short = (date: string) => write(date, { day: "numeric", month: "long" });
  return (
    <section className="week" aria-label={chosen === 0 ? "This week" : `${short(addDays(last, -6))} to ${short(last)}`} ref={strip} onClick={back} onScroll={moved} onScrollEnd={settle}>
      {Array.from({ length: Math.max(WEEKS, chosen + 2) }, (_, week) => (
        <div key={week} className={week === chosen + 1 ? "seven beside" : "seven"} inert={week !== chosen}>
          {(week === chosen || Math.abs(week - near) < 2) &&
            Array.from({ length: 7 }, (_, i) => addDays(today, i - 6 - 7 * week)).map((date) => (
              <div key={date} data-on={date === day || undefined}>
                <button className={`date${date === today ? " now" : ""}${period.has(date) ? " period" : ""}`} aria-pressed={date === day} aria-label={`${write(date, { weekday: "long", day: "numeric", month: "long" })}${period.has(date) ? ", period" : ""}`} onClick={() => onPick(date)}>
                  {date === today ? "Today" : write(date, { weekday: "short" })}
                  <span>{dateOfMonth(date)}</span>
                </button>
                {stools.get(date)?.map((stool) => (
                  <button key={stool.id} className={`box t-${band(face(stool))}`} aria-label={`${typeText(stool)} at ${clockOf(stool.logged_at)}`} onClick={() => onOpen(stool)}>
                    <span>
                      <TypeIcon type={face(stool)} size={18} />
                      {clockOf(stool.logged_at)}
                    </span>
                  </button>
                ))}
              </div>
            ))}
        </div>
      ))}
    </section>
  );
}
