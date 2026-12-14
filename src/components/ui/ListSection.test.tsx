// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ListSection, SectionHeader } from "./ListSection";

afterEach(() => {
  cleanup();
});

describe("SectionHeader", () => {
  it("renders a muted uppercase h3 by default", () => {
    render(<SectionHeader className="px-4">Tracking</SectionHeader>);
    const header = screen.getByRole("heading", { level: 3, name: "Tracking" });
    expect(header.className).toContain("uppercase");
    expect(header.className).toContain("px-4");
    expect(header.style.color).toBe("var(--text-muted)");
  });

  it("takes another element and an emphasis colour", () => {
    render(
      <SectionHeader as="p" color="var(--status-critical)">
        Overdue
      </SectionHeader>,
    );
    const header = screen.getByText("Overdue");
    expect(header.tagName).toBe("P");
    expect(header.style.color).toBe("var(--status-critical)");
  });
});

describe("ListSection", () => {
  it("shows its label, count and rows", () => {
    render(
      <ListSection label="Later" count={3}>
        <p>Row</p>
      </ListSection>,
    );
    expect(screen.getByRole("heading", { name: "Later" })).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.getByText("Row").parentElement?.className).toContain("grouped-card");
  });

  it("collapses and expands when collapsible", async () => {
    render(
      <ListSection label="Done" collapsible defaultOpen={false}>
        <p>Finished task</p>
      </ListSection>,
    );
    const toggle = screen.getByRole("button", { name: /Done/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Finished task")).toBeNull();
    await userEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Finished task")).toBeTruthy();
  });
});
