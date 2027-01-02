import { expect, it } from "vitest";
import type { Done, HomeTask } from "../home/home";
import { supplementsOf, supplementWeeks } from "./supplements";
import { weeksOf } from "./weeks";

// A Sunday, so every week begins on a Monday.
const today = "2026-12-20";
const zinc: HomeTask = { id: "zinc", name: "Zinc", category: "Morning", shared: false, supplement: true, repeat: "daily", perPeriod: 1, sortOrder: 0, archived: false };
const calcium = { ...zinc, id: "calcium", name: "Calcium", perPeriod: 2 };
let n = 0;
const on = (taskId: string, date: string, more: Partial<Done> = {}): Done => ({ id: `${n++}`, taskId, who: "me", date, covers: "day", amount: 1, ...more });
const read = (done: Done[], tasks: HomeTask[], last = 4) => {
  const weeks = weeksOf(["2026-11-02"], today);
  return { weeks, all: supplementsOf(done, tasks, weeks, weeks.count - last) };
};

it("counts a day once however many doses it has, and tells the doses apart", () => {
  const { all } = read([on("calcium", "2026-12-01"), on("calcium", "2026-12-01"), on("calcium", "2026-12-02", { amount: 2 }), on("calcium", "2026-12-04"), on("zinc", "2026-12-04"), on("zinc", "2026-12-05", { amount: 0 })], [zinc, calcium]);
  expect(all).toMatchObject([
    { task: calcium, dates: ["2026-12-01", "2026-12-02", "2026-12-04"], doses: [1, 2] },
    { task: zinc, dates: ["2026-12-04"], doses: [1] },
  ]);
});

it("leaves a gap only where no supplement was recorded, and archived ones out", () => {
  const { all, weeks } = read([on("zinc", "2026-11-23"), on("calcium", "2026-12-08"), on("old", "2026-12-15")], [zinc, calcium, { ...zinc, id: "old", archived: true }]);
  expect(all.map(({ task }) => task.id)).toEqual(["zinc", "calcium"]);
  // Nothing in the week from 30 November. Of the one that is archived now, only that something was recorded.
  expect(all[0].points).toEqual([{ week: weeks.count - 4, value: 1 }, { week: weeks.count - 2, value: 0 }, { week: weeks.count - 1, value: 0 }]);
});

it("has the first and last record also from outside the period, never one still to come", () => {
  const { all } = read([on("zinc", "2025-10-03"), on("zinc", "2026-11-10"), on("zinc", "2026-12-24")], [zinc, calcium], 1);
  expect(all).toMatchObject([{ task: zinc, dates: [], points: [], first: { date: "2025-10-03" }, last: { date: "2026-11-10" } }]);
});

it("keeps what a sheet has without a day apart from the days, and its weeks unknown", () => {
  const done = [on("zinc", "2026-12-07", { covers: "week", amount: 2 }), on("zinc", "2026-12-16"), on("calcium", "2026-12-09")];
  const { all, weeks } = read(done, [zinc, calcium]);
  expect(all[0]).toMatchObject({ task: zinc, dates: ["2026-12-16"], undated: 2, points: [{ week: weeks.count - 1, value: 1 }] });
  expect(supplementWeeks(done, weeks).first).toBe("2026-12-09");
});

it("counts days in a row whole, also over the start of the period, and tells the one that goes on", () => {
  const days = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `2026-12-${String(from + i).padStart(2, "0")}`);
  const { all } = read([...days(4, 9), ...days(12, 12), ...days(17, 19)].map((date) => on("zinc", date)).concat(on("zinc", "2026-12-18"), on("calcium", "2026-12-19")), [zinc, calcium], 2);
  expect(all[0].rows).toMatchObject({ longest: { n: 6, from: "2026-12-04", to: "2026-12-09" }, now: { n: 3, from: "2026-12-17" }, numbers: [1, 0, 1, 1, 0, 0, 0] });
  // A single day is no row.
  expect(all[1].rows).toBeNull();
});
