// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { LogHeader, type LogHeaderProps } from "./LogHeader";
import { HomeMonthStepper } from "./HomeTab";

vi.mock("@/components/MobileMenuButton", () => ({ MobileMenuButton: () => <button type="button">Open menu</button> }));

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});

afterEach(() => {
  cleanup();
});

const TODAY = "2026-12-14";

function setup(overrides: Partial<LogHeaderProps> = {}) {
  const props: LogHeaderProps = {
    tab: "summary",
    sectionLabel: "Summary",
    tabs: [
      { id: "food", label: "Food", accent: "red" },
      { id: "stool", label: "Stool", accent: "brown" },
      { id: "summary", label: "Summary", accent: "blue" },
    ],
    onSelectTab: vi.fn(),
    onBack: vi.fn(),
    sectionMenu: [],
    isDemoData: false,
    date: TODAY,
    today: TODAY,
    onPreviousDay: vi.fn(),
    onNextDay: vi.fn(),
    onPickDate: vi.fn(),
    toolbar: null,
    ...overrides,
  };
  render(<LogHeader {...props} />);
  return props;
}

function toolbar(overrides = {}) {
  return {
    search: "",
    onSearchChange: vi.fn(),
    showMeal: true,
    meal: "Lunch",
    onMealChange: vi.fn(),
    logTime: "12:00",
    onLogTimeChange: vi.fn(),
    timeIsExplicit: false,
    ...overrides,
  };
}

describe("LogHeader", () => {
  it("shows Log with the menu button and no back row on Summary", () => {
    setup();
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("LogLog");
    expect(screen.queryByRole("button", { name: "Log" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Open menu" })).toHaveLength(1);
  });

  it("titles a section with its label and goes back through ‹ Log", () => {
    const props = setup({ tab: "food", sectionLabel: "Food" });
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.querySelector(".lg\\:hidden")?.textContent).toBe("Food");
    expect(heading.querySelector(".lg\\:inline")?.textContent).toBe("Log");
    fireEvent.click(screen.getByRole("button", { name: "Log" }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });

  it("steps the day and blocks stepping past today", () => {
    const props = setup({ date: "2026-12-10" });
    fireEvent.click(screen.getByRole("button", { name: "Previous day" }));
    fireEvent.click(screen.getByRole("button", { name: "Next day" }));
    expect(props.onPreviousDay).toHaveBeenCalledTimes(1);
    expect(props.onNextDay).toHaveBeenCalledTimes(1);
    cleanup();
    setup({ date: TODAY });
    expect((screen.getByRole("button", { name: "Next day" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Pick a date" }).textContent).toBe("Today");
  });

  it("shows a section's own period stepper instead of the day", () => {
    setup({ tab: "home", sectionLabel: "Home", periodStepper: <HomeMonthStepper month="2026-12" onChange={vi.fn()} thisMonth="2026-12" today={TODAY} /> });
    expect(screen.queryByRole("button", { name: "Previous day" })).toBeNull();
    expect(screen.getByRole("button", { name: "Previous month" })).toBeTruthy();
  });

  it("puts the section menu beside ‹ Log in a section and in the title row on Summary", () => {
    const sectionMenu = [{ label: "Show trends", onClick: vi.fn() }];
    setup({ tab: "food", sectionLabel: "Food", sectionMenu });
    const menus = screen.getAllByRole("button", { name: "Section actions" });
    expect(menus).toHaveLength(2);
    expect(menus[1].closest(".max-lg\\:hidden")).toBeTruthy();
    cleanup();
    setup({ sectionMenu });
    const summaryMenu = screen.getByRole("button", { name: "Section actions" });
    expect(summaryMenu.closest(".max-lg\\:hidden")).toBeNull();
  });

  it("switches sections from the segmented tabs", () => {
    const props = setup();
    const tabs = screen.getByLabelText("Tracking domain");
    fireEvent.click(within(tabs).getByRole("button", { name: "Food" }));
    expect(props.onSelectTab).toHaveBeenCalledWith("food");
  });

  it("shows search, meal and time for a logging section", () => {
    const bar = toolbar();
    setup({ tab: "food", sectionLabel: "Food", toolbar: bar });
    fireEvent.change(screen.getByPlaceholderText("Search"), { target: { value: "app" } });
    expect(bar.onSearchChange).toHaveBeenCalledWith("app");
    fireEvent.change(screen.getByLabelText("Meal"), { target: { value: "Dinner" } });
    expect(bar.onMealChange).toHaveBeenCalledWith("Dinner");
  });

  it("drops the meal menu when the section isn't counted per meal, and the row with no toolbar", () => {
    setup({ tab: "outcome", sectionLabel: "Symptoms", toolbar: toolbar({ showMeal: false }) });
    expect(screen.getByPlaceholderText("Search")).toBeTruthy();
    expect(screen.queryByLabelText("Meal")).toBeNull();
    cleanup();
    setup({ tab: "stool", sectionLabel: "Stool" });
    expect(screen.queryByPlaceholderText("Search")).toBeNull();
  });

  it("shows the demo notice only for demo data", () => {
    setup({ isDemoData: true });
    expect(screen.getByText(/Example data/)).toBeTruthy();
  });
});
