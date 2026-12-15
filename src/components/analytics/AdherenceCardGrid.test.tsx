// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AdherenceCardGrid } from "./AdherenceCardGrid";
import { supplementStats } from "@/lib/aggregations/supplements";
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

const dose = (item: string, date: string) => makeEvent({ item, itemIdentity: item, itemType: "supplement", category: "Vitamins", date });

// The app was only opened on odd days 1–13 December; Vitamin D was taken on every one of them.
const oddDays = [1, 3, 5, 7, 9, 11, 13].map((d) => `2026-12-${String(d).padStart(2, "0")}`);
const events = [
  ...oddDays.map((d) => dose("Vitamin D", d)),
  dose("Paracetamol", "2026-12-01"),
  dose("Magnesium", "2026-12-11"),
  dose("Magnesium", "2026-12-13"),
];

function footerOf(item: string): string {
  return screen.getByText(item).parentElement!.textContent ?? "";
}

describe("AdherenceCardGrid", () => {
  it("scores consistency over the days the section was logged, and marks new and as-needed items", () => {
    render(<AdherenceCardGrid stats={supplementStats(events)} events={events} accent="var(--series-1)" noun="supplement" />);
    // Days the app wasn't used are not misses: 7 of 7 logged days.
    expect(footerOf("Vitamin D")).toContain("100%");
    // Taken once in 7 logged days, with no schedule: as needed, never scored.
    expect(footerOf("Paracetamol")).toContain("As needed");
    expect(footerOf("Paracetamol")).not.toMatch(/\d+%/);
    // Two logged days since its first dose: too new to score.
    expect(footerOf("Magnesium")).toContain("New");
    expect(footerOf("Magnesium")).not.toMatch(/\d+%/);
  });
});
