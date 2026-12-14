// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddFromSearchRow, AddItemSheets } from "./AddItemSheets";
import { TABS } from "./logSections";
import { ADD_ITEM_KEYS, type AddItemFlow } from "./useAddItem";
import type { RawItem } from "@/lib/types";

// Reduced motion so a sheet closes on the next tick.
beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduced-motion") || query.includes("min-width: 640px"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  cleanup();
  document.body.style.overflow = "";
});

const FOOD = TABS.find((t) => t.type === "food")!;
const HABIT = TABS.find((t) => t.type === "habit")!;

function flow(over: Partial<AddItemFlow> = {}): AddItemFlow {
  return {
    query: "Banana",
    offer: false,
    offerProduct: false,
    addingItem: false,
    addingProduct: false,
    name: "",
    setName: vi.fn(),
    category: "Fruit",
    setCategory: vi.fn(),
    needsCategory: false,
    categoryNames: ["Fruit", "Grains"],
    conflict: null,
    knownFoods: ["Banana", "Oats"],
    startItem: vi.fn(),
    startProduct: vi.fn(),
    cancelItem: vi.fn(),
    cancelProduct: vi.fn(),
    submitItem: vi.fn(async () => {}),
    submitProduct: vi.fn(async () => {}),
    dismissConflict: vi.fn(),
    unarchiveConflict: vi.fn(async () => {}),
    ...over,
  };
}

const idle = () => false;

describe("AddFromSearchRow", () => {
  it("renders nothing without an offer", () => {
    const { container } = render(<AddFromSearchRow flow={flow()} readOnly={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("offers the item and, when allowed, the product", async () => {
    const f = flow({ offer: true, offerProduct: true });
    render(<AddFromSearchRow flow={f} readOnly={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Add “Banana”" }));
    await userEvent.click(screen.getByRole("button", { name: "Add “Banana” as a product with ingredients" }));
    expect(f.startItem).toHaveBeenCalledTimes(1);
    expect(f.startProduct).toHaveBeenCalledTimes(1);
  });

  it("asks a signed-out user to sign in, with no product row", async () => {
    const f = flow({ offer: true });
    render(<AddFromSearchRow flow={f} readOnly />);
    await userEvent.click(screen.getByRole("button", { name: "Sign in to add “Banana”" }));
    expect(f.startItem).toHaveBeenCalled();
    expect(screen.queryByText(/as a product/)).toBeNull();
  });
});

describe("AddItemSheets — new item", () => {
  it("renders nothing while every flow is closed", () => {
    render(<AddItemSheets flow={flow()} tab={FOOD} meal="Lunch" isPending={idle} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("titles the sheet by section and passes typing up", async () => {
    const f = flow({ addingItem: true });
    render(<AddItemSheets flow={f} tab={HABIT} meal="Lunch" isPending={idle} />);
    expect(screen.getByRole("dialog", { name: "New habit" })).toBeTruthy();
    const input = screen.getByPlaceholderText(HABIT.placeholder);
    await userEvent.type(input, "W");
    expect(f.setName).toHaveBeenCalledWith("W");
  });

  it("disables Add until there's a name", () => {
    render(<AddItemSheets flow={flow({ addingItem: true, name: "  " })} tab={FOOD} meal="Lunch" isPending={idle} />);
    expect(screen.getByRole("button", { name: "Add" })).toHaveProperty("disabled", true);
  });

  it("shows the category menu only when one is needed, and reports the pick", async () => {
    const f = flow({ addingItem: true, name: "Zqx", needsCategory: true });
    render(<AddItemSheets flow={f} tab={FOOD} meal="Lunch" isPending={idle} />);
    expect(screen.getByText("Adds it and logs it for Lunch.")).toBeTruthy();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Category" }), "Grains");
    expect(f.setCategory).toHaveBeenCalledWith("Grains");
  });

  it("explains a recognised name, without a meal on sections that don't count", () => {
    render(<AddItemSheets flow={flow({ addingItem: true, name: "Banana" })} tab={HABIT} meal="Lunch" isPending={idle} />);
    expect(screen.queryByRole("combobox", { name: "Category" })).toBeNull();
    expect(screen.getByText("Already recognized — it'll file under its usual category and be logged.")).toBeTruthy();
  });

  it("submits and cancels through the flow", async () => {
    const f = flow({ addingItem: true, name: "Banana" });
    render(<AddItemSheets flow={f} tab={FOOD} meal="Lunch" isPending={idle} />);
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(f.submitItem).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(f.cancelItem).toHaveBeenCalled());
  });

  it("shows the save in progress", () => {
    const busy = (key: string) => key === ADD_ITEM_KEYS.item;
    render(<AddItemSheets flow={flow({ addingItem: true, name: "Banana" })} tab={FOOD} meal="Lunch" isPending={busy} />);
    expect(screen.getByRole("button", { name: /Saving/ })).toHaveProperty("disabled", true);
  });
});

describe("AddItemSheets — new product", () => {
  it("opens on the searched name and submits the typed ingredients", async () => {
    const f = flow({ addingProduct: true, name: "Shake" });
    render(<AddItemSheets flow={f} tab={FOOD} meal="Lunch" isPending={idle} />);
    expect(screen.getByRole("dialog", { name: "New product" })).toBeTruthy();
    expect(screen.getByDisplayValue("Shake")).toBeTruthy();
    await userEvent.type(screen.getByPlaceholderText(/ingredient/i), "Oats");
    const sheet = screen.getByRole("dialog", { name: "New product" });
    await userEvent.click(within(sheet).getAllByRole("button", { name: "Add" }).find((b) => b.getAttribute("type") === "submit")!);
    expect(f.submitProduct).toHaveBeenCalledWith({ name: "Shake", brand: null, ingredients: ["Oats"] });
  });

  it("cancels through the flow", async () => {
    const f = flow({ addingProduct: true, name: "Shake" });
    render(<AddItemSheets flow={f} tab={FOOD} meal="Lunch" isPending={idle} />);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(f.cancelProduct).toHaveBeenCalled());
  });
});

describe("AddItemSheets — already exists", () => {
  const archived = { rawName: "Kiwi", isArchived: true } as RawItem;

  it("offers to unarchive the match, or cancel", async () => {
    const f = flow({ conflict: archived });
    render(<AddItemSheets flow={f} tab={FOOD} meal="Lunch" isPending={idle} />);
    expect(screen.getByRole("alertdialog", { name: "\"Kiwi\" already exists" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Unarchive" }));
    expect(f.unarchiveConflict).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(f.dismissConflict).toHaveBeenCalled();
  });

  it("shows above the new item sheet it's raised from", () => {
    render(<AddItemSheets flow={flow({ addingItem: true, name: "Kiwi", conflict: archived })} tab={FOOD} meal="Lunch" isPending={idle} />);
    const sheet = screen.getByRole("dialog", { name: "New food" }).closest("body > *");
    const alert = screen.getByRole("alertdialog");
    expect(alert.parentElement).toBe(document.body);
    expect(sheet!.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("disables Unarchive while it saves", () => {
    const busy = (key: string) => key === ADD_ITEM_KEYS.unarchive;
    render(<AddItemSheets flow={flow({ conflict: archived })} tab={FOOD} meal="Lunch" isPending={busy} />);
    expect(screen.getByRole("button", { name: "Unarchive" })).toHaveProperty("disabled", true);
  });
});
