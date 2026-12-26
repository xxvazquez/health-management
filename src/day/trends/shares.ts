import { times, type Done, type HomeTask } from "../home/home";
import { addDays, addMonths, WEEKDAYS, write } from "../time";
import type { Weeks } from "./weeks";

/** How often each person did something. What they did together counts for each of them, and once in `all`. */
export interface Share {
  me: number;
  partner: number;
  both: number;
  all: number;
}

export function shareFrom(done: Done[]): Share {
  const by = (who: Done["who"]) => times(done.filter((one) => one.who === who));
  const [me, partner, both] = [by("me"), by("partner"), by("both")];
  return { me: me + both, partner: partner + both, both, all: me + partner + both };
}

/** What was done of these tasks from the week `start` on. A week or month from paper counts from its first day. */
export function doneInWeeks(done: Done[], tasks: HomeTask[], weeks: Weeks, start: number): Done[] {
  const known = new Set(tasks.map((task) => task.id));
  return done.filter((one) => known.has(one.taskId) && (weeks.of(one.date) ?? -1) >= start);
}

/** Those with something done, the most first. */
const most = <T extends { share: Share }>(all: T[]) => all.filter(({ share }) => share.all > 0).sort((a, b) => b.share.all - a.share.all);

export const byTask = (done: Done[], tasks: HomeTask[]) => most(tasks.map((task) => ({ task, share: shareFrom(done.filter((one) => one.taskId === task.id)) })));

export function byCategory(done: Done[], tasks: HomeTask[]) {
  const names = [...new Set(tasks.map((task) => task.category))];
  return most(
    names.map((name) => {
      const ids = new Set(tasks.filter((task) => task.category === name).map((task) => task.id));
      return { name: name || "Other", share: shareFrom(done.filter((one) => ids.has(one.taskId))) };
    }),
  );
}

/** Every month that begins within the weeks from `start` on. A month cut off at the beginning would look like less was done,
 * so it is left out. One without a record has no share. `until` is the last day looked at when the month goes on after it. */
export function byMonth(done: Done[], weeks: Weeks, start: number) {
  const [from, to] = [weeks.monday(start), weeks.sunday(weeks.count - 1)];
  const months: { month: string; share: Share | null; until: string | null }[] = [];
  let month = from.slice(0, 7);
  if (from > `${month}-01`) month = addMonths(month, 1);
  for (; `${month}-01` <= to; month = addMonths(month, 1)) {
    const own = done.filter((one) => one.date.startsWith(month));
    months.push({ month, share: own.length ? shareFrom(own) : null, until: to < addDays(`${addMonths(month, 1)}-01`, -1) ? to : null });
  }
  return months;
}

const OF: Partial<Record<HomeTask["repeat"], string>> = { daily: "day", weekly: "week", monthly: "month", quarterly: "3 months" };
const often = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
/** How often it is planned now: "every day", "twice a week", "every 2 weeks", "twice every 3 months". */
export function planOf({ repeat, every = 1, perPeriod, days = [] }: HomeTask): string {
  if (repeat === "twice-yearly") return perPeriod > 1 ? `${often(perPeriod)}, two times a year` : "twice a year";
  if (repeat === "weekdays" || days.length) return `${perPeriod > 1 ? `${often(perPeriod)} ` : ""}on ${days.length ? days.map((day) => WEEKDAYS[day]).join(", ") : "working days"}`;
  const unit = OF[repeat]!;
  const time = every > 1 ? `every ${every} ${unit}s` : `every ${unit}`;
  if (perPeriod === 1) return time;
  return every > 1 || repeat === "quarterly" ? `${often(perPeriod)} ${time}` : `${often(perPeriod)} a ${unit}`;
}

export const shortMonth = (month: string) => write(`${month}-01`, { month: "short" });
