import { describe, expect, it } from "vitest";
import { nearest, offeredIn, periodText } from "../parts/period";
import type { Stool } from "../stool/stool";
import { addDays, daysAndMonth, menuMonth, pastDay, pastDays } from "../time";
import type { Lift } from "../workout/workout";
import type { Done, HomeTask } from "../home/home";
import { byCategory, byMonth, byTask, doneInWeeks, planOf, shareFrom } from "./shares";
import { chanceOf, clearlyIn, cycleChange, likeness, percentOf, shareChange, trendOf } from "./statistics";
import { amountOf, amountOfType, changeOf, cyclesOf, hoursOf, marksOf, minutesOf, namesOf, partsOf, stoolsOfWeeks, stretchesOf, waitsOf } from "./stools";
import { beforeOf, beganAt, changeFrom, daysOfWeeks, monthsOf, mostOfWeeks, recordedFrom, spanOf, spanOfWeeks, weeksOf, whenOf } from "./weeks";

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

describe("a share against the time before", () => {
  const weeks = (...parts: [number, number][]) => parts.map(([some, all], week) => ({ week, some, all }));
  const later = (parts: ReturnType<typeof weeks>, by = 100) => parts.map((part) => ({ ...part, week: part.week + by }));

  it("comes by chance as often as counting every way to deal the weeks says", () => {
    const [now, before] = [weeks([4, 4], [3, 4], [4, 5], [2, 3], [3, 3], [4, 5]), later(weeks([1, 4], [2, 4], [1, 3], [2, 5], [3, 4], [0, 3]))];
    const deck = [...now, ...before];
    const share = (parts: typeof deck) => parts.reduce((sum, { some }) => sum + some, 0) / parts.reduce((sum, { all }) => sum + all, 0);
    const seen = Math.abs(share(now) - share(before));
    let [ways, asMuch] = [0, 0];
    for (let bits = 0; bits < 2 ** 12; bits++) {
      const mine = deck.filter((_, i) => bits & (1 << i));
      if (mine.length !== 6) continue;
      ways++;
      if (Math.abs(share(mine) - share(deck.filter((_, i) => !(bits & (1 << i))))) >= seen - 1e-9) asMuch++;
    }
    expect(ways).toBe(924);
    expect(Math.abs(chanceOf(now, before).chance - asMuch / ways)).toBeLessThan(0.01);
    expect([shareChange(now, before), shareChange(before, now)]).toEqual([1, -1]);
  });

  it("isn't told for one unusual week, for little, or from few weeks", () => {
    const even = weeks([2, 4], [2, 4], [2, 4], [2, 4], [2, 4], [2, 4]);
    // One week with many stools moves the share a lot, and is still only one week.
    expect(shareChange([...even.slice(1), { week: 6, some: 20, all: 20 }], later(even))).toBe(0);
    expect(shareChange(later(weeks(...Array<[number, number]>(40).fill([11, 20]))), weeks(...Array<[number, number]>(40).fill([10, 20])))).toBe(0);
    expect(shareChange(weeks([4, 4], [4, 4], [4, 4], [4, 4], [4, 4]), later(even))).toBeNull();
  });

  it("counts for less when each week resembles the one before", () => {
    const runs = [0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1].map((value, week) => ({ week, value }));
    const turns = runs.map(({ week }) => ({ week, value: week % 2 }));
    expect(likeness(turns, () => 0.5, 1)).toBe(1);
    expect(likeness(runs, () => 0.5, 1)).toBeGreaterThan(1.5);
    // Weeks that aren't next to each other say nothing about it.
    expect(likeness(runs.map(({ week, value }) => ({ week: week * 2, value })), () => 0.5, 1)).toBe(1);
  });

  it("is written in the percentage it really is, and two that make a whole make 100", () => {
    // 53.3%, whatever the others beside it are.
    expect([percentOf(8, 15), percentOf(2, 3), percentOf(0, 0)]).toEqual([53, 67, 0]);
    expect(percentOf(1, 8) + percentOf(7, 8)).toBe(100);
  });
});

it("writes one month once", () => {
  expect(daysAndMonth("2026-12-14", "2026-12-20")).toBe("14–20 Dec");
  expect(daysAndMonth("2026-06-22", "2026-11-22")).toMatch(/^22 Jun\s–\s22 Nov$/);
});

it("gives a date its year only when that isn't plain", () => {
  expect(["2026-12-14", "2025-12-29"].map((day) => pastDay(day, "2026-12-26"))).toEqual(["14 Dec", "29 Dec 25"]);
  expect(["2026-12-14", "2026-06-22", "2025-12-29"].map((day) => pastDays(day, "2026-12-20", "2026-12-26").replace(/\s/g, " "))).toEqual(["14–20 Dec", "22 Jun – 20 Dec", "29 Dec 25 – 20 Dec"]);
  expect(pastDays("2026-12-01", "2026-12-27", "2027-01-01").replace(/\s/g, " ")).toBe("1–27 Dec");
  expect(["2026-06-26", "2026-05-01", "2026-04-30"].map((day) => pastDay(day, "2027-01-02"))).toEqual(["26 Jun", "1 May", "30 Apr 26"]);
  expect(pastDay("2026-08-20", "2027-08-10")).toBe("20 Aug 26");
  expect(["2026-06-29", "2026-01-05"].map((day) => spanOf(day, "2026-12-27", "2027-01-02"))).toEqual(["Jun – Dec", "Jan – Dec 26"]);
  // Not a day to come, such as a month to print.
  expect(menuMonth("2027-01", "2026-12")).toBe("Jan 27");
});

describe("a cycle", () => {
  it("is told to change stools only when enough cycles agree", () => {
    expect(cycleChange([-1, -1, -1, -1, -1])).toBeNull();
    // All six the same way is 2 of 64 ways, 3%. With one against, chance does as much.
    expect(cycleChange([-1, -1, -1, -1, -1, -1])).toBe(-1);
    expect(cycleChange([1, 1, 1, 1, 1, 1])).toBe(1);
    expect(cycleChange([-1, -1, -1, -1, -1, 1])).toBe(0);
    expect(cycleChange([-0.4, -0.4, -0.4, -0.4, -0.4, -0.4])).toBe(0);
    expect(cycleChange(Array(20).fill(-1))).toBe(-1);
  });

  it("counts only the cycles that clearly differ, and that way", () => {
    expect(clearlyIn([-1, -1, -0.5, -0.4, -0.02, 0, 1], -1)).toBe(3);
    expect(clearlyIn([-1, 0.4, 0.6], 1)).toBe(1);
  });
});

describe("the weeks", () => {
  // A Sunday, so every week begins on a Monday.
  const today = "2026-12-20";
  const lift = (date: string, weight_kg: number) => ({ id: date + weight_kg, item_id: "sq", date, weight_kg }) as Lift;
  const stool = (date: string, ...bristol_scores: number[]) => ({ id: date, date, logged_at: "", bristol_scores }) as Stool;

  it("end today on any day of the week, and hold nothing from before 2026 or still to come", () => {
    const weeks = weeksOf(["2025-06-01", "2026-12-08", "2027-01-05"], "2027-01-02");
    expect([weeks.count, weeks.begin(0), weeks.begin(3), weeks.end(3)]).toEqual([4, "2026-12-06", "2026-12-27", "2027-01-02"]);
    expect(["2025-06-01", "2026-12-07", "2026-12-08", "2026-12-26", "2026-12-27", "2027-01-02", "2027-01-03"].map(weeks.of)).toEqual([null, null, 0, 2, 3, 3, null]);
    expect(weeksOf([], today).count).toBe(1);
  });

  it("keep the most of each, and leave out one without a record", () => {
    const weeks = weeksOf(["2026-11-30"], today);
    expect(mostOfWeeks([lift("2026-11-30", 60), lift("2026-12-02", 65), lift("2026-12-03", 62.5), lift("2026-12-20", 70), lift("2026-12-21", 95)], weeks)).toEqual([
      { week: 0, value: 65, day: "2026-12-02" },
      // Today is in it, as on Diary. What is still to come isn't.
      { week: 2, value: 70, day: "2026-12-20" },
    ]);
  });

  it("show stools by day, by week or by month, as long as the period is", () => {
    const stools = [stool("2025-12-30", 5), stool("2026-01-05", 3), stool("2026-06-01", 2), stool("2026-12-14", 4), stool("2026-12-15", 2), stool("2026-12-16", 1, 7)];
    const weeks = weeksOf(stools.map(({ date }) => date), today);
    const last = (count: number) => stretchesOf(stoolsOfWeeks(stools, weeks), weeks, weeks.count - count);
    const read = (count: number) => last(count).map(({ name, stools }) => [name, stools.map(({ stool }) => stool.bristol_scores)]);
    expect(read(1)).toEqual([["Mon", [[4]]], ["Tue", [[2]]], ["Wed", [[1, 7]]], ["Thu", []], ["Fri", []], ["Sat", []], ["Sun", []]]);
    expect(last(2)).toHaveLength(14);
    expect(last(5).map(({ name }) => name)).toEqual(["16 Nov", "23 Nov", "30 Nov", "7 Dec", "14 Dec"]);
    expect(read(26).at(-1)).toEqual(["Dec", [[4], [2], [1, 7]]]);
    // The two days of June in it belong to July, and none is lost or counted twice.
    expect(last(25)[0]).toMatchObject({ name: "Jul", first: "2026-06-29", last: "2026-07-31" });
    expect(last(weeks.count).flatMap(({ stools }) => stools)).toHaveLength(5);
    expect(namesOf(last(weeks.count)).map(({ text }) => text)).toEqual([..."JFMAMJJASOND"]);
  });

  it("name every month below them, also the one they begin in and the one of today", () => {
    const names = (first: string, today: string, count: number) => {
      const weeks = weeksOf([first], today);
      return monthsOf(weeks, weeks.count - count).map(({ text }) => text);
    };
    expect(names("2026-01-01", "2027-01-02", 26)).toEqual(["Jul", "Aug", "Sept", "Oct", "Nov", "Dec", "Jan"]);
    expect(names("2026-01-01", "2027-01-02", 53).join("")).toBe("JFMAMJJASONDJ");
  });

  it("tell how many days pass between stools, and at what time they come", () => {
    const weeks = weeksOf(["2026-11-30"], today);
    const at = (date: string, clock: string) => ({ ...stool(date, 4), utc_offset: 0, logged_at: `${clock.startsWith("0") && clock < "03" ? addDays(date, 1) : date}T${clock}:00Z` });
    const all = stoolsOfWeeks([at("2026-12-01", "08:59"), at("2026-12-01", "09:00"), at("2026-12-02", "01:30"), at("2026-12-04", "03:00"), at("2026-12-13", "23:00")], weeks);
    expect(waitsOf(all, 0)).toEqual({ middle: [2, 2], longest: { from: "2026-12-04", to: "2026-12-13", n: 9 }, numbers: [1, 1, 0, 0, 0, 0, 1] });
    expect(hoursOf(all)).toEqual([1, 1, 1, 0, 0, 0, 2]);
    expect(waitsOf(all.slice(0, 3), 0)).toBeNull();
    // One that began before the period and ended in it counts, and the middle can lie between two.
    expect(waitsOf(all, 1)).toBeNull();
    expect(waitsOf(stoolsOfWeeks([at("2026-12-04", "09:00"), at("2026-12-08", "09:00"), at("2026-12-09", "09:00")], weeksOf(["2026-11-30"], today)), 1)).toMatchObject({ middle: [1, 4], longest: { from: "2026-12-04", n: 4 } });
  });

  it("split a stool of several types evenly between its kinds, and count it once", () => {
    const weeks = weeksOf(["2026-12-14"], today);
    const all = stoolsOfWeeks([stool("2026-12-14", 2, 5), stool("2026-12-15", 1, 7), stool("2026-12-16", 3, 4), stool("2026-12-17", 1, 2, 3)], weeks);
    expect(all.map(({ parts }) => Object.values(parts))).toEqual([[0.5, 0, 0.5], [0.5, 0, 0.5], [0, 1, 0], [2 / 3, 1 / 3, 0]]);
    expect(amountOf([all[3], all[3], all[3]], "usual")).toBe(1);
    expect([1, 2, 3, 4].map((type) => amountOfType([all[3], all[3], all[3]], type))).toEqual([1, 1, 1, 0]);
  });

  it("count what was marked and the minutes only where they were recorded", () => {
    const weeks = weeksOf(["2026-12-14"], today);
    const more = [{ symptoms: ["Urgency"], characteristics: ["Straining", "Smelly"], time_on_toilet_minutes: 5 }, { characteristics: ["Straining"], time_on_toilet_minutes: 45 }, { time_on_toilet_minutes: 15 }, {}];
    const all = stoolsOfWeeks(more.map((one, i) => ({ ...stool(addDays("2026-12-14", i), 4), ...one })), weeks);
    expect(marksOf(all).map(({ word, days }) => [word, days.length])).toEqual([["Straining", 2], ["Urgency", 1]]);
    const same = stoolsOfWeeks([{ ...stool("2026-12-14", 4), symptoms: ["Straining"], characteristics: ["Straining"] }], weeks);
    expect(marksOf(same).map(({ section, days }) => [section, days.length])).toEqual([["symptom", 1], ["how", 1]]);
    expect(minutesOf(all)).toEqual({ all: 3, middle: 15, long: 2, numbers: [1, 0, 1, 0, 0, 1] });
  });

  it("put stools into the phases of finished cycles, counted back from the next period", () => {
    // Two cycles of 28 days, one period left out, and the cycle that isn't over.
    const period = ["2026-01-05", "2026-01-06", "2026-01-08", "2026-02-02", "2026-03-02", "2026-05-01"];
    const weeks = weeksOf(["2026-01-02"], today);
    const dates = ["2026-01-08", "2026-01-07", "2026-01-17", "2026-01-18", "2026-01-20", "2026-01-21", "2026-02-10", "2026-02-25", "2026-04-20", "2026-05-20"];
    const { phases, differences, first, last } = cyclesOf(stoolsOfWeeks(dates.map((date) => stool(date, date < "2026-01-19" ? 4 : 1)), weeks), period);
    expect(Object.values(phases).map((some) => some.map(({ stool }) => stool.date))).toEqual([["2026-01-08"], ["2026-01-07", "2026-01-17", "2026-02-10"], ["2026-01-18", "2026-01-20"], ["2026-01-21", "2026-02-25"]]);
    expect([differences, first, last]).toEqual([[-3, 0], "2026-01-05", "2026-03-01"]);
    // Of a cycle that began in December only the stools from January on are in it.
    const early = ["2026-01-02", "2026-01-20"].map((date) => stool(date, 4));
    expect(cyclesOf(stoolsOfWeeks(early, weeks), ["2025-12-28", "2026-01-25"]).first).toBe("2026-01-01");
  });

  it("say since when something changed, never longer than there are records, and the end of a change long ago", () => {
    const weeks = weeksOf(["2026-01-02"], today);
    const change = (first: string) => whenOf(trendOf(mostOfWeeks(Array.from({ length: 7 }, (_, i) => lift(addDays(first, 7 * i), 40 + 2.5 * i)), weeks))!, weeks).replace(/\s/g, " ");
    expect(change("2026-11-04")).toBe("since 2 Nov");
    expect(change("2026-07-15")).toBe("13 Jul – 30 Aug");
    const from = (first: string, row: boolean) => changeFrom("40 kg", trendOf(mostOfWeeks(Array.from({ length: 7 }, (_, i) => lift(addDays(first, 7 * i), 40 + 2.5 * i)), weeks))!, weeks, row).replace(/\s/g, " ");
    expect([from("2026-11-04", true), from("2026-11-04", false), from("2026-07-15", true)]).toEqual(["up from 40 kg", "up from 40 kg since 2 Nov", "up from 40 kg, 13 Jul – 30 Aug"]);
  });

  it("say what something began at only when the last number went the same way", () => {
    const points = [40, 42.5, 45, 47.5, 50, 52.5, 55].map((value, week) => ({ week, value }));
    const trend = trendOf(points);
    expect(beganAt(points, trend)).toBe(40);
    expect(beganAt([...points, { week: 7, value: 37.5 }], trend)).toBeNull();
    expect(beganAt(points, null)).toBeNull();
  });

  it("say the days of a short period, and only the months of a long one", () => {
    const weeks = weeksOf(["2026-01-02"], today);
    expect([1, 26, weeks.count].map((count) => spanOfWeeks(weeks, weeks.count - count).replace(/\s/g, " "))).toEqual(["14–20 Dec", "Jun – Dec", "Jan – Dec"]);
  });

  it("offer only periods with records", () => {
    const words = (recorded: number) => offeredIn(recorded).map(periodText);
    expect(words(4)).toEqual(["1 week", "2 weeks", "1 month", "Everything"]);
    expect(words(27)).toEqual(["1 week", "2 weeks", "1 month", "2 months", "3 months", "6 months", "Everything"]);
    expect(words(105)).toHaveLength(10);
    expect(nearest(10, "years", 105)).toEqual({ n: 2, unit: "years" });
  });

  it("compare only with a time before that has records for at least half of it", () => {
    const weeks = weeksOf(["2026-01-02"], today);
    expect(weeks.count).toBe(51);
    expect([25, 17, 34, 0].map((start) => beforeOf(weeks, start))).toEqual([0, 0, 17, null]);
    expect(spanOfWeeks(weeks, 0, 24).replace(/\s/g, " ")).toBe("Jan – Jun");
  });

  it("leave out the weeks before the first stool, when other records are older", () => {
    const stools = [stool("2026-11-18", 4), stool("2026-12-16", 3)];
    const weeks = recordedFrom(weeksOf(["2026-01-02"], today), stools.map(({ date }) => date));
    // Before the last three weeks there are two with stools. Before the last four there is one, too few.
    expect([4, 3, 8].map((length) => beforeOf(weeks, weeks.count - length))).toEqual([null, weeks.count - 5, null]);
    const stretches = stretchesOf(stoolsOfWeeks(stools, weeks), weeks, weeks.count - 8);
    expect(stretches.map(({ first, stools }) => [first, stools.length])).toEqual([["2026-11-18", 1], ["2026-11-23", 0], ["2026-11-30", 0], ["2026-12-07", 0], ["2026-12-14", 1]]);
    expect(spanOfWeeks(weeks, weeks.count - 8).replace(/\s/g, " ")).toBe("18 Nov – 20 Dec");
  });

  it("count the stools of each kind by week", () => {
    const stools = [stool("2026-12-07", 4), stool("2026-12-13", 1, 4), stool("2026-12-14", 3)];
    const weeks = weeksOf(stools.map(({ date }) => date), today);
    expect(partsOf(stoolsOfWeeks(stools, weeks), "usual")).toEqual([{ week: 0, some: 1.5, all: 2 }, { week: 1, some: 1, all: 1 }]);
  });

  it("count a day of several exercises once, by week or by four of them", () => {
    const weeks = weeksOf(["2025-01-01", "2026-01-02"], today);
    const days = ["2026-12-14", "2026-12-14", "2026-12-20", "2026-12-08", "2026-12-21"];
    expect(daysOfWeeks(days, weeks, 48)).toEqual({ total: 3, bars: [0, 1, 2], each: 1, from: 48 });
    const long = { ...weeks, count: 66, of: (day: string) => Number(day) };
    expect(daysOfWeeks(["0", "1", "2", "5", "6", "65"], long, 0)).toMatchObject({ total: 6, each: 4, from: 2, bars: [2, 1, ...Array(13).fill(0), 1] });
  });

  describe("of the home", () => {
    const task = (id: string, category: string, more: Partial<HomeTask> = {}): HomeTask => ({ id, name: id, category, shared: true, repeat: "daily", perPeriod: 1, sortOrder: 0, archived: false, ...more });
    const tasks = [task("bed", "Bedroom"), task("dishes", "Kitchen"), task("bath", "Bathroom", { repeat: "weekly" }), task("car", "Car")];
    const did = (taskId: string, who: Done["who"], date: string, amount = 1, covers: Done["covers"] = "day"): Done => ({ id: `${taskId}${date}${who}`, taskId, who, date, covers, amount });
    const done = [did("bed", "me", "2026-10-12"), did("dishes", "me", "2026-11-02", 3), did("dishes", "partner", "2026-11-03"), did("dishes", "both", "2026-12-15", 2), did("bath", "partner", "2026-12-07", 1, "week"), did("gone", "me", "2026-12-15"), did("bed", "me", today)];
    const weeks = weeksOf(done.map(({ date }) => date), today);
    const mine = doneInWeeks(done, tasks, weeks, 0);

    it("counts what both did for each, but once in all, today too, and nothing of a task that is gone", () => {
      expect(shareFrom(mine)).toEqual({ me: 7, partner: 4, both: 2, all: 9 });
      expect(byTask(mine, tasks).map(({ task, share }) => [task.id, share.all])).toEqual([["dishes", 6], ["bed", 2], ["bath", 1]]);
      expect(byCategory(mine, tasks)[0]).toEqual({ name: "Kitchen", share: { me: 5, partner: 3, both: 2, all: 6 } });
    });

    it("leaves out a month cut off at the beginning, and says how far the last one goes", () => {
      expect(byMonth(mine, weeks, 0).map(({ month, share, until }) => [month, share?.all ?? null, until])).toEqual([["2026-11", 4, null], ["2026-12", 4, today]]);
      expect(byMonth([], weeks, 0).map(({ share, until }) => [share, until])).toEqual([[null, null], [null, today]]);
    });

    it("says how often a task is planned", () => {
      const plans = [{}, { perPeriod: 2 }, { repeat: "weekdays" }, { days: [0, 3] }, { repeat: "weekly", every: 2 }, { repeat: "weekly", perPeriod: 3 }, { repeat: "quarterly" }, { repeat: "twice-yearly" }] as Partial<HomeTask>[];
      expect(plans.map((more) => planOf(task("t", "", more)))).toEqual(["every day", "twice a day", "on working days", "on Mon, Thu", "every 2 weeks", "3 times a week", "every 3 months", "twice a year"]);
    });
  });
});

it("tells that hard stools became loose, also with as many normal ones as before", () => {
  const today = "2026-07-19";
  const weeks = weeksOf(["2026-01-05"], today);
  /** In each of eight weeks four stools, two of them normal. */
  const eight = (from: number, types: number[]) =>
    stoolsOfWeeks(Array.from({ length: 8 }, (_, i) => types.map((type, n) => ({ id: `${from + i}-${n}`, date: addDays(weeks.begin(from + i), n), logged_at: `${addDays(weeks.begin(from + i), n)}T08:00:00Z`, bristol_scores: [type] }) as Stool)).flat(), weeks);
  const [hard, loose, mixed] = [[4, 1, 4, 2], [4, 6, 4, 7], [4, 1, 4, 6]];
  const last = weeks.count - 8;
  expect(changeOf(eight(last, loose), eight(last - 8, hard))).toBe("Looser than before");
  expect(changeOf(eight(last, hard), eight(last - 8, loose))).toBe("Harder than before");
  expect(changeOf(eight(last, mixed), eight(last - 8, mixed))).toBe("No clear difference");
  expect(changeOf(eight(last, loose), eight(last - 8, [4, 4, 4, 4]))).toBe("Looser than before");
});
