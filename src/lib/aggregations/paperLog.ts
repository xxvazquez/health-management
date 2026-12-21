import { addDaysToDate, isoWeekStart, listDatesBetween } from "./common";
import { isScheduledDay, type ItemSchedule } from "./schedule";
import { addMonths } from "./home";

/** A stretch entered from the paper sheet: a Monday-to-Sunday week or a
 * calendar month, keyed by its first day. */
export interface PaperPeriod {
  kind: "week" | "month";
  start: string;
}

export function periodContaining(kind: PaperPeriod["kind"], date: string): PaperPeriod {
  return { kind, start: kind === "week" ? isoWeekStart(date) : `${date.slice(0, 7)}-01` };
}

export function periodEnd(period: PaperPeriod): string {
  if (period.kind === "week") return addDaysToDate(period.start, 6);
  return addDaysToDate(`${addMonths(period.start.slice(0, 7), 1)}-01`, -1);
}

export function stepPeriod(period: PaperPeriod, delta: number): PaperPeriod {
  if (period.kind === "week") return { kind: "week", start: addDaysToDate(period.start, 7 * delta) };
  return { kind: "month", start: `${addMonths(period.start.slice(0, 7), delta)}-01` };
}

export function periodDates(period: PaperPeriod): string[] {
  return listDatesBetween(period.start, periodEnd(period));
}

/**
 * One day of a supplement on the paper grid:
 * - `logged`: a daily record already exists; never changed here.
 * - `taken`: will be saved as a dose.
 * - `missed`: a scheduled day marked as not taken.
 * - `off`: not expected that day (off the schedule, N× a week, As needed)
 *   and not marked taken.
 * - `unavailable`: in the future, or before the supplement existed.
 */
export type PaperCellState = "logged" | "taken" | "missed" | "off" | "unavailable";

export interface PaperCell {
  date: string;
  state: PaperCellState;
}

/** True when the schedule names the days it's taken, so those days can be
 * assumed taken: every day, or specific weekdays. N× a week doesn't say
 * which days, and As needed / No schedule expect none. */
function namesItsDays(schedule: ItemSchedule | undefined): boolean {
  return !schedule || schedule.kind === "days";
}

/**
 * The grid for one supplement. While it's being entered (`entering`), a
 * scheduled day starts as taken unless that supplement's day was already
 * entered from paper (then only its saved records count), and `toggled`
 * holds the days flipped by hand from that starting point. Otherwise the
 * grid only shows what's recorded: a day is missed only where it was
 * entered from paper, and nothing is assumed.
 */
export function paperCells({
  dates,
  today,
  createdDate,
  schedule,
  loggedDates,
  confirmedDays,
  toggled,
  entering = true,
}: {
  dates: string[];
  today: string;
  createdDate: string | null;
  schedule: ItemSchedule | undefined;
  loggedDates: Set<string>;
  confirmedDays: Set<string>;
  toggled: Set<string>;
  entering?: boolean;
}): PaperCell[] {
  return dates.map((date) => {
    if (loggedDates.has(date)) return { date, state: "logged" };
    if (date > today || (createdDate && date < createdDate)) return { date, state: "unavailable" };
    const expected = namesItsDays(schedule) && isScheduledDay(schedule, date);
    if (!entering) return { date, state: expected && confirmedDays.has(date) ? "missed" : "off" };
    const assumed = expected && !confirmedDays.has(date);
    const taken = assumed !== toggled.has(date);
    return { date, state: taken ? "taken" : expected ? "missed" : "off" };
  });
}

/** What one Save writes for the supplements being entered: a dose for every
 * `taken` day, and a paper day for each of that supplement's days that can
 * be entered, has no record of its own and wasn't entered before. Nothing
 * is written for any other supplement. */
export function paperSavePlan(grids: { itemIdentity: string; cells: PaperCell[]; confirmedDays: Set<string> }[]): {
  doses: { itemIdentity: string; date: string }[];
  days: { itemIdentity: string; date: string }[];
} {
  const doses = grids.flatMap((g) => g.cells.filter((c) => c.state === "taken").map((c) => ({ itemIdentity: g.itemIdentity, date: c.date })));
  const days = grids.flatMap((g) =>
    g.cells
      .filter((c) => c.state !== "unavailable" && c.state !== "logged" && !g.confirmedDays.has(c.date))
      .map((c) => ({ itemIdentity: g.itemIdentity, date: c.date })),
  );
  return { doses, days };
}

/** A supplement's tracked days plus its own days entered from paper, on
 * which it was not taken unless it has a record. */
export function withPaperDays(tracked: Set<string>, paperDays: ReadonlySet<string> | undefined): Set<string> {
  if (!paperDays || paperDays.size === 0) return tracked;
  return new Set([...tracked, ...paperDays]);
}
