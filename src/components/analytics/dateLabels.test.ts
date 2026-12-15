import { describe, expect, it } from "vitest";
import { calendarDate, dayLabel, weekOfLabel } from "./dateLabels";

const today = "2026-12-15";
const date = (iso: string, year = false) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: year ? "numeric" : undefined });

describe("dayLabel", () => {
  it("names today and yesterday", () => {
    expect(dayLabel(today, today)).toBe("Today");
    expect(dayLabel("2026-12-14", today)).toBe("Yesterday");
    expect(dayLabel("2026-12-01", today)).toBe(date("2026-12-01"));
  });
});

describe("weekOfLabel", () => {
  it("never says Week of Yesterday or Today", () => {
    expect(weekOfLabel("2026-12-14", today)).toBe(`Week of ${date("2026-12-14")}`);
    expect(weekOfLabel(today, today)).toBe(`Week of ${date(today)}`);
  });

  it("adds the year outside this year or when asked", () => {
    expect(weekOfLabel("2025-12-29", today)).toBe(`Week of ${date("2025-12-29", true)}`);
    expect(calendarDate("2026-12-07", today, true)).toBe(date("2026-12-07", true));
  });
});
