import { describe, expect, it } from "vitest";
import { addMonths, countsFromEntries, daysSoFar, personalCounts, possibleInMonth, sharedHistory, sharedSplitByTask, splitByCategory, totalSplit } from "./home";
import { BOTH, type HomeCount, type HomeEntry, type HomeTask } from "@/lib/supabase/homeTasks";

const task = (id: string, over: Partial<HomeTask> = {}): HomeTask => ({
  id,
  ownerId: "me",
  name: id,
  category: "Kitchen",
  shared: true,
  repeat: "daily",
  perPeriod: 1,
  sortOrder: 0,
  archived: false,
  ...over,
});

describe("possibleInMonth", () => {
  it("counts only the days so far in the current month", () => {
    expect(daysSoFar("2026-12", "2026-12-14")).toBe(14);
    expect(possibleInMonth({ repeat: "daily", perPeriod: 2 }, "2026-12", "2026-12-14")).toBe(28);
  });

  it("uses the whole month once it's over, and nothing for a future one", () => {
    expect(possibleInMonth({ repeat: "daily", perPeriod: 1 }, "2026-11", "2026-12-14")).toBe(30);
    expect(possibleInMonth({ repeat: "daily", perPeriod: 1 }, "2027-01", "2026-12-14")).toBe(0);
  });

  it("counts weekdays and weeks, and has no figure for rarer tasks", () => {
    expect(possibleInMonth({ repeat: "weekdays", perPeriod: 1 }, "2026-12", "2026-12-14")).toBe(10);
    expect(possibleInMonth({ repeat: "weekly", perPeriod: 1 }, "2026-12", "2026-12-14")).toBe(2);
    expect(possibleInMonth({ repeat: "quarterly", perPeriod: 1 }, "2026-12", "2026-12-14")).toBeNull();
  });
});

describe("shared splits", () => {
  const tasks = [task("out"), task("in"), task("bath", { category: "Bathroom" }), task("floss", { shared: false })];
  const counts: HomeCount[] = [
    { taskId: "out", personId: "me", month: "2026-12", count: 3 },
    { taskId: "out", personId: "them", month: "2026-12", count: 6 },
    { taskId: "in", personId: "me", month: "2026-12", count: 3.5 },
    { taskId: "in", personId: "them", month: "2026-11", count: 4 },
    { taskId: "floss", personId: "me", month: "2026-12", count: 3 },
  ];

  it("leaves out tasks nobody counted and personal tasks", () => {
    const splits = sharedSplitByTask(tasks, counts, "2026-12", "me");
    expect(splits.map((s) => [s.task.id, s.mine, s.theirs])).toEqual([
      ["out", 3, 6],
      ["in", 3.5, 0],
    ]);
    expect(totalSplit(splits)).toEqual({ mine: 6.5, theirs: 6 });
    expect(splitByCategory(splits)).toEqual([{ category: "Kitchen", mine: 6.5, theirs: 6 }]);
  });

  it("builds the month history up to the chosen month", () => {
    expect(sharedHistory(tasks, counts, "2026-12", "me")).toEqual([
      { month: "2026-11", mine: 0, theirs: 4 },
      { month: "2026-12", mine: 6.5, theirs: 6 },
    ]);
    expect(sharedHistory(tasks, counts, "2026-11", "me")).toHaveLength(1);
  });

  it("lists personal counts with what was possible", () => {
    expect(personalCounts(tasks, counts, "2026-12", "2026-12-14", "me")).toEqual([{ task: tasks[3], count: 3, possible: 14 }]);
  });
});

describe("addMonths", () => {
  it("crosses year boundaries", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
});

describe("countsFromEntries", () => {
  const entry = (id: string, personId: string, month: string, amount: number): HomeEntry => ({
    id,
    taskId: "t",
    personId,
    month,
    amount,
    addedBy: "me",
    createdAt: `${month}-10T20:00:00Z`,
  });

  it("adds a month's entries per person and keeps a logged 0", () => {
    const counts = countsFromEntries([entry("a", "me", "2026-12", 3), entry("b", "me", "2026-12", 2.5), entry("c", "partner", "2026-12", 0), entry("d", "me", "2026-11", 1)]);
    expect(counts).toEqual([
      { taskId: "t", personId: "me", month: "2026-12", count: 5.5 },
      { taskId: "t", personId: "partner", month: "2026-12", count: 0 },
      { taskId: "t", personId: "me", month: "2026-11", count: 1 },
    ]);
  });
});

describe("together", () => {
  it("counts a both entry once for each of you, and once as done", () => {
    const shared = [task("w", { shared: true })];
    const counts: HomeCount[] = [
      { taskId: "w", personId: "me", month: "2026-12", count: 9 },
      { taskId: "w", personId: "partner", month: "2026-12", count: 5 },
      { taskId: "w", personId: BOTH, month: "2026-12", count: 1 },
    ];
    expect(sharedSplitByTask(shared, counts, "2026-12", "me")).toEqual([{ task: shared[0], mine: 10, theirs: 6, both: 1 }]);
    expect(sharedHistory(shared, counts, "2026-12", "me")).toEqual([{ month: "2026-12", mine: 10, theirs: 6 }]);
  });
});
