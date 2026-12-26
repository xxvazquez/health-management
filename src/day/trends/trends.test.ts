import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { nearest, offeredIn, periodText } from "../parts/period";
import type { Stool } from "../stool/stool";
import { Ring } from "../parts/Charts";
import { daysAndMonth } from "../time";
import type { Lift } from "../workout/workout";
import { differenceOf, trendOf } from "./statistics";
import { countStools, mostOfWeeks, weeksOf } from "./weeks";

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

describe("the share of a kind of stool", () => {
  it("differs only when the stools are enough to tell", () => {
    expect(differenceOf({ some: 112, all: 140 }, { some: 96, all: 160 })).toBeCloseTo(0.2);
    expect(differenceOf({ some: 13, all: 17 }, { some: 55, all: 90 })).toBe(0);
    expect(differenceOf({ some: 0, all: 0 }, { some: 55, all: 90 })).toBe(0);
  });
});

it("shows one stool of many in the ring, however small its share", () => {
  const ring = renderToStaticMarkup(createElement(Ring, { parts: [{ tone: "t-hard", n: 400 }, { tone: "t-usual", n: 0 }, { tone: "t-loose", n: 1 }], says: "" } as Parameters<typeof Ring>[0]));
  const [hard, usual, loose] = [...ring.matchAll(/stroke-dasharray="([\d.]+) /g)].map(([, drawn]) => Number(drawn));
  expect(usual).toBe(0);
  expect(loose).toBeGreaterThanOrEqual(2);
  expect(hard).toBeGreaterThan(loose * 50);
});

it("writes one month once", () => {
  expect(daysAndMonth("2026-12-14", "2026-12-20")).toBe("14–20 Dec");
  expect(daysAndMonth("2026-06-22", "2026-11-22")).toMatch(/^22 Jun\s–\s22 Nov$/);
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

  it("put the last four of stool beside those before them in the period", () => {
    const stools = [stool("2026-09-07", 1), stool("2026-10-28", 4), stool("2026-11-20", 6), stool("2026-11-23", 3, 4), stool("2026-12-20", 1, 4), stool("2026-12-22", 7)];
    const weeks = weeksOf(stools.map(({ date }) => date), today);
    const { was, now } = countStools(stools, weeks, 8);
    expect([was.bands, now.bands]).toEqual([
      [0, 1, 1],
      [1, 1, 0],
    ]);
    expect([weeks.monday(was.from), weeks.sunday(was.to), weeks.monday(now.from)]).toEqual(["2026-10-26", "2026-11-22", "2026-11-23"]);
  });

  it("offer only periods with records", () => {
    const words = (recorded: number) => offeredIn(recorded).map(periodText);
    expect(words(4)).toEqual(["Everything"]);
    expect(words(27)).toEqual(["2 months", "3 months", "6 months", "Everything"]);
    expect(words(105)).toHaveLength(7);
    expect(nearest(10, "years", 105)).toEqual({ n: 2, unit: "years" });
  });
});
