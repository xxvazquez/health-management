// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { HealthResultsCard, type HealthFlags } from "./HealthResultsCard";

afterEach(() => {
  cleanup();
});

const href = (name: string) => screen.getByText(name).closest("a")!.getAttribute("href")!;

describe("HealthResultsCard links", () => {
  it("opens the weight row on Health's Weight view", () => {
    const flags: HealthFlags = { labs: null, bp: null, weight: { kg: 42, date: "2026-12-10", direction: "below", goal: { lowKg: 43, highKg: 52 } } };
    render(<HealthResultsCard flags={flags} today="2026-12-15" />);
    expect(href("Weight")).toMatch(/^\/medical\/?\?vitals=weight#vitals$/);
  });

  it("opens the blood-pressure row on the Vitals section", () => {
    const flags: HealthFlags = {
      labs: null,
      weight: null,
      bp: { systolic: 134, diastolic: 85, count: 3, first: "2026-12-01", last: "2026-12-14", category: { id: "stage1", label: "Stage 1", color: "var(--status-warning)" } },
    };
    render(<HealthResultsCard flags={flags} today="2026-12-15" />);
    expect(href("Blood pressure")).toMatch(/^\/medical\/?#vitals$/);
  });
});
