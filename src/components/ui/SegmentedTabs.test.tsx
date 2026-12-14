// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SegmentedTabs } from "./SegmentedTabs";

// jsdom has no layout: give the track a width and every label a width from
// its text length (8px a character + 20px of padding), so the fit logic has
// real numbers to work with.
let trackWidth = 1000;
const clientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
const offsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return this.getAttribute("aria-label") === "Sections" ? trackWidth : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return (this.textContent ?? "").length * 8 + 20;
    },
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
  if (clientWidth) Object.defineProperty(HTMLElement.prototype, "clientWidth", clientWidth);
  if (offsetWidth) Object.defineProperty(HTMLElement.prototype, "offsetWidth", offsetWidth);
});

afterEach(() => {
  cleanup();
  trackWidth = 1000;
});

const ITEMS = [
  { id: "highlights", label: "Highlights" },
  { id: "patterns", label: "Patterns" },
  { id: "food", label: "Food" },
  { id: "supplements", label: "Supplements" },
  { id: "digestion", label: "Digestion" },
] as const;
type Id = (typeof ITEMS)[number]["id"];

function segments() {
  return within(screen.getByLabelText("Sections")).getAllByRole("button");
}

describe("SegmentedTabs", () => {
  it("shows every segment, equal width, when they all fit", () => {
    render(<SegmentedTabs ariaLabel="Sections" items={ITEMS.slice(0, 3)} activeId="highlights" onSelect={() => {}} />);
    const buttons = segments();
    expect(buttons.map((b) => b.textContent)).toEqual(["Highlights", "Patterns", "Food"]);
    expect(buttons.every((b) => b.className.includes("flex-1"))).toBe(true);
    expect(screen.queryByRole("button", { name: /More/ })).toBeNull();
  });

  it("marks the active segment and selects another on tap", async () => {
    const onSelect = vi.fn();
    render(<SegmentedTabs ariaLabel="Sections" items={ITEMS.slice(0, 3)} activeId="patterns" onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: "Patterns" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("button", { name: "Food" }).getAttribute("aria-current")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Food" }));
    expect(onSelect).toHaveBeenCalledWith("food");
  });

  it("moves between segments with the arrow keys, one tab stop", async () => {
    const onSelect = vi.fn();
    render(<SegmentedTabs ariaLabel="Sections" items={ITEMS.slice(0, 3)} activeId="highlights" onSelect={onSelect} />);
    const [first, second, third] = segments();
    expect([first.tabIndex, second.tabIndex, third.tabIndex]).toEqual([0, -1, -1]);
    first.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(onSelect).toHaveBeenLastCalledWith("food");
    expect(document.activeElement).toBe(third);
  });

  it("folds what doesn't fit into More, which lists the rest", async () => {
    trackWidth = 300;
    const onSelect = vi.fn();
    render(<SegmentedTabs<Id> ariaLabel="Sections" items={ITEMS} activeId="highlights" onSelect={onSelect} />);
    const more = screen.getByRole("button", { name: /More/ });
    const shown = segments().filter((b) => b !== more).map((b) => b.textContent);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length).toBeLessThan(ITEMS.length);
    expect(shown[0]).toBe("Highlights");

    await userEvent.click(more);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    const hidden = ITEMS.map((t) => t.label).filter((l) => !shown.includes(l));
    for (const label of hidden) expect(screen.getByRole("button", { name: label })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Digestion" }));
    expect(onSelect).toHaveBeenCalledWith("digestion");
    expect(more.getAttribute("aria-expanded")).toBe("false");
  });

  it("shows a folded active item's own label in place of More", () => {
    trackWidth = 300;
    render(<SegmentedTabs<Id> ariaLabel="Sections" items={ITEMS} activeId="digestion" onSelect={() => {}} />);
    const trailing = screen.getByRole("button", { name: /Digestion/ });
    expect(trailing.getAttribute("aria-haspopup")).toBe("menu");
    expect(trailing.className).toContain("control-surface");
    expect(screen.queryByRole("button", { name: /^More/ })).toBeNull();
  });

  it("closes the More menu with Escape", async () => {
    trackWidth = 300;
    render(<SegmentedTabs<Id> ariaLabel="Sections" items={ITEMS} activeId="highlights" onSelect={() => {}} />);
    const more = screen.getByRole("button", { name: /More/ });
    await userEvent.click(more);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{Escape}");
    expect(more.getAttribute("aria-expanded")).toBe("false");
  });
});
