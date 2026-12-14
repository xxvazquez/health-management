// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PageHeading, PageTitle } from "./PageHeading";

vi.mock("@/components/MobileMenuButton", () => ({ MobileMenuButton: () => <button type="button">Open menu</button> }));

afterEach(() => {
  cleanup();
});

describe("PageTitle", () => {
  it("renders a level-1 heading in the page-title style", () => {
    render(<PageTitle>Log</PageTitle>);
    const heading = screen.getByRole("heading", { level: 1, name: "Log" });
    expect(heading.className).toContain("text-2xl");
    expect(heading.className).toContain("font-semibold");
    expect(heading.className).toContain("text-ink");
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

  it("puts actions on their own row when asked", () => {
    render(
      <PageHeading actions={<button type="button">Filter</button>} actionsBelow>
        Trends
      </PageHeading>,
    );
    expect(screen.getByRole("button", { name: "Filter" }).parentElement?.className).toContain("basis-full");
  });
});
