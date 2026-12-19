import { describe, expect, it } from "vitest";
import { rangeCaption } from "./DateRangeFilter";

const span = { start: "2026-01-01", end: "2026-12-16" };

describe("rangeCaption", () => {
  it("names a rolling window ending on the log day", () => {
    expect(rangeCaption(span, { start: "2026-11-17", end: "2026-12-16" })).toBe("Last 30 days");
    expect(rangeCaption(span, { start: "2026-12-10", end: "2026-12-16" })).toBe("Last 7 days");
  });

  it("says all time for the whole span", () => {
    expect(rangeCaption(span, span)).toBe("All time");
  });

  it("gives the dates of a custom window", () => {
    const caption = rangeCaption(span, { start: "2026-09-03", end: "2026-10-01" });
    expect(caption).toMatch(/Sep.* – .*Oct/);
    expect(caption).not.toMatch(/^Last/);
  });
});
