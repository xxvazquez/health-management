// @vitest-environment jsdom
import { useState, type ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CopyMealSheet, FoodSection, type CopyMealSheetProps, type FoodSectionProps } from "./FoodSection";
import type { TrackerGroup } from "./TrackerList";
import type { LogCandidate } from "@/lib/logCandidates";
import type { FoodProduct } from "@/lib/supabase/foodProducts";

vi.mock("@/lib/usePreferences", () => ({ usePreferences: () => ({ prefs: { defaultTime: "09:00" } }) }));

// Reduced motion so a sheet closes on the next tick; a desktop width so the
// date picker opens as a popover.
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

function food(item: string, category: string, itemIdentity = `id-${item}`): LogCandidate {
  return { key: itemIdentity || `catalog:${item}`, item, itemType: "food", category, itemIdentity, count: 0 };
}

function product(id: string, name: string, brand: string | null = null): FoodProduct {
  return { id, name, brand, ingredientItemIds: ["id-Oats"], isArchived: false } as FoodProduct;
}

/** Stand-in for the page's shared category cards: one list per group. */
function renderCards(groups: TrackerGroup[], renderItem: (c: LogCandidate) => ReactNode) {
  return (
    <div data-testid="cards">
      {groups.map((g) => (
        <section key={g.category} aria-label={g.category}>
          {g.items.map((c) => renderItem(c))}
        </section>
      ))}
    </div>
  );
}

const oats = food("Oats", "Grains");
const rice = food("Rice", "Grains");
const apple = food("Apple", "Fruit");
const pear = food("Pear", "Fruit");
const GROUPS: TrackerGroup[] = [
  { category: "Fruit", items: [apple, pear] },
  { category: "Grains", items: [oats, rice] },
];

function seasonal(overrides: Partial<FoodSectionProps["seasonal"]> = {}): FoodSectionProps["seasonal"] {
  return {
    month: "Oct",
    picks: [],
    hidden: [],
    priority: null,
    hiddenOpen: false,
    onToggleHidden: vi.fn(),
    isLogged: () => false,
    onLog: vi.fn(),
    onHide: vi.fn(),
    onUnhide: vi.fn(),
    ...overrides,
  };
}

function setup(overrides: Partial<FoodSectionProps> = {}) {
  const props: FoodSectionProps = {
    groups: GROUPS,
    frequentFoods: [],
    meal: "Breakfast",
    searching: false,
    activeCategory: "",
    onSelectCategory: vi.fn(),
    categoryIcon: () => null,
    renderCards: vi.fn(renderCards),
    loggedCount: () => 0,
    isPending: () => false,
    readOnly: false,
    onTapFood: vi.fn(),
    onSaveAsRecipe: vi.fn(),
    onCopyMeal: vi.fn(),
    recipeCount: 0,
    onOpenRecipes: vi.fn(),
    products: [],
    onLogProduct: vi.fn(),
    seasonal: seasonal(),
    ...overrides,
  };
  const view = render(
    <div data-testid="root">
      <FoodSection {...props} />
    </div>,
  );
  return { props, ...view };
}

function sidebarTabs() {
  const [, sidebar] = screen.getAllByRole("navigation", { name: "Food category" });
  return within(sidebar).getAllByRole("button");
}

describe("FoodSection", () => {
  it("renders nothing with no foods, no products and no add row", () => {
    setup({ groups: [] });
    expect(screen.getByTestId("root").childElementCount).toBe(0);
  });

  it("shows an empty meal and the first category when nothing is logged", () => {
    setup();
    expect(screen.getByText("Breakfast")).toBeTruthy();
    expect(screen.getByText("Nothing logged yet")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy to…" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save as recipe" })).toBeNull();
    // No Usual tab: fewer than 3 frequent foods and no seasonal picks.
    expect(sidebarTabs().map((t) => t.textContent)).toEqual(["FruitFruit", "GrainsGrains"]);
    expect(screen.getByRole("button", { name: "Apple" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Oats" })).toBeNull();
  });

  it("switches category through the callback and opens the chosen one", () => {
    const { props, rerender } = setup();
    fireEvent.click(sidebarTabs()[1]);
    expect(props.onSelectCategory).toHaveBeenCalledWith("Grains");
    rerender(
      <div data-testid="root">
        <FoodSection {...props} activeCategory="Grains" />
      </div>,
    );
    expect(screen.getByRole("button", { name: "Oats" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Apple" })).toBeNull();
  });

  it("falls back to the first category when the chosen one is gone", () => {
    setup({ activeCategory: "Dairy" });
    expect(screen.getByRole("button", { name: "Apple" })).toBeTruthy();
  });

  it("taps a food with its candidate and shows the meal's logged count per category", () => {
    const { props } = setup({ loggedCount: (c) => (c.key === pear.key ? 1 : 0) });
    expect(sidebarTabs()[0].textContent).toBe("FruitFruit1");
    expect(screen.getByRole("button", { name: "Pear" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Apple" }));
    expect(props.onTapFood).toHaveBeenCalledWith(apple);
  });

  it("disables a food row while its write is pending", () => {
    const { props } = setup({ isPending: (key) => key === apple.key });
    const row = screen.getByRole("button", { name: "Apple" }) as HTMLButtonElement;
    expect(row.disabled).toBe(true);
    fireEvent.click(row);
    expect(props.onTapFood).not.toHaveBeenCalled();
  });

  it("lists the meal's logged foods A–Z as removable chips, once each", () => {
    const groups = [...GROUPS, { category: "Breakfast staples", items: [oats] }];
    const { props } = setup({ groups, loggedCount: (c) => (c.key === oats.key || c.key === apple.key ? 1 : 0) });
    expect(screen.getByText("Breakfast · 2")).toBeTruthy();
    const chips = screen.getAllByRole("button", { name: /^Remove / });
    expect(chips.map((c) => c.getAttribute("aria-label"))).toEqual(["Remove Apple from Breakfast", "Remove Oats from Breakfast"]);
    fireEvent.click(chips[1]);
    expect(props.onTapFood).toHaveBeenCalledWith(oats);
  });

  it("disables a logged chip while its write is pending", () => {
    setup({ loggedCount: (c) => (c.key === apple.key ? 1 : 0), isPending: (key) => key === apple.key });
    expect((screen.getByRole("button", { name: "Remove Apple from Breakfast" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("saves the logged foods as a recipe and opens Copy to…", () => {
    const { props } = setup({ loggedCount: (c) => (c.key === pear.key || c.key === oats.key ? 1 : 0) });
    fireEvent.click(screen.getByRole("button", { name: "Save as recipe" }));
    expect(props.onSaveAsRecipe).toHaveBeenCalledWith([oats.itemIdentity, pear.itemIdentity]);
    fireEvent.click(screen.getByRole("button", { name: "Copy to…" }));
    expect(props.onCopyMeal).toHaveBeenCalledTimes(1);
  });

  it("hides Save as recipe and Copy to… when read-only", () => {
    setup({ readOnly: true, loggedCount: () => 1 });
    expect(screen.getAllByRole("button", { name: /^Remove / })).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "Save as recipe" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Copy to…" })).toBeNull();
  });

  it("opens on Usual with the meal's frequent foods in ranked order and Recipes", () => {
    const { props } = setup({ frequentFoods: [rice, apple, oats], recipeCount: 4 });
    expect(sidebarTabs()[0].textContent).toContain("Usual");
    expect(screen.queryByRole("button", { name: "Pear" })).toBeNull();
    const usualRows = ["Rice", "Apple", "Oats"].map((n) => screen.getByRole("button", { name: n }));
    // Ranked, not A–Z: DOM order follows `frequentFoods`.
    expect(usualRows[0].compareDocumentPosition(usualRows[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(usualRows[1].compareDocumentPosition(usualRows[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const recipes = screen.getByRole("button", { name: /Recipes/ });
    expect(recipes.textContent).toContain("4");
    fireEvent.click(recipes);
    expect(props.onOpenRecipes).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/In season/)).toBeNull();
  });

  it("skips Usual with fewer than three frequent foods", () => {
    setup({ frequentFoods: [rice, apple] });
    expect(sidebarTabs().map((t) => t.textContent)).toEqual(["FruitFruit", "GrainsGrains"]);
  });

  it("shows the month's seasonal picks under Usual, with their last-eaten note", () => {
    const s = seasonal({
      picks: [
        { item: "Kale", weeksSinceLastEaten: null },
        { item: "Plums", weeksSinceLastEaten: 0 },
        { item: "Pumpkin", weeksSinceLastEaten: 3 },
      ],
      isLogged: (item) => item === "Plums",
      priority: { category: "Vegetables", countThisWeek: 1 },
    });
    setup({ seasonal: s });
    expect(screen.getByText("In season · Oct")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kale" }).textContent).toContain("never");
    expect(screen.getByRole("button", { name: "Plums" }).textContent).toContain("this week");
    expect(screen.getByRole("button", { name: "Plums" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Pumpkin" }).textContent).toContain("3w ago");
    expect(screen.getByText(/This week's priority:/).textContent).toBe("This week's priority: Vegetables — logged 1 time so far.");
    fireEvent.click(screen.getByRole("button", { name: "Kale" }));
    expect(s.onLog).toHaveBeenCalledWith("Kale");
    fireEvent.click(screen.getByRole("button", { name: "Don't show Pumpkin in seasonal picks" }));
    expect(s.onHide).toHaveBeenCalledWith("Pumpkin");
  });

  it("disables a seasonal pick while it's being logged", () => {
    setup({ seasonal: seasonal({ picks: [{ item: "Sweet Potato", weeksSinceLastEaten: 2 }] }), isPending: (k) => k === "seasonal:sweet potato" });
    expect((screen.getByRole("button", { name: "Sweet Potato" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("offers hidden picks back behind their count", () => {
    const s = seasonal({ hidden: ["Leeks", "Beets"] });
    const { props, rerender } = setup({ seasonal: s });
    expect(screen.queryByRole("button", { name: /show again/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "2 hidden" }));
    expect(s.onToggleHidden).toHaveBeenCalledTimes(1);
    rerender(
      <div data-testid="root">
        <FoodSection {...props} seasonal={{ ...s, hiddenOpen: true }} />
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Beets · show again" }));
    expect(s.onUnhide).toHaveBeenCalledWith("Beets");
  });

  it("shows products as chips that log through the callback", () => {
    const granola = product("p1", "Granola", "Acme");
    const { props } = setup({ products: [granola, product("p2", "Muesli")] });
    expect(screen.getByText("Products")).toBeTruthy();
    const chip = screen.getByRole("button", { name: "Granola(Acme)" });
    fireEvent.click(chip);
    expect(props.onLogProduct).toHaveBeenCalledWith(granola);
    expect(screen.getByRole("button", { name: "Muesli" })).toBeTruthy();
  });

  it("keeps the search field focused when a product chip is pressed", () => {
    setup({ products: [product("p1", "Granola")], addRow: <input aria-label="Search" /> });
    screen.getByRole("textbox", { name: "Search" }).focus();
    const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    screen.getByRole("button", { name: "Granola" }).dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("disables a product while it's being logged", () => {
    setup({ products: [product("p1", "Granola")], isPending: (k) => k === "product:p1" });
    expect((screen.getByRole("button", { name: "Granola" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows search matches in the shared cards, with the add row after products", () => {
    const { props } = setup({
      searching: true,
      products: [product("p1", "Granola")],
      addRow: <button type="button">Add “gra”</button>,
    });
    expect(props.renderCards).toHaveBeenCalledWith(GROUPS, expect.any(Function));
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByText("Nothing logged yet")).toBeNull();
    const order = within(screen.getByTestId("root"))
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(order.slice(0, 2)).toEqual(["Granola", "Add “gra”"]);
    fireEvent.click(within(screen.getByRole("region", { name: "Grains" })).getByRole("button", { name: "Rice" }));
    expect(props.onTapFood).toHaveBeenCalledWith(rice);
  });
});

/** The sheet wired to real target state, as the page holds it. */
function CopyHarness(props: Omit<CopyMealSheetProps, "target" | "onChangeTarget"> & { initial: CopyMealSheetProps["target"] }) {
  const { initial, ...rest } = props;
  const [target, setTarget] = useState(initial);
  return <CopyMealSheet {...rest} target={target} onChangeTarget={setTarget} />;
}

describe("CopyMealSheet", () => {
  function setupCopy(overrides: Partial<Parameters<typeof CopyHarness>[0]> = {}) {
    const props = {
      meal: "Breakfast",
      date: "2026-03-10",
      today: "2026-03-20",
      meals: ["Breakfast", "Lunch", "Dinner"] as const,
      busy: false,
      onConfirm: vi.fn(),
      onClose: vi.fn(),
      initial: { meal: "Lunch", date: "2026-03-10" },
      ...overrides,
    };
    render(<CopyHarness {...props} />);
    return props;
  }

  it("opens on the suggested meal and copies to it", () => {
    const props = setupCopy();
    expect(screen.getByRole("dialog", { name: "Copy breakfast" })).toBeTruthy();
    expect((screen.getByRole("combobox", { name: "Copy to meal" }) as HTMLSelectElement).value).toBe("Lunch");
    fireEvent.click(screen.getByRole("button", { name: "Copy to Lunch" }));
    expect(props.onConfirm).toHaveBeenCalledWith({ meal: "Lunch", date: "2026-03-10" });
  });

  it("can't copy a meal onto itself, until the day changes", async () => {
    const props = setupCopy({ initial: { meal: "Lunch", date: "2026-03-10" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Copy to meal" }), { target: { value: "Breakfast" } });
    const copy = screen.getByRole("button", { name: "Copy to Breakfast" }) as HTMLButtonElement;
    expect(copy.disabled).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: /^Copy to day/ }));
    const picked = document.querySelector<HTMLButtonElement>('[data-date="2026-03-12"]');
    await userEvent.click(picked!);
    expect(copy.disabled).toBe(false);
    fireEvent.click(copy);
    expect(props.onConfirm).toHaveBeenCalledWith({ meal: "Breakfast", date: "2026-03-12" });
  });

  it("disables Copy while the copy is running", () => {
    const props = setupCopy({ busy: true });
    const copy = screen.getByRole("button", { name: "Copy to Lunch" }) as HTMLButtonElement;
    expect(copy.disabled).toBe(true);
    fireEvent.click(copy);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it("closes without copying", async () => {
    const props = setupCopy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(props.onClose).toHaveBeenCalledTimes(1));
    expect(props.onConfirm).not.toHaveBeenCalled();
  });
});
