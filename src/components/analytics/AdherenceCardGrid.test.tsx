// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AdherenceCardGrid } from "./AdherenceCardGrid";
import { supplementStats } from "@/lib/aggregations/supplements";
import { habitStats } from "@/lib/aggregations/habits";
import { makeEvent } from "@/lib/testFixtures";

beforeAll(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-15T12:00:00"));
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const log = (itemType: "supplement" | "habit") => (item: string, date: string) =>
  makeEvent({ item, itemIdentity: item, itemType, category: "General", date });
const dose = log("supplement");
const did = log("habit");

// The app was only opened on odd days 1–13 December.
const oddDays = [1, 3, 5, 7, 9, 11, 13].map((d) => `2026-12-${String(d).padStart(2, "0")}`);

function footerOf(item: string): string {
  return screen.getByText(item).parentElement!.textContent ?? "";
}

describe("AdherenceCardGrid", () => {
  it("scores supplements against their schedule over logged days, and never scores As needed", () => {
    const events = [
      ...oddDays.map((d) => dose("Vitamin D", d)),
      dose("Zinc", "2026-12-01"),
      ...oddDays.slice(0, 4).map((d) => dose("Iron", d)),
      dose("Paracetamol", "2026-12-01"),
      dose("Magnesium", "2026-12-11"),
      dose("Magnesium", "2026-12-13"),
    ];
    const { unmount } = render(
      <AdherenceCardGrid
        stats={supplementStats(events)}
        events={events}
        accent="var(--series-1)"
        noun="supplement"
        schedules={{ Iron: { kind: "weekly", times: 2 }, Paracetamol: { kind: "as-needed" } }}
      />,
    );
    // No schedule entry is every day. Days the app wasn't used are not misses: 7 of 7 logged days.
    expect(footerOf("Vitamin D")).toContain("100%");
    // Still every day when taken rarely: scored, never guessed as needed.
    expect(footerOf("Zinc")).toContain("14%");
    expect(footerOf("Zinc")).not.toContain("As needed");
    // An explicit weekly schedule is scored against it.
    expect(footerOf("Iron")).toMatch(/\d+%/);
    // As needed, set in Settings: days taken, no percentage.
    expect(footerOf("Paracetamol")).toContain("As needed");
    expect(footerOf("Paracetamol")).not.toMatch(/\d+%/);
    // Two logged days since its first dose: too new to score.
    expect(footerOf("Magnesium")).toContain("New");
    expect(footerOf("Magnesium")).not.toMatch(/\d+%/);
    unmount();
  });

  it("shows No schedule for a habit set that way, without a percentage", () => {
    const events = [...oddDays.map((d) => did("Walk", d)), did("Cinema", "2026-12-05"), ...oddDays.map((d) => did("Stretch", d))];
    render(
      <AdherenceCardGrid stats={habitStats(events)} events={events} accent="var(--series-1)" noun="habit" schedules={{ Cinema: { kind: "none" }, Stretch: { kind: "none" } }} />,
    );
    expect(footerOf("Walk")).toContain("100%");
    expect(footerOf("Cinema")).toContain("No schedule");
    expect(footerOf("Stretch")).toContain("No schedule");
    expect(footerOf("Stretch")).not.toMatch(/\d+%/);
  });
});
