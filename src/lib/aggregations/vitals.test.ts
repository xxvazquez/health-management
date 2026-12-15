import { describe, expect, it } from "vitest";
import { bpCategory, recentBpFlag, weightGoalFlag } from "./vitals";

describe("bpCategory", () => {
  it("classifies by ACC/AHA thresholds", () => {
    expect(bpCategory(115, 75).id).toBe("normal");
    expect(bpCategory(122, 76).id).toBe("elevated");
    expect(bpCategory(134, 78).id).toBe("stage1");
    expect(bpCategory(118, 82).id).toBe("stage1"); // diastolic drives it
    expect(bpCategory(145, 88).id).toBe("stage2");
    expect(bpCategory(120, 92).id).toBe("stage2"); // diastolic drives it
    expect(bpCategory(185, 100).id).toBe("crisis");
  });

  it("takes the higher of what systolic and diastolic each imply", () => {
    expect(bpCategory(150, 70).id).toBe("stage2");
    expect(bpCategory(110, 95).id).toBe("stage2");
  });

  it("flags low readings under 90/60", () => {
    expect(bpCategory(88, 62).id).toBe("low"); // systolic drives it
    expect(bpCategory(105, 58).id).toBe("low"); // diastolic drives it
    expect(bpCategory(124, 58).id).toBe("low"); // low wins over elevated
    expect(bpCategory(90, 60).id).toBe("normal");
    expect(bpCategory(145, 58).id).toBe("stage2"); // high still wins
  });
});

describe("recentBpFlag", () => {
  const today = "2026-12-15";
  const r = (date: string, systolic: number, diastolic: number) => ({ date, systolic, diastolic });

  it("needs three readings in the last 30 days", () => {
    expect(recentBpFlag([r("2026-12-10", 150, 95), r("2026-12-12", 150, 95)], today)).toBeNull();
    // 15 Nov is day 31 back, outside the window.
    expect(recentBpFlag([r("2026-11-15", 150, 95), r("2026-12-10", 150, 95), r("2026-12-12", 150, 95)], today)).toBeNull();
  });

  it("flags an average of Stage 1 or worse using bpCategory", () => {
    const flag = recentBpFlag([r("2026-11-16", 130, 84), r("2026-12-01", 136, 86), r("2026-12-14", 133, 85)], today)!;
    expect(flag).toMatchObject({ systolic: 133, diastolic: 85, count: 3, first: "2026-11-16", last: "2026-12-14" });
    expect(flag.category.id).toBe("stage1");
  });

  it("flags a low average", () => {
    expect(recentBpFlag([r("2026-12-01", 85, 55), r("2026-12-02", 88, 58), r("2026-12-03", 86, 57)], today)!.category.id).toBe("low");
  });

  it("leaves normal and elevated averages out", () => {
    expect(recentBpFlag([r("2026-12-01", 115, 75), r("2026-12-02", 118, 76), r("2026-12-03", 116, 74)], today)).toBeNull();
    expect(recentBpFlag([r("2026-12-01", 124, 76), r("2026-12-02", 122, 75), r("2026-12-03", 123, 74)], today)).toBeNull();
  });

  it("returns nothing without readings", () => {
    expect(recentBpFlag([], today)).toBeNull();
  });
});

describe("weightGoalFlag", () => {
  const today = "2026-12-15";
  const goal = { lowKg: 43, highKg: 52 };

  it("flags the latest recent weight below or above the goal", () => {
    expect(weightGoalFlag([{ date: "2026-12-01", kg: 44 }, { date: "2026-12-10", kg: 42.5 }], goal, today)).toEqual({ kg: 42.5, date: "2026-12-10", direction: "below", goal });
    expect(weightGoalFlag([{ date: "2026-12-10", kg: 53 }], goal, today)!.direction).toBe("above");
  });

  it("ignores a weight inside the goal, an old weight, or no goal", () => {
    expect(weightGoalFlag([{ date: "2026-12-10", kg: 43 }], goal, today)).toBeNull();
    expect(weightGoalFlag([{ date: "2026-09-01", kg: 40 }], goal, today)).toBeNull();
    expect(weightGoalFlag([{ date: "2026-12-10", kg: 40 }], null, today)).toBeNull();
  });
});
