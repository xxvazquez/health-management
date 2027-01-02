import { expect, it } from "vitest";
import { addDays } from "../time";
import { daysFrom, feltOf, markedOf } from "./marked";
import { weeksOf } from "./weeks";

const today = "2026-07-15";
const weeks = weeksOf(["2026-01-05"], today);
/** Seven periods of five days, 28 days apart. */
const period = Array.from({ length: 7 }, (_, i) => addDays("2026-01-05", i * 28)).flatMap((first) => [0, 1, 2, 3, 4].map((n) => addDays(first, n)));
const symptom = (id: string, on = true) => ({ id, name: id, group: "g", on });

it("counts the days of a symptom out of all since the first record, and leaves a week without any record out", () => {
  const byDay = new Map([["2026-06-15", new Set(["a"])], ["2026-06-16", new Set(["a", "b"])], ["2026-06-30", new Set(["a", "old"])], [today, new Set(["b"])]]);
  const marked = markedOf([symptom("b"), symptom("a"), symptom("old", false)], byDay, period, weeks, weeks.count - 8);
  expect(marked.map(({ id, days }) => [id, days.length])).toEqual([["a", 3], ["b", 2]]);
  // This week has a record of the other one only. The week of 22 June has none at all, so it isn't there.
  expect(marked[0].points.map(({ value }) => value)).toEqual([2, 1, 0]);
  expect(daysFrom([...byDay.keys()], weeks, weeks.count - 8)).toEqual({ from: "2026-06-15", to: today, all: 31 });
  // Only one cycle ended since.
  expect(marked[0].phases).toBeNull();
});

it("counts the days of each phase over every finished cycle, whatever the period chosen", () => {
  const byDay = new Map(period.filter((_, i) => i % 5 === 0).map((date) => [date, new Set(["a"])]));
  const [{ phases }] = markedOf([symptom("a")], byDay, period, weeks, weeks.count - 8);
  // Six cycles of 28 days: five of the period, seven after it, three around ovulation, twelve before the next.
  expect(phases).toEqual([{ n: 6, all: 30 }, { n: 0, all: 48 }, { n: 0, all: 18 }, { n: 0, all: 72 }]);
});

it("splits answers into low, middle and high, and never counts a day without one", () => {
  const days = [["2026-06-29", 1], ["2026-06-30", 2], ["2026-07-01", 3], ["2026-07-02", 5], ["2026-07-03", null]] as const;
  const felt = feltOf(days.map(([date, mood]) => ({ date, mood })), period, weeks, weeks.count - 8);
  expect(felt).toMatchObject([{ id: "mood", levels: [2, 1, 1], now: false, months: [{ month: "2026-06", levels: [2, 0, 0] }, { month: "2026-07", levels: [0, 1, 1] }] }]);
});
