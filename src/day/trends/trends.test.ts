import { describe, expect, it } from "vitest";
import { nearest, offeredIn, periodText } from "../parts/period";
import type { Stool } from "../stool/stool";
import { addDays, daysAndMonth, pastDay, pastDays } from "../time";
import type { Lift } from "../workout/workout";
import { trendOf } from "./statistics";
import { mostOfWeeks, namesOf, spanOf, stoolsOfWeeks, stretchesOf, typeOfWeeks, weeksOf, whenOf } from "./weeks";

const points = (values: (number | null)[]) => values.flatMap((value, week) => (value === null ? [] : [{ week, value }]));

describe("the change of an exercise", () => {
  it("is the whole of a straight line, also over weeks without a record", () => {
    expect(trendOf(points([50, 52.5, null, 57.5, 60, null, 65, 67.5, 70, 72.5, 75]))).toMatchObject({ by: 25, from: { week: 0, value: 50 }, to: { week: 10, value: 75 } });
  });

  it("isn't moved by one very easy week", () => {
    expect(trendOf(points([50, 52.5, 55, 57.5, 60, 20, 65, 67.5, 70, 72.5, 75]))?.by).toBeCloseTo(25, 0);
  });

  it("is told downwards too", () => {
    expect(trendOf(points([75, 72.5, 70, 67.5, 65, 62.5, 60]))?.by).toBe(-15);
  });

  it.each([
    ["nothing changed", [60, 60, 60, 60, 60, 60, 60, 60]],
    ["it goes up and down", [60, 62.5, 60, 62.5, 60, 62.5, 60, 62.5]],
    ["fewer than 6 weeks are recorded", [50, 55, 60, 65, 70]],
  ])("isn't told when %s", (_, values) => {
    expect(trendOf(points(values))).toBeNull();
  });
});

it("writes one month once", () => {
  expect(daysAndMonth("2026-12-14", "2026-12-20")).toBe("14–20 Dec");
  expect(daysAndMonth("2026-06-22", "2026-11-22")).toMatch(/^22 Jun\s–\s22 Nov$/);
});

it("gives a date its year only when it wasn't this one", () => {
  expect(["2026-12-14", "2025-12-29"].map((day) => pastDay(day, "2026-12-26"))).toEqual(["14 Dec", "29 Dec 25"]);
  expect(["2026-12-14", "2026-06-22", "2025-12-29"].map((day) => pastDays(day, "2026-12-20", "2026-12-26").replace(/\s/g, " "))).toEqual(["14–20 Dec", "22 Jun – 20 Dec", "29 Dec 25 – 20 Dec"]);
});

describe("the weeks", () => {
  // A Saturday, so the week that ended last is 14–20 Dec.
  const today = "2026-12-26";
  const lift = (date: string, weight_kg: number) => ({ id: date + weight_kg, item_id: "sq", date, weight_kg }) as Lift;
  const stool = (date: string, ...bristol_scores: number[]) => ({ id: date, date, logged_at: "", bristol_scores }) as Stool;

  it("end with the last whole one, and hold nothing from before 2026", () => {
    const weeks = weeksOf(["2025-06-01", "2026-11-25", "2026-12-23"], today);
    expect([weeks.count, weeks.monday(0), weeks.sunday(weeks.count - 1)]).toEqual([4, "2026-11-23", "2026-12-20"]);
    expect(["2025-06-01", "2026-11-25", "2026-12-20", "2026-12-21"].map(weeks.of)).toEqual([null, 0, 3, null]);
    expect(weeksOf([], today).count).toBe(1);
  });

  it("keep the most of each, and leave out one without a record", () => {
    const weeks = weeksOf(["2026-11-30"], today);
    expect(mostOfWeeks([lift("2026-11-30", 60), lift("2026-12-02", 65), lift("2026-12-03", 62.5), lift("2026-12-20", 70), lift("2026-12-21", 90)], weeks)).toEqual([
      { week: 0, value: 65, day: "2026-12-02" },
      { week: 2, value: 70, day: "2026-12-20" },
    ]);
  });

  it("average the types of stool, with two types in one between them, and leave out a week without any", () => {
    const stools = [stool("2026-11-23", 3, 4), stool("2026-11-29", 1), stool("2026-12-14", 4), stool("2026-12-22", 7)];
    const weeks = weeksOf(stools.map(({ date }) => date), today);
    expect(typeOfWeeks(stoolsOfWeeks(stools, weeks))).toEqual([
      { week: 0, value: 2.25 },
      { week: 3, value: 4 },
    ]);
  });

  it("show stool by day, by week or by month, as long as the period is", () => {
    const stools = [stool("2025-12-30", 5), stool("2026-01-05", 3), stool("2026-06-01", 2), stool("2026-12-14", 4), stool("2026-12-15", 1), stool("2026-12-15", 2)];
    const weeks = weeksOf(stools.map(({ date }) => date), today);
    const marks = stoolsOfWeeks(stools, weeks);
    const last = (count: number) => stretchesOf(marks, weeks, weeks.count - count);
    expect(last(1).map(({ name, value }) => [name, value])).toEqual([["Mon", 4], ["Tue", 1.5], ["Wed", null], ["Thu", null], ["Fri", null], ["Sat", null], ["Sun", null]]);
    expect(last(2)).toHaveLength(14);
    expect(last(5).map(({ name }) => name)).toEqual(["16 Nov", "23 Nov", "30 Nov", "7 Dec", "14 Dec"]);
    expect(last(26).at(-1)).toMatchObject({ name: "Dec", when: "Dec", value: 7 / 3 });
    expect(namesOf(last(weeks.count)).map(({ text }) => text)).toEqual(["Feb", "Apr", "Jun", "Aug", "Oct", "Dec"]);
  });

  it("say since when something changed, never longer than there are records, and the end of a change long ago", () => {
    const weeks = weeksOf(["2026-01-02"], today);
    const change = (first: string) => whenOf(trendOf(mostOfWeeks(Array.from({ length: 7 }, (_, i) => lift(addDays(first, 7 * i), 40 + 2.5 * i)), weeks))!, weeks).replace(/\s/g, " ");
    expect(change("2026-11-04")).toBe("since 2 Nov");
    expect(change("2026-07-15")).toBe("13 Jul – 30 Aug");
  });

  it("say the days of a short period, and only the months of a long one", () => {
    const weeks = weeksOf(["2026-01-02"], today);
    expect([1, 26, weeks.count].map((count) => spanOf(weeks, weeks.count - count).replace(/\s/g, " "))).toEqual(["14–20 Dec", "Jun – Dec 2026", "Jan – Dec 2026"]);
  });

  it("offer only periods with records", () => {
    const words = (recorded: number) => offeredIn(recorded).map(periodText);
    expect(words(4)).toEqual(["1 week", "2 weeks", "1 month", "Everything"]);
    expect(words(27)).toEqual(["1 week", "2 weeks", "1 month", "2 months", "3 months", "6 months", "Everything"]);
    expect(words(105)).toHaveLength(10);
    expect(nearest(10, "years", 105)).toEqual({ n: 2, unit: "years" });
  });
});
