import { expect, it } from "vitest";
import { addDays } from "../time";
import { daysBefore, daysFrom, feltOf, markedOf, rhythmOf } from "./marked";
import { scalesFrom } from "../symptoms/feelings";
import { weeksOf } from "./weeks";

const today = "2026-07-19";
const weeks = weeksOf(["2026-01-05"], today);
/** Seven periods of five days, 28 days apart. */
const period = Array.from({ length: 7 }, (_, i) => addDays("2026-01-05", i * 28)).flatMap((first) => [0, 1, 2, 3, 4].map((n) => addDays(first, n)));
const symptom = (id: string, on = true) => ({ id, name: id, group: "g", on });

it("counts the days of a symptom out of all since the first record, and leaves a week without any record out", () => {
  const byDay = new Map([["2026-06-15", new Set(["a"])], ["2026-06-16", new Set(["a", "b"])], ["2026-06-30", new Set(["a", "old"])], [today, new Set(["b"])]]);
  const marked = markedOf([symptom("b"), symptom("a"), symptom("old", false)], byDay, period, weeks, weeks.count - 8);
  expect(marked.map(({ id, days }) => [id, days.length])).toEqual([["a", 3], ["b", 2]]);
  // The last week has a record of the other one only. The week of 22 June has none at all, so it isn't there.
  expect(marked[0].points.map(({ value }) => value)).toEqual([2, 1, 0]);
  expect(daysFrom([...byDay.keys()], weeks, weeks.count - 8)).toEqual({ from: "2026-06-15", all: 35 });
  // Only one cycle ended since.
  expect(marked[0].phases).toBeNull();
});

it("counts the days of each phase over every finished cycle, whatever the period chosen", () => {
  const byDay = new Map(period.filter((_, i) => i % 5 === 0).map((date) => [date, new Set(["a"])]));
  const [{ phases }] = markedOf([symptom("a")], byDay, period, weeks, weeks.count - 8);
  // Six cycles of 28 days: five of the period, seven after it, three around ovulation, twelve before the next.
  expect(phases).toEqual([{ n: 6, all: 30 }, { n: 0, all: 48 }, { n: 0, all: 18 }, { n: 0, all: 72 }]);
});

it("says how many days in a row something lasts, and how many pass until the next, also over the beginning of the period", () => {
  const days = ["2026-05-30", "2026-05-31", "2026-06-01", "2026-06-04", "2026-06-13", "2026-06-14", "2026-06-16"];
  expect(rhythmOf(days, "2026-06-01", "2026-06-20")).toEqual({
    rows: { low: 1, high: 2, numbers: [2, 1, 1, 0, 0, 0, 0], longest: { n: 3, from: "2026-05-30", to: "2026-06-01" } },
    pauses: { low: 2, high: 2, numbers: [1, 1, 0, 0, 1, 0, 0], longest: { n: 8, from: "2026-06-05", to: "2026-06-12" } },
  });
  expect(rhythmOf(days, "2026-06-05", "2026-06-20")).toBeNull();
  // The pause since the last one isn't over, so it is only ever the longest.
  expect(rhythmOf(days, "2026-06-01", "2026-06-30")!.pauses).toMatchObject({ numbers: [1, 1, 0, 0, 1, 0, 0], longest: { n: 13, from: "2026-06-17", to: "2026-06-29" } });
});

it("compares with as long a time before, tells only a clear change, and keeps what wasn't recorded again", () => {
  /** On so many days of each of the last 16 weeks. */
  const recorded = (id: string, often: (week: number) => number) => Array.from({ length: 16 }, (_, week) => Array.from({ length: often(week) }, (_, i) => [addDays(weeks.begin(weeks.count - 16 + week), (i * 2 + week) % 7), id] as const)).flat();
  const byDay = new Map<string, Set<string>>();
  for (const [date, id] of [...recorded("more", (week) => (week < 8 ? 1 : 4)), ...recorded("same", () => 2), ...recorded("gone", (week) => (week === 3 ? 1 : 0))]) byDay.set(date, (byDay.get(date) ?? new Set()).add(id));
  const marked = markedOf([symptom("same"), symptom("more"), symptom("gone")], byDay, period, weeks, weeks.count - 8);
  const { all } = daysBefore([...byDay.keys()], weeks, weeks.count - 8)!;
  expect(marked.map(({ id, days, before, change }) => [id, days.length, before, change])).toEqual([["more", 32, { n: 8, all }, 1], ["same", 16, { n: 16, all }, 0], ["gone", 0, { n: 1, all }, 0]]);
  // The last seven days can still become more.
  expect(marked[0].weekdays.weeks).toBe(7);
  expect(marked[0].weekdays.days.reduce((a, b) => a + b)).toBe(28);
  // With less than half of it before there is nothing to compare with.
  expect(markedOf([symptom("more")], byDay, period, weeks, weeks.count - 12)[0]).toMatchObject({ before: null, change: null });
});

it("doesn't say more often when the days beside it are fewer", () => {
  // Every week before with seven days of it, and now only the seven weeks that were recorded, with more of it in each.
  const byDay = new Map<string, Set<string>>();
  const add = (week: number, days: number) => {
    for (let i = 0; i < 7; i++) byDay.set(addDays(weeks.begin(week), i), new Set(i < days ? ["a", "other"] : ["other"]));
  };
  const start = weeks.count - 14;
  for (let week = start - 14; week < start; week++) add(week, 3);
  for (let week = start; week < start + 6; week++) add(week, 5);
  const [one] = markedOf([symptom("a")], byDay, period, weeks, start);
  expect([one.days.length, one.before!.n]).toEqual([30, 42]);
  expect(one.change).toBeNull();
  // Over the time in which all weeks are recorded the same weeks are told.
  const until = weeksOf(["2026-01-05"], weeks.end(start + 6));
  const all = new Map([...byDay, [until.today, new Set(["a", "other"])]]);
  expect(markedOf([symptom("a")], all, period, until, until.count - 7)[0].change).toBe(1);
});

it("splits answers into low, middle and high, and never counts a day without one", () => {
  const days = [["2026-06-29", 1], ["2026-06-30", 2], ["2026-07-01", 3], ["2026-07-02", 5], ["2026-07-03", null]] as const;
  const felt = feltOf(scalesFrom(days.map(([date, mood]) => ({ date, mood })), [], []), period, weeks, weeks.count - 8);
  expect(felt).toMatchObject([{ id: "mood", levels: [2, 1, 1], months: [{ month: "2026-06", levels: [2, 0, 0] }, { month: "2026-07", levels: [0, 1, 1] }] }]);
});
