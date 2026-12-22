// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { FoodToolbar, LogHeader, type LogHeaderProps } from "./LogHeader";
import { HomeMonthStepper } from "./HomeTab";

vi.mock("@/components/MobileMenuButton", () => ({ MobileMenuButton: () => <button type="button">Open menu</button> }));

beforeAll(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const TODAY = "2026-12-14";

function setup(overrides: Partial<LogHeaderProps> = {}) {
  const props: LogHeaderProps = {
    layout: "desktop",
    isDay: true,
    title: null,
    isDemoData: false,
    date: TODAY,
    today: TODAY,
    onPreviousDay: vi.fn(),
    onNextDay: vi.fn(),
    onPickDate: vi.fn(),
    onBack: vi.fn(),
    tabs: [
      { id: "summary", label: "Day", active: true, onOpen: vi.fn() },
      { id: "workout", label: "Workout", onOpen: vi.fn() },
      { id: "journal", label: "Journal", onOpen: vi.fn() },
    ],
    more: [{ id: "food", label: "Food", onOpen: vi.fn() }],
    sectionMenu: [],
    search: { open: false, value: "", onOpen: vi.fn(), onChange: vi.fn(), onClose: vi.fn() },
    ...overrides,
  };
  render(<LogHeader {...props} />);
  return props;
}

const title = () => screen.getByRole("heading", { level: 1 }).textContent;

describe("LogHeader", () => {
  it("titles the day with its date, short on a phone, with the year when it isn't this one", () => {
    setup();
    expect(title()).toBe("Monday 14 December");
    cleanup();
    setup({ layout: "phone", date: "2025-12-14" });
    expect(title()).toBe("14 Dec 2025");
  });

  it("steps the day and blocks stepping past today", () => {
    const props = setup({ date: "2026-12-10" });
    fireEvent.click(screen.getByRole("button", { name: "Previous day" }));
    fireEvent.click(screen.getByRole("button", { name: "Next day" }));
    expect(props.onPreviousDay).toHaveBeenCalledTimes(1);
    expect(props.onNextDay).toHaveBeenCalledTimes(1);
    cleanup();
    setup();
    expect((screen.getByRole("button", { name: "Next day" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("switches screens from desktop's tabs, with the rest in the ⋯ menu", () => {
    // Room for every tab, so none folds into "More".
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    const props = setup();
    const tabs = screen.getByLabelText("Log screens");
    expect(within(tabs).getByRole("button", { name: "Day" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(within(tabs).getByRole("button", { name: "Workout" }));
    expect(props.tabs[1].onOpen).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "More in Log" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Food" }));
    expect(props.more[0].onOpen).toHaveBeenCalledTimes(1);
  });

  it("opens the calendar from the date in the title", () => {
    setup();
    fireEvent.click(within(screen.getByRole("heading", { level: 1 })).getByRole("button"));
    expect(screen.getByRole("dialog", { name: "Go to date" })).toBeTruthy();
  });

  it("keeps the search field open on desktop", () => {
    const props = setup();
    fireEvent.change(screen.getByPlaceholderText("Search"), { target: { value: "pain" } });
    expect(props.search!.onChange).toHaveBeenCalledWith("pain");
  });

  it("lists the other screens and Search in a phone's More in Log sheet", () => {
    const props = setup({ layout: "phone" });
    expect(screen.queryByLabelText("Log screens")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "More in Log" }));
    const sheet = screen.getByRole("dialog", { name: "More in Log" });
    expect(within(sheet).queryByRole("button", { name: "Day" })).toBeNull();
    expect(within(sheet).getByRole("button", { name: "Food" })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Search" }));
    expect(props.search!.onOpen).toHaveBeenCalledTimes(1);
  });

  it("titles a phone section with its name and the day, and goes back through ‹ Log", () => {
    const props = setup({ layout: "phone", isDay: false, title: "Symptoms", hint: "Tap to set level 1, 2 or 3", trends: { href: "/analytics/#patterns", label: "Symptom trends" } });
    expect(title()).toBe("Symptoms");
    expect(screen.getByRole("button", { name: "Today" })).toBeTruthy();
    expect(screen.getByText("Tap to set level 1, 2 or 3")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Symptom trends" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Log" }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });

  it("shows a section's own period stepper instead of the day", () => {
    for (const layout of ["phone", "desktop"] as const) {
      setup({ layout, isDay: false, title: "Home", search: null, periodStepper: <HomeMonthStepper month="2026-12" onChange={vi.fn()} thisMonth="2026-12" today={TODAY} /> });
      expect(title()).toBe("Home");
      expect(screen.queryByRole("button", { name: "Previous day" })).toBeNull();
      expect(screen.getByRole("button", { name: "Previous month" })).toBeTruthy();
      cleanup();
    }
  });

  it("types into the open search and cancels it", () => {
    const search = { open: true, value: "", onOpen: vi.fn(), onChange: vi.fn(), onClose: vi.fn() };
    setup({ layout: "phone", search });
    fireEvent.change(screen.getByPlaceholderText("Search"), { target: { value: "pain" } });
    expect(search.onChange).toHaveBeenCalledWith("pain");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(search.onClose).toHaveBeenCalledTimes(1);
  });

  it("shows the demo notice only for demo data", () => {
    setup({ isDemoData: true });
    expect(screen.getByText(/Example data/)).toBeTruthy();
  });
});

describe("FoodToolbar", () => {
  it("searches and changes the meal", () => {
    const onSearchChange = vi.fn();
    const onMealChange = vi.fn();
    render(<FoodToolbar search="" onSearchChange={onSearchChange} meal="Lunch" onMealChange={onMealChange} logTime="12:00" onLogTimeChange={vi.fn()} timeIsExplicit={false} />);
    fireEvent.change(screen.getByPlaceholderText("Search"), { target: { value: "app" } });
    expect(onSearchChange).toHaveBeenCalledWith("app");
    fireEvent.change(screen.getByLabelText("Meal"), { target: { value: "Dinner" } });
    expect(onMealChange).toHaveBeenCalledWith("Dinner");
  });
});
