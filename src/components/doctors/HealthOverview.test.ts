import { describe, expect, it } from "vitest";
import { stackDots } from "./HealthOverview";

describe("stackDots", () => {
  it("leaves dots that don't touch on the line", () => {
    expect(stackDots([10, 20, 30]).map((p) => p.dy)).toEqual([0, 0, 0]);
  });

  it("gives every dot in a tight cluster its own tier", () => {
    const placed = stackDots([50, 50.5, 51, 51.2, 51.4]);
    expect(new Set(placed.map((p) => p.dy)).size).toBe(5);
  });

  it("reuses a tier once its neighbour is out of reach", () => {
    // 50 and 53 don't touch, so the third dot can sit on the line again.
    expect(stackDots([50, 51, 53]).map((p) => p.dy)).toEqual([0, -9, 0]);
  });
});

describe("formatAppointment", () => {
  it("adds the time only when one is set", async () => {
    const { formatAppointment, formatShortDate } = await import("./shared");
    expect(formatAppointment("2026-12-24", null)).toBe(formatShortDate("2026-12-24", { weekday: true }));
    expect(formatAppointment("2026-12-24", "10:30")).toBe(`${formatShortDate("2026-12-24", { weekday: true })} · 10:30`);
  });
});
