import { describe, expect, it } from "vitest";
import type { Done, HomeTask } from "../home/home";
import { addDays } from "../time";
import { columnsOf, routinesOf } from "./routines";
import { beyond, telling, trendOf, trendsOf } from "./statistics";
import { weeksOf } from "./weeks";

const today = "2026-12-23";
const monday = "2026-06-01";
const walk: HomeTask = { id: "walk", name: "Walk", category: "", shared: false, repeat: "daily", perPeriod: 1, sortOrder: 0, archived: false };
const on = (date: string, taskId = "walk", more: Partial<Done> = {}): Done => ({ id: `${taskId} ${date}`, taskId, who: "me", date, covers: "day", amount: 1, ...more });
/** So many days of each week, on these weekdays in turn. */
const kept = (counts: number[], days = (n: number, week: number) => Array.from({ length: n }, (_, i) => (i + week) % 7), taskId = "walk") => counts.flatMap((n, week) => days(n, week).map((day) => on(addDays(monday, week * 7 + day), taskId)));
const read = (done: Done[], tasks = [walk]) => {
  const weeks = weeksOf([monday, ...done.map(({ date }) => date)], today);
  return { weeks, ...routinesOf(done, tasks, weeks, 0) };
};

describe("how often a routine was done", () => {
  it("counts only the weeks with a record, and a day once however often it was done", () => {
    const { daily } = read([...kept([4, 5, 0, 0, 4, 3, 4, 6, 4]), on(monday, "walk", { id: "again" })]);
    expect(daily[0]).toMatchObject({ days: 30, usual: { days: 4, low: 4, high: 5 } });
    expect(daily[0].points.map(({ week }) => week)).toEqual([0, 1, 4, 5, 6, 7, 8]);
  });

  it("says nothing of a usual week with fewer than 6, nor of the week it began in when that was later than Monday", () => {
    expect(read(kept([4, 4, 4, 4, 4])).daily[0].usual).toBeNull();
    const late = read(kept([1, 5, 5, 5, 5, 5], (n) => (n === 1 ? [6] : [0, 1, 2, 3, 4])));
    expect(late.daily[0]).toMatchObject({ days: 26, usual: null, whole: expect.objectContaining({ length: 5 }) });
  });

  it("leaves out archived ones, and keeps apart what comes less often", () => {
    const soup: HomeTask = { ...walk, id: "soup", repeat: "weekly" };
    const { daily, rare } = read([...kept([3]), on("2026-06-08", "soup", { covers: "week", amount: 2 }), on(monday, "old")], [walk, soup, { ...walk, id: "old", archived: true }]);
    expect(daily).toMatchObject([{ days: 3 }]);
    expect(rare).toMatchObject([{ n: 2, last: { date: "2026-06-08" } }]);
  });

  it("shows the week that isn't over, which changes nothing of what is usual", () => {
    const before = read(kept([4, 4, 4, 4, 4, 4]));
    const { daily, weeks } = read([...kept([4, 4, 4, 4, 4, 4]), on(today), on(addDays(today, 1))]);
    expect(daily[0]).toMatchObject({ days: 25, usual: before.daily[0].usual, whole: before.daily[0].whole, weekdays: before.daily[0].weekdays });
    expect(daily[0].points.at(-1)).toEqual({ week: weeks.count, value: 1 });
    expect(columnsOf(daily[0].points, weeks, weeks.count - 2, weeks.count).bars).toEqual([null, null, 1]);
    expect(read([on(today)]).daily[0]).toMatchObject({ days: 1, usual: null, trend: null });
  });

  it("tells a change that is clear, and none that only goes up and down", () => {
    expect(read(kept([1, 2, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7])).daily[0].trend?.by).toBeGreaterThan(4);
    expect(read(kept([4, 5, 3, 4, 5, 4, 3, 5, 4, 4, 5, 3])).daily[0].trend).toBeNull();
  });

  it("has the middle of every four weeks when there are many", () => {
    const weeks = weeksOf(["2026-01-05"], "2027-06-07");
    const { bars, each } = columnsOf([{ week: weeks.count - 1, value: 3 }, { week: weeks.count - 2, value: 5 }], weeks, 0, weeks.count - 1);
    expect([bars.at(-1), bars.at(-2), each]).toEqual([4, null, 4]);
    const now = columnsOf([{ week: weeks.count - 1, value: 3 }, { week: weeks.count, value: 1 }], weeks, 0, weeks.count);
    expect([now.bars.length, ...now.bars.slice(-2)]).toEqual([bars.length + 1, 3, 1]);
  });
});

describe("findings among many", () => {
  it("knows how often chance goes that far", () => {
    expect([beyond(1.959964), beyond(2.575829), beyond(0)].map((one) => one.toFixed(4))).toEqual(["0.0500", "0.0100", "1.0000"]);
  });

  it("asks more of each the more were looked at", () => {
    // The example in the paper of Benjamini and Hochberg: 4 of 15.
    const chances = [0.0001, 0.0004, 0.0019, 0.0095, 0.0201, 0.0278, 0.0298, 0.0344, 0.0459, 0.324, 0.4262, 0.5719, 0.6528, 0.759, 1];
    expect(telling(chances, 15).filter(Boolean)).toHaveLength(4);
    expect(telling([0.04, null], 1)).toEqual([true, false]);
    expect(telling([0.04, null], 2)).toEqual([false, false]);
  });

  it("tells of several things only what is clear among all of them", () => {
    const points = (values: number[]) => values.map((value, week) => ({ week, value }));
    const [clear, doubtful, same] = [points([40, 42.5, 45, 47.5, 50, 52.5, 55, 57.5, 60, 62.5]), points([40, 42.5, 40, 45, 42.5, 47.5, 45, 47.5]), points(Array(8).fill(60))];
    expect(trendOf(doubtful)?.chance).toBeGreaterThan(0.01);
    const told = (all: (typeof clear)[]) => trendsOf(all).map(Boolean);
    expect(told([doubtful])).toEqual([true]);
    expect(told([doubtful, ...Array(9).fill(same)])).not.toContain(true);
    expect(told([clear, doubtful, ...Array(8).fill(same)])).toEqual([true, ...Array(9).fill(false)]);
    // One with too few weeks was never looked at for a change.
    expect(told([doubtful, ...Array(9).fill(points([60, 60]))])[0]).toBe(true);
  });
});
