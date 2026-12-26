import { addDays, daysAndMonth, noon } from "../_shared/days.ts";
import { emailPage, SITE } from "../_shared/look.ts";
import type { Now } from "./due.ts";

const MONDAY = 1;
/** How long after the hour chosen an email can still go out. Each run within it that finds one refused tries again. */
const MINUTES = 60;
const minutesOf = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

/** On Mondays, from the hour chosen on. */
export function isWeekly(at: string, now: Now): boolean {
  const passed = minutesOf(now.clock) - minutesOf(at);
  return noon(now.day).getDay() === MONDAY && passed >= 0 && passed < MINUTES;
}

/** The week that ended the day before that Monday. */
export const weekBefore = (monday: string) => ({ from: addDays(monday, -7), to: addDays(monday, -1) });

/** The areas of Trends, by their name in the app, and where their records are. */
const RECORDS = { stool: "stool_logs", workout: "workout_logs" } as const;
export type Area = keyof typeof RECORDS;
/** Where to look for something to tell of. What a person hides in Settings isn't on Trends, so it doesn't count here. */
export const recordsShown = (hidden: Partial<Record<Area, boolean>> | null) => (Object.keys(RECORDS) as Area[]).filter((area) => hidden?.[area] !== true).map((area) => RECORDS[area]);

const TITLE = "Your week is ready";
const OPEN = "Open Trends";
const WHY = "You get this on Mondays. Change it in Settings.";
const TRENDS = `${SITE}/trends/`;

/** Only that there is something to see: nothing recorded ever stands in an email. */
export function weeklyEmail(monday: string): { subject: string; text: string; html: string } {
  const { from, to } = weekBefore(monday);
  const week = daysAndMonth(from, to);
  return { subject: TITLE, text: [`${TITLE}\n${week}`, `${OPEN}: ${TRENDS}`, WHY].join("\n\n"), html: emailPage({ title: TITLE, sentence: week, open: OPEN, link: TRENDS, why: WHY }) };
}
