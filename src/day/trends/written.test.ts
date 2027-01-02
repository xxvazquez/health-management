import { expect, it } from "vitest";
import type { Entry } from "../journal/journal";
import { weeksOf } from "./weeks";
import { writtenByDay, writtenIn } from "./written";

// A Sunday, so every week begins on a Monday.
const today = "2026-12-20";
const entry = (date: string, body: string): Entry => ({ id: `${date} ${body}`, date, title: null, body, created_at: `${date}T20:00:00Z` });
const read = (entries: Entry[], mood: [string, number][] = [], last = 2) => {
  const weeks = weeksOf(["2026-11-02"], today);
  return { count: weeks.count, ...writtenIn(writtenByDay(entries), new Map(mood), weeks, weeks.count - last) };
};
const long = (n: number) => Array.from({ length: n }, () => "word").join(" ");

it("averages only the days that were written on, with all entries of a day together and without the signs of a list", () => {
  const { all, points, count, before } = read([entry("2026-12-08", "# Two words"), entry("2026-12-08", "- one\n- two"), entry("2026-12-16", long(8)), entry("2026-12-17", "  ")]);
  expect(all).toEqual({ words: 6, days: 2 });
  expect(points).toEqual([{ week: count - 2, value: 4 }, { week: count - 1, value: 8 }]);
  expect(before).toBeNull();
});

it("stands beside the time before only when that has enough days", () => {
  const earlier = (n: number) => Array.from({ length: n }, (_, i) => entry(`2026-11-${24 + i}`, long(10)));
  const now = entry("2026-12-16", long(20));
  expect(read([...earlier(5), now]).before).toEqual({ words: 10, days: 5 });
  expect(read([...earlier(4), now]).before).toBeNull();
});

it("puts a day beside its mood only when it has both", () => {
  const { moods } = read([entry("2026-12-08", long(30)), entry("2026-12-09", long(10)), entry("2026-12-10", long(5)), entry("2026-12-11", long(99))], [["2026-12-08", 1], ["2026-12-09", 2], ["2026-12-10", 5], ["2026-12-12", 3]]);
  expect(moods).toEqual([{ words: 20, days: 2 }, { words: 0, days: 0 }, { words: 5, days: 1 }]);
});

it("names the words used most as they were written, without small ones in either language and any written once or twice", () => {
  const { most } = read([entry("2026-12-08", "Work and the work, work con Ana. También Ana y Ana. Más café, café; Café. I don’t run, run")]);
  expect(most).toEqual([{ word: "Ana", times: 3 }, { word: "café", times: 3 }, { word: "work", times: 3 }]);
});
