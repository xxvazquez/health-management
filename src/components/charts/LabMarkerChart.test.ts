import { describe, expect, it } from "vitest";
import { axisDomain, niceScale } from "./LabMarkerChart";
import { DAY, toMs, windowAxis } from "./timeAxis";

const labels = (start: string, end: string) => {
  const [min, max] = axisDomain(toMs(start), toMs(end), start, end);
  const axis = windowAxis(min, max);
  return { min, max, ticks: axis.ticks, text: axis.ticks.map(axis.format) };
};

describe("niceScale", () => {
  it("fits small markers at their own magnitude", () => {
    const s = niceScale(0, 0.12);
    expect(s.ceil).toBeLessThanOrEqual(0.2);
    expect(s.floor).toBe(0);
    expect(s.ticks.length).toBeGreaterThanOrEqual(3);
  });

  it("keeps a sensible range for large values and never goes below zero", () => {
    const s = niceScale(3.65, 5.07);
    expect(s.floor).toBeGreaterThanOrEqual(3);
    expect(s.ceil).toBeLessThanOrEqual(5.5);
    const big = niceScale(120, 180);
    expect(big.floor).toBeGreaterThanOrEqual(100);
    expect(big.ticks.every((t) => Number.isFinite(t))).toBe(true);
  });

  it("returns ticks within the domain, evenly spaced", () => {
    const s = niceScale(0.05, 0.5);
    expect(s.ticks[0]).toBe(s.floor);
    expect(s.ticks.at(-1)).toBe(s.ceil);
  });
});

describe("axisDomain", () => {
  it("keeps a 30-day window inside its own dates, with no next-year tick", () => {
    const a = labels("2026-11-20", "2026-12-19");
    expect(a.min).toBe(toMs("2026-11-20"));
    expect(a.max).toBe(toMs("2026-12-19"));
    expect(a.text).not.toContain("2027");
    expect(a.ticks.every((t) => t >= a.min && t <= a.max)).toBe(true);
  });

  it("labels a 7-day window day by day within it", () => {
    const a = labels("2026-12-13", "2026-12-19");
    expect(a.ticks).toHaveLength(7);
    expect(a.ticks.at(-1)).toBe(toMs("2026-12-19"));
  });

  it("leaves longer windows and earlier ends as they are", () => {
    const long = labels("2026-09-21", "2026-12-19");
    expect([long.min, long.max]).toEqual([toMs("2026-09-21"), toMs("2026-12-19")]);
    const earlier = labels("2026-10-13", "2026-11-11");
    expect(earlier.max).toBe(toMs("2026-11-11"));
    expect(earlier.ticks.every((t) => t <= earlier.max)).toBe(true);
  });

  it("widens a single-day window backwards only", () => {
    expect(axisDomain(toMs("2026-12-19"), toMs("2026-12-19"), "2026-12-19", "2026-12-19")).toEqual([toMs("2026-12-13"), toMs("2026-12-19")]);
  });

  it("still pads sparse readings without a window", () => {
    const t = toMs("2026-06-01");
    expect(axisDomain(t, t, null, null)).toEqual([t - DAY * 15, t + DAY * 15]);
  });
});
