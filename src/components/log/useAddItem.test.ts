// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { LogCandidate } from "@/lib/logCandidates";
import type { FoodProduct } from "@/lib/supabase/foodProducts";
import type { RawItem } from "@/lib/types";
import { usePendingWrites } from "@/lib/usePendingWrites";
import { onSaveFailure } from "@/lib/saveFailure";
import { TABS } from "./logSections";
import { ADD_ITEM_KEYS, useAddItem, type AddItemOptions } from "./useAddItem";

const FOOD = TABS.find((t) => t.type === "food")!;
const HABIT = TABS.find((t) => t.type === "habit")!;

function candidate(item: string, itemType: LogCandidate["itemType"] = "food"): LogCandidate {
  return { key: `id-${item}`, item, itemType, category: "Fruit", itemIdentity: `id-${item}`, count: 0 };
}

function rawItem(rawName: string, over: Partial<RawItem> = {}): RawItem {
  return {
    identity: `id-${rawName}`,
    itemType: "food",
    rawName,
    category: "Fruit",
    categoryId: null,
    isArchived: false,
    createdDate: "2026-01-01",
    reminderTime: null,
    unit: null,
    ...over,
  } as RawItem;
}

const shake = { id: "p1", name: "Protein shake", brand: null, ingredientItemIds: ["id-Banana"], isArchived: false } as FoodProduct;

function setup(over: Partial<AddItemOptions> = {}) {
  const calls: string[] = [];
  const opts = {
    tab: FOOD,
    query: "",
    candidates: [candidate("Apple")],
    items: [rawItem("Apple"), rawItem("Zqberry", { isArchived: true })],
    categoryNames: ["Fruit", "Grains", "Misc"],
    listed: [{ items: [candidate("Apple")] }],
    products: [shake],
    readOnly: false,
    afterWrite: vi.fn(async () => void calls.push("afterWrite")),
    onSignIn: vi.fn(),
    onLogExisting: vi.fn(async () => void calls.push("logExisting")),
    saveItem: vi.fn(async () => void calls.push("saveItem")),
    saveProduct: vi.fn(async () => {
      calls.push("saveProduct");
      return shake;
    }),
    onProductSaved: vi.fn(async () => void calls.push("productSaved")),
    unarchive: vi.fn(async () => void calls.push("unarchive")),
    ...over,
  };
  const hook = renderHook((props: Partial<AddItemOptions>) => {
    const pending = usePendingWrites();
    return { flow: useAddItem({ ...opts, run: pending.run, ...props }), pending };
  }, { initialProps: {} });
  return { opts, calls, flow: () => hook.result.current.flow, pending: () => hook.result.current.pending, rerender: hook.rerender };
}

describe("useAddItem — search-to-add offer", () => {
  it("offers a searched name nothing matches, and as a product on Food", () => {
    const { flow } = setup({ query: "Banana" });
    expect(flow().offer).toBe(true);
    expect(flow().offerProduct).toBe(true);
  });

  it("offers nothing without a query or a section", () => {
    expect(setup().flow().offer).toBe(false);
    expect(setup({ query: "Banana", tab: null }).flow().offer).toBe(false);
  });

  it("doesn't offer a name already listed or a product's name, ignoring case and spaces", () => {
    expect(setup({ query: " apple " }).flow().offer).toBe(false);
    expect(setup({ query: "protein SHAKE" }).flow().offer).toBe(false);
  });

  it("checks product names only on Food, and offers products only there", () => {
    const { flow } = setup({ tab: HABIT, query: "Protein shake" });
    expect(flow().offer).toBe(true);
    expect(flow().offerProduct).toBe(false);
  });

  it("hides the offer while a form is open", () => {
    const { flow } = setup({ query: "Banana" });
    act(() => flow().startItem());
    expect(flow().offer).toBe(false);
  });

  it("asks a signed-out user to sign in instead of opening the form", () => {
    const { flow, opts } = setup({ query: "Banana", readOnly: true });
    expect(flow().offerProduct).toBe(false);
    act(() => flow().startItem());
    act(() => flow().startProduct());
    expect(opts.onSignIn).toHaveBeenCalledTimes(1);
    expect(flow().addingItem).toBe(false);
    expect(flow().addingProduct).toBe(false);
  });
});

describe("useAddItem — new item", () => {
  it("opens with the searched name and cancels back to empty", () => {
    const { flow } = setup({ query: "Quinoa" });
    act(() => flow().startItem());
    expect(flow().addingItem).toBe(true);
    expect(flow().name).toBe("Quinoa");
    act(() => flow().setCategory("Grains"));
    act(() => flow().cancelItem());
    expect(flow().addingItem).toBe(false);
    expect(flow().name).toBe("");
    expect(flow().category).toBe("Fruit");
  });

  it("asks for a category only when Food can't guess one; other sections always ask", () => {
    const { flow } = setup();
    act(() => flow().setName("Banana"));
    expect(flow().needsCategory).toBe(false);
    act(() => flow().setName("Zqx"));
    expect(flow().needsCategory).toBe(true);
    act(() => flow().setName("  "));
    expect(flow().needsCategory).toBe(false);

    const habit = setup({ tab: HABIT, categoryNames: ["Daily"] });
    act(() => habit.flow().setName("Stretch"));
    expect(habit.flow().needsCategory).toBe(true);
    expect(habit.flow().category).toBe("Daily");
  });

  it("saves a new item under the picked category, then closes and reloads", async () => {
    const { flow, opts, calls } = setup({ tab: HABIT, categoryNames: ["Daily", "Weekly"] });
    act(() => flow().startItem());
    act(() => {
      flow().setName("  morning stretch ");
      flow().setCategory("Weekly");
    });
    await act(() => flow().submitItem());
    expect(opts.saveItem).toHaveBeenCalledWith({ name: "Morning stretch", category: "Weekly" });
    expect(calls).toEqual(["saveItem", "afterWrite"]);
    expect(flow().addingItem).toBe(false);
    expect(flow().name).toBe("");
  });

  it("files a recognised food under its guessed category, ignoring the menu", async () => {
    const { flow, opts } = setup();
    act(() => {
      flow().setName("banana");
      flow().setCategory("Grains");
    });
    await act(() => flow().submitItem());
    expect(opts.saveItem).toHaveBeenCalledWith({ name: "Banana", category: "Fruit" });
  });

  it("falls back to the first category when none was picked", async () => {
    const { flow, opts } = setup();
    act(() => flow().setName("Zqx"));
    await act(() => flow().submitItem());
    expect(opts.saveItem).toHaveBeenCalledWith({ name: "Zqx", category: "Fruit" });
  });

  it.each([
    ["a blank name", {}, "   "],
    ["no section", { tab: null }, "Zqx"],
    ["example data", { readOnly: true }, "Zqx"],
  ] as const)("does nothing for %s", async (_label, over, name) => {
    const { flow, opts } = setup(over);
    act(() => flow().setName(name));
    await act(() => flow().submitItem());
    expect(opts.saveItem).not.toHaveBeenCalled();
    expect(opts.onLogExisting).not.toHaveBeenCalled();
  });

  it("logs an item that's already tracked instead of adding it twice", async () => {
    const { flow, opts } = setup();
    act(() => {
      flow().startItem();
      flow().setName("APPLE");
    });
    await act(() => flow().submitItem());
    expect(opts.onLogExisting).toHaveBeenCalledWith(candidate("Apple"));
    expect(opts.saveItem).not.toHaveBeenCalled();
    expect(flow().addingItem).toBe(false);
    expect(flow().name).toBe("");
  });

  it("matches only the section's own items", async () => {
    const { flow, opts } = setup({ tab: HABIT, categoryNames: ["Daily"] });
    act(() => flow().setName("Apple"));
    await act(() => flow().submitItem());
    expect(opts.onLogExisting).not.toHaveBeenCalled();
    expect(opts.saveItem).toHaveBeenCalledWith({ name: "Apple", category: "Daily" });
  });

  it("keeps the form open and reports it if the save fails, then saves on retry", async () => {
    const failures = vi.fn();
    const stop = onSaveFailure(failures);
    vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const saveItem = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
      const { flow, opts, pending } = setup({ saveItem });
      act(() => {
        flow().startItem();
        flow().setName("Zqx");
      });
      await act(() => flow().submitItem());
      expect(failures).toHaveBeenCalledTimes(1);
      expect(flow().addingItem).toBe(true);
      expect(flow().name).toBe("Zqx");
      expect(opts.afterWrite).not.toHaveBeenCalled();
      expect(pending().isPending(ADD_ITEM_KEYS.item)).toBe(false);

      await act(() => flow().submitItem());
      expect(saveItem).toHaveBeenCalledTimes(2);
      expect(flow().addingItem).toBe(false);
      expect(opts.afterWrite).toHaveBeenCalledTimes(1);
    } finally {
      stop();
      vi.restoreAllMocks();
    }
  });

  it("ignores a second submit while the first is saving", async () => {
    let finish = () => {};
    const saveItem = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { flow, pending } = setup({ saveItem });
    act(() => flow().setName("Zqx"));
    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = flow().submitItem();
    });
    expect(pending().isPending(ADD_ITEM_KEYS.item)).toBe(true);
    await act(() => flow().submitItem());
    await act(async () => {
      finish();
      await first;
    });
    expect(saveItem).toHaveBeenCalledTimes(1);
  });
});

describe("useAddItem — already exists", () => {
  it("shows an archived match instead of creating a duplicate, and keeps the form", async () => {
    const { flow, opts } = setup();
    act(() => {
      flow().startItem();
      flow().setName("zqberry");
    });
    await act(() => flow().submitItem());
    expect(flow().conflict?.rawName).toBe("Zqberry");
    expect(flow().addingItem).toBe(true);
    expect(opts.saveItem).not.toHaveBeenCalled();
  });

  it("unarchives the match, then clears it and reloads", async () => {
    const { flow, opts, calls } = setup();
    act(() => flow().setName("Zqberry"));
    await act(() => flow().submitItem());
    await act(() => flow().unarchiveConflict());
    expect(opts.unarchive).toHaveBeenCalledWith(expect.objectContaining({ rawName: "Zqberry", isArchived: true }));
    expect(calls).toEqual(["unarchive", "afterWrite"]);
    expect(flow().conflict).toBeNull();
  });

  it("dismisses without writing", async () => {
    const { flow, opts } = setup();
    act(() => flow().setName("Zqberry"));
    await act(() => flow().submitItem());
    act(() => flow().dismissConflict());
    expect(flow().conflict).toBeNull();
    await act(() => flow().unarchiveConflict());
    expect(opts.unarchive).not.toHaveBeenCalled();
  });
});

describe("useAddItem — new product", () => {
  it("opens with the searched name and cancels back to empty", () => {
    const { flow } = setup({ query: "Granola bar" });
    act(() => flow().startProduct());
    expect(flow().addingProduct).toBe(true);
    expect(flow().name).toBe("Granola bar");
    act(() => flow().cancelProduct());
    expect(flow().addingProduct).toBe(false);
    expect(flow().name).toBe("");
  });

  it("saves, closes the form, then hands over the new product", async () => {
    const { flow, opts, calls } = setup({ query: "Granola bar" });
    act(() => flow().startProduct());
    const draft = { name: "Granola bar", brand: null, ingredients: ["Oats", "Honey"] };
    await act(() => flow().submitProduct(draft));
    expect(opts.saveProduct).toHaveBeenCalledWith(draft);
    expect(opts.onProductSaved).toHaveBeenCalledWith(shake);
    expect(calls).toEqual(["saveProduct", "productSaved"]);
    expect(flow().addingProduct).toBe(false);
  });

  it("does nothing on example data", async () => {
    const { flow, opts } = setup({ readOnly: true });
    await act(() => flow().submitProduct({ name: "X", brand: null, ingredients: ["Oats"] }));
    expect(opts.saveProduct).not.toHaveBeenCalled();
  });

  it("suggests every active tracked food and the catalog, A–Z, without archived ones", () => {
    const known = setup().flow().knownFoods;
    expect(known).toContain("Apple");
    expect(known).toContain("Banana");
    expect(known).not.toContain("Zqberry");
    expect([...known].sort((a, b) => a.localeCompare(b))).toEqual(known);
  });
});
