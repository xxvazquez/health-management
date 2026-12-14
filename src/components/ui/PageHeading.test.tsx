// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PageHeading, PageTitle } from "./PageHeading";

vi.mock("@/components/MobileMenuButton", () => ({ MobileMenuButton: () => <button type="button">Open menu</button> }));

afterEach(() => {
  cleanup();
});

describe("PageTitle", () => {
  it("renders a level-1 heading at the 24px semibold title size", () => {
    render(<PageTitle>Log</PageTitle>);
    const heading = screen.getByRole("heading", { level: 1, name: "Log" });
    expect(heading.className).toMatch(/\btext-2xl\b/);
    expect(heading.className).toMatch(/\bfont-semibold\b/);
  });

  it("renders as h2 and keeps extra layout classes", () => {
    render(
      <PageTitle as="h2" className="flex-1">
        Food
      </PageTitle>,
    );
    const heading = screen.getByRole("heading", { level: 2, name: "Food" });
    expect(heading.className).toContain("flex-1");
    expect(heading.className).toContain("text-2xl");
  });
});

describe("PageHeading", () => {
  it("shows the title, actions, menu button and subtitle", () => {
    render(
      <PageHeading actions={<button type="button">Add</button>} subtitle="Monday 14 December">
        Agenda
      </PageHeading>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Agenda" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open menu" })).toBeTruthy();
    expect(screen.getByText("Monday 14 December")).toBeTruthy();
  });

  it("keeps the menu button beside the title and moves actions after it when asked", () => {
    render(
      <PageHeading actions={<button type="button">Filter</button>} actionsBelow>
        Trends
      </PageHeading>,
    );
    const [first, second] = screen.getAllByRole("button");
    expect(first).toBe(screen.getByRole("button", { name: "Open menu" }));
    expect(second).toBe(screen.getByRole("button", { name: "Filter" }));
  });

  it("puts actions before the menu button by default", () => {
    render(<PageHeading actions={<button type="button">Add</button>}>Health</PageHeading>);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Add", "Open menu"]);
  });
});
