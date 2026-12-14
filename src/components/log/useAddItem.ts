import { useMemo, useState } from "react";
import type { NewProductDraft } from "@/components/log/ProductForm";
import type { TABS } from "@/components/log/logSections";
import type { LogCandidate } from "@/lib/logCandidates";
import type { FoodProduct } from "@/lib/supabase/foodProducts";
import type { RawItem } from "@/lib/types";
import { normalizeName, titleCaseFallback } from "@/taxonomy/normalizeName";
import { lookupFoodCategory } from "@/taxonomy/classify";
import { POLAND_FOOD_CATALOG } from "@/taxonomy/polandFoodCatalog";

export type AddItemTab = (typeof TABS)[number];

/** A new item ready to save: its cleaned-up name and the category it files under. */
export interface NewItemDraft {
  name: string;
  category: string;
}

/** Pending-write keys the add flows hold while they save. */
export const ADD_ITEM_KEYS = {
  item: "__new__",
  product: "__new-product__",
  unarchive: "__unarchive-duplicate__",
} as const;

export interface AddItemOptions {
  /** The section being logged; null on sections without an item list. */
  tab: AddItemTab | null;
  /** The trimmed search text. */
  query: string;
  /** Every active item, as Log candidates. */
  candidates: LogCandidate[];
  /** Every item, archived included. */
  items: RawItem[];
  /** The section's categories, in the user's order. */
  categoryNames: string[];
  /** What the search shows right now; a name already listed isn't offered. */
  listed: { items: LogCandidate[] }[];
  /** Food products not archived. */
  products: FoodProduct[];
  readOnly: boolean;
  run: (key: string, work: () => Promise<void>) => Promise<unknown>;
  afterWrite: () => Promise<void>;
  /** Offered instead of adding on example data. */
  onSignIn: () => void;
  /** A name that's already tracked is logged instead of added again. */
  onLogExisting: (candidate: LogCandidate) => Promise<void>;
  /** Creates the item and logs it. */
  saveItem: (draft: NewItemDraft) => Promise<void>;
  /** Creates the product and its ingredients. */
  saveProduct: (draft: NewProductDraft) => Promise<FoodProduct | null>;
  /** Runs once the product form has closed, with what `saveProduct` made. */
  onProductSaved: (product: FoodProduct | null) => Promise<void>;
  unarchive: (item: RawItem) => Promise<void>;
}

/**
 * Log's add flows: the search-to-add offer, the new item and new product
 * forms, and the "already exists" check. The writes themselves are the
 * caller's; this decides when they run and what the forms show meanwhile.
 */
export function useAddItem({
  tab,
  query,
  candidates,
  items,
  categoryNames,
  listed,
  products,
  readOnly,
  run,
  afterWrite,
  onSignIn,
  onLogExisting,
  saveItem,
  saveProduct,
  onProductSaved,
  unarchive,
}: AddItemOptions) {
  const [addingItem, setAddingItem] = useState(false);
  const [addingProduct, setAddingProduct] = useState(false);
  const [name, setName] = useState("");
  const [categoryChoice, setCategory] = useState("");
  const [conflict, setConflict] = useState<RawItem | null>(null);

  const trimmedName = name.trim();
  // Food can often guess its own category from the name; every other type
  // has no classifier to guess from, so it always asks.
  const needsCategory = useMemo(() => {
    if (!trimmedName || !tab) return false;
    if (tab.type === "food") return !lookupFoodCategory(trimmedName, categoryNames);
    return true;
  }, [trimmedName, tab, categoryNames]);
  const category = categoryChoice || categoryNames[0];

  const isFood = tab?.type === "food";
  const queryKey = normalizeName(query);
  // Searching for a name that isn't tracked offers to add it, in place of a
  // standing "add" button.
  const offer =
    Boolean(tab) &&
    Boolean(query) &&
    !addingItem &&
    !addingProduct &&
    !listed.some((g) => g.items.some((c) => normalizeName(c.item) === queryKey)) &&
    !(isFood && products.some((p) => normalizeName(p.name) === queryKey));

  // Every food name already tracked or in the catalog — what the product
  // form suggests while typing an ingredient.
  const knownFoods = useMemo(() => {
    const names = new Set<string>();
    for (const i of items) if (i.itemType === "food" && !i.isArchived) names.add(i.rawName);
    for (const list of Object.values(POLAND_FOOD_CATALOG)) for (const n of list) names.add(n);
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [items]);

  function startItem() {
    if (readOnly) return onSignIn();
    setName(query);
    setAddingItem(true);
  }

  function startProduct() {
    if (readOnly) return;
    setName(query);
    setAddingProduct(true);
  }

  function cancelItem() {
    setAddingItem(false);
    setName("");
    setCategory("");
  }

  function cancelProduct() {
    setAddingProduct(false);
    setName("");
  }

  async function submitItem() {
    if (readOnly || !tab) return;
    const clean = titleCaseFallback(name);
    if (!clean) return;
    const key = normalizeName(clean);

    // Reuse an existing candidate under the same canonical name instead of
    // creating a duplicate item.
    const existing = candidates.find((c) => c.itemType === tab.type && normalizeName(c.item) === key);
    if (existing) {
      setName("");
      setAddingItem(false);
      await onLogExisting(existing);
      return;
    }

    // Archived items aren't candidates, so they're checked separately —
    // a second item under the same name breaks the per-user unique name.
    const archived = items.find((i) => i.itemType === tab.type && i.isArchived && normalizeName(i.rawName) === key);
    if (archived) {
      setConflict(archived);
      return;
    }

    const guessed = tab.type === "food" ? lookupFoodCategory(clean, categoryNames) : null;
    const draft: NewItemDraft = { name: clean, category: guessed ?? category };
    await run(ADD_ITEM_KEYS.item, async () => {
      await saveItem(draft);
      setName("");
      setCategory("");
      setAddingItem(false);
      await afterWrite();
    });
  }

  async function submitProduct(draft: NewProductDraft) {
    if (readOnly) return;
    await run(ADD_ITEM_KEYS.product, async () => {
      const created = await saveProduct(draft);
      setAddingProduct(false);
      await onProductSaved(created);
    });
  }

  async function unarchiveConflict() {
    if (!conflict) return;
    await run(ADD_ITEM_KEYS.unarchive, async () => {
      await unarchive(conflict);
      setConflict(null);
      await afterWrite();
    });
  }

  return {
    query,
    offer,
    offerProduct: offer && isFood && !readOnly,
    addingItem,
    addingProduct,
    name,
    setName,
    category,
    setCategory,
    needsCategory,
    categoryNames,
    conflict,
    knownFoods,
    startItem,
    startProduct,
    cancelItem,
    cancelProduct,
    submitItem,
    submitProduct,
    dismissConflict: () => setConflict(null),
    unarchiveConflict,
  };
}

export type AddItemFlow = ReturnType<typeof useAddItem>;
