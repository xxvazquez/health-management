// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { LogSummary, LogTimelineSheets, type LogSummaryProps, type LogTimelineSheetsProps } from "./LogSummary";
import type { TimelineEntry } from "@/lib/logCandidates";
import type { RawStoolLog } from "@/lib/types";
import type { LogTab } from "./logSections";

vi.mock("@/components/log/CheckInCard", () => ({ CheckInCard: ({ date }: { date: string }) => <div>Check-in for {date}</div> }));

beforeAll(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});

afterEach(() => {
  cleanup();
});

const TODAY = "2026-12-14";

function entry(overrides: Partial<TimelineEntry>): TimelineEntry {
  return {
    key: "k",
    item: "Item",
    itemType: "habit",
    itemIdentity: "id",
    time: "09:00",
    updatedAt: `${TODAY}T09:00:00`,
    mealTag: null,
    productId: null,
    value: null,
    note: null,
    category: null,
    unit: null,
    ...overrides,
  };
}

const stool: RawStoolLog = {
  id: "s1",
  date: TODAY,
  loggedAt: `${TODAY}T08:00:00`,
  bristolScores: [4],
  color: null,
  floatation: null,
  amount: null,
  pieceAmount: null,
  size: null,
  characteristics: [],
  hygiene: [],
  symptoms: [],
  timeOnToiletMinutes: null,
  note: null,
  updatedAt: null,
};

const apple = entry({ key: "f1", itemIdentity: "apple", item: "Apple", itemType: "food", mealTag: "Lunch", time: "12:30" });
const bread = entry({ key: "f2", itemIdentity: "bread", item: "Bread", itemType: "food", mealTag: "Lunch", time: "12:30" });
const walk = entry({ key: "h1", item: "Walk", itemType: "habit", time: "18:00" });
const headache = entry({ key: "o1", item: "Headache", itemType: "outcome", time: "07:15" });

function renderSummary(overrides: Partial<LogSummaryProps> = {}) {
  const props: LogSummaryProps = {
    date: TODAY,
    today: TODAY,
    loading: false,
    lastStool: stool,
    sections: [
      { id: "outcome", label: "Symptoms", accent: "red" },
      { id: "stool", label: "Stool", accent: "brown" },
      { id: "summary", label: "Summary", accent: "blue" },
    ],
    figures: new Map<LogTab, string>([["stool", "1"]]),
    onOpenSection: vi.fn(),
    timelineRows: [
      { kind: "entry", entry: walk },
      { kind: "coffee", key: "c1", at: `${TODAY}T14:00:00`, time: "14:00", name: "Flat white" },
      { kind: "meal", mealTag: "Lunch", entries: [apple, bread] },
      { kind: "entry", entry: headache },
    ],
    mealRating: () => null,
    isPending: () => false,
    timelineMenuItems: () => [],
    onOpenMeal: vi.fn(),
    onOpenEntry: vi.fn(),
    ...overrides,
  };
  render(<LogSummary {...props} />);
  return props;
}

function timelineCard() {
  const heading = screen.getByRole("heading", { name: "Timeline — today" });
  return heading.parentElement!.querySelector(".grouped-card") as HTMLElement;
}

describe("LogSummary", () => {
  it("shows the check-in, last movement, section list and timeline", () => {
    renderSummary();
    expect(screen.getByText(`Check-in for ${TODAY}`)).toBeTruthy();
    expect(screen.getByText("Last bowel movement")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Symptoms/ })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Timeline — today" })).toBeTruthy();
  });

  it("lists every section but Summary with its figure, each opening that section", () => {
    const props = renderSummary({ lastStool: null });
    const stoolRow = screen.getByRole("button", { name: /Stool/ });
    expect(stoolRow.textContent).toContain("1");
    expect(screen.queryByRole("button", { name: /^Summary/ })).toBeNull();
    fireEvent.click(stoolRow);
    fireEvent.click(screen.getByRole("button", { name: /Symptoms/ }));
    expect(props.onOpenSection).toHaveBeenNthCalledWith(1, "stool");
    expect(props.onOpenSection).toHaveBeenNthCalledWith(2, "outcome");
  });

  it("opens Stool from the last movement card", () => {
    const props = renderSummary();
    fireEvent.click(screen.getByText("Last bowel movement").closest("button")!);
    expect(props.onOpenSection).toHaveBeenCalledWith("stool");
  });

  it("keeps the timeline rows in the order given, a meal folded into one row", () => {
    renderSummary();
    const rows = within(timelineCard()).getAllByRole("button");
    expect(rows.map((r) => r.textContent)).toEqual(["18:00Walk", "14:00Flat whiteCoffee", "12:30Lunch2 foods", "07:15Headache"]);
  });

  it("routes each timeline row to its own sheet or section", () => {
    const props = renderSummary();
    const card = timelineCard();
    fireEvent.click(within(card).getByRole("button", { name: /Lunch/ }));
    fireEvent.click(within(card).getByRole("button", { name: /Flat white/ }));
    fireEvent.click(within(card).getByRole("button", { name: /Walk/ }));
    expect(props.onOpenMeal).toHaveBeenCalledWith("Lunch");
    expect(props.onOpenSection).toHaveBeenCalledWith("coffee");
    expect(props.onOpenEntry).toHaveBeenCalledWith("h1");
  });

  it("titles the timeline with the day it shows", () => {
    renderSummary({ date: "2026-12-13" });
    expect(screen.getByRole("heading", { name: "Timeline — yesterday" })).toBeTruthy();
  });

  it("drops the timeline on an empty day and the last movement card when there's none", () => {
    renderSummary({ timelineRows: [], lastStool: null });
    expect(screen.queryByRole("heading", { name: /Timeline/ })).toBeNull();
    expect(screen.queryByText("Last bowel movement")).toBeNull();
    expect(screen.getByRole("button", { name: /Stool/ })).toBeTruthy();
  });

  it("keeps the section list but swaps the timeline for an error when the day can't be read", () => {
    renderSummary({ error: true });
    expect(screen.getByText(/Couldn.t load this day.s log/)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /Timeline/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Symptoms/ })).toBeTruthy();
  });

  it("shows only the check-in while loading", () => {
    renderSummary({ loading: true });
    expect(screen.getByText(`Check-in for ${TODAY}`)).toBeTruthy();
    expect(screen.queryByText("Last bowel movement")).toBeNull();
    expect(screen.queryByRole("button", { name: /Stool/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: /Timeline/ })).toBeNull();
  });
});

function renderSheets(overrides: Partial<LogTimelineSheetsProps> = {}) {
  const props: LogTimelineSheetsProps = {
    date: TODAY,
    readOnly: false,
    isPending: () => false,
    onDeleteEntry: vi.fn(),
    menuDeleteEntry: null,
    onCloseMenuDelete: vi.fn(),
    mealSheet: null,
    mealRating: () => null,
    mealNote: () => "",
    onRateMeal: vi.fn(),
    onSaveMealNote: vi.fn(),
    productName: () => "product",
    onSaveMealAsRecipe: vi.fn(),
    onCloseMeal: vi.fn(),
    detail: null,
    onOpenEntry: vi.fn(),
    onChangeTime: vi.fn(),
    onChangeMeal: vi.fn(),
    onChangeValue: vi.fn(),
    onSaveNote: vi.fn(),
    onToggleDelete: vi.fn(),
    onCloseEntry: vi.fn(),
    ...overrides,
  };
  const view = render(<LogTimelineSheets {...props} />);
  return { props, view };
}

const lunchSheet = { tag: "Lunch", entries: [apple, bread], sharedTime: "12:30" };

describe("LogTimelineSheets", () => {
  it("renders nothing when no sheet is open", () => {
    renderSheets();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("opens a meal's sheet with its foods, opens a food and closes", async () => {
    const { props } = renderSheets({ mealSheet: lunchSheet });
    const sheet = screen.getByRole("dialog", { name: "Lunch" });
    expect(within(sheet).getByText("2 foods · 12:30")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: /Apple/ }));
    expect(props.onOpenEntry).toHaveBeenCalledWith("f1");
    fireEvent.click(within(sheet).getByRole("button", { name: "Save as recipe" }));
    expect(props.onSaveMealAsRecipe).toHaveBeenCalledWith("Lunch", [apple.itemIdentity, bread.itemIdentity]);
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(props.onCloseMeal).toHaveBeenCalledTimes(1));
  });

  it("covers the meal sheet with an entry's sheet, and closes it", async () => {
    const { props } = renderSheets({
      mealSheet: lunchSheet,
      detail: { entry: apple, valueReadOnly: false, stoolLog: undefined, confirmingDelete: false },
    });
    expect(screen.queryByRole("dialog", { name: "Lunch" })).toBeNull();
    const sheet = screen.getByRole("dialog", { name: "Apple" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(props.onCloseEntry).toHaveBeenCalledTimes(1));
  });

  it("asks before deleting from an entry's sheet; Cancel keeps it", () => {
    const detail = { entry: walk, valueReadOnly: false, stoolLog: undefined, confirmingDelete: false };
    const { props, view } = renderSheets({ detail });
    fireEvent.click(within(screen.getByRole("dialog", { name: "Walk" })).getByRole("button", { name: "Delete" }));
    expect(props.onToggleDelete).toHaveBeenCalledWith("h1");

    view.rerender(<LogTimelineSheets {...props} detail={{ ...detail, confirmingDelete: true }} />);
    const alert = screen.getByRole("alertdialog", { name: "Delete Walk?" });
    fireEvent.click(within(alert).getByRole("button", { name: "Cancel" }));
    expect(props.onToggleDelete).toHaveBeenCalledTimes(2);
    expect(props.onDeleteEntry).not.toHaveBeenCalled();
    expect(props.onCloseEntry).not.toHaveBeenCalled();
  });

  it("deletes from an entry's sheet once confirmed and closes it", () => {
    const { props } = renderSheets({ detail: { entry: walk, valueReadOnly: false, stoolLog: undefined, confirmingDelete: true } });
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    expect(props.onDeleteEntry).toHaveBeenCalledWith(walk);
    expect(props.onCloseEntry).toHaveBeenCalledTimes(1);
  });

  it("confirms a row-menu delete, and Cancel deletes nothing", () => {
    const { props } = renderSheets({ menuDeleteEntry: headache });
    const alert = screen.getByRole("alertdialog", { name: "Delete Headache?" });
    expect(within(alert).getByText("The 07:15 entry will be removed.")).toBeTruthy();
    fireEvent.click(within(alert).getByRole("button", { name: "Cancel" }));
    expect(props.onDeleteEntry).not.toHaveBeenCalled();
    expect(props.onCloseMenuDelete).toHaveBeenCalledTimes(1);

    fireEvent.click(within(alert).getByRole("button", { name: "Delete" }));
    expect(props.onDeleteEntry).toHaveBeenCalledWith(headache);
    expect(props.onCloseMenuDelete).toHaveBeenCalledTimes(2);
  });

  it("hides Delete in demo mode", () => {
    renderSheets({ readOnly: true, detail: { entry: walk, valueReadOnly: true, stoolLog: undefined, confirmingDelete: false } });
    expect(within(screen.getByRole("dialog", { name: "Walk" })).queryByRole("button", { name: "Delete" })).toBeNull();
  });
});
