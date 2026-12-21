"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useIsDesktop } from "@/components/doctors/MedicalSplit";
import Link from "next/link";
import { flushSync } from "react-dom";
import { useData } from "@/lib/DataContext";
import { useVisibleDomains, type TrackedDomain } from "@/lib/visibleDomains";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { SearchField } from "@/components/ui/SearchField";
import { ChevronIcon, SidebarIcon } from "@/components/ui/icons";
import { CONTROL_CLS } from "@/components/ui/Chip";
import { PageHeading, PageTitle } from "@/components/ui/PageHeading";
import { DuplicateItemDialog } from "@/components/ui/DuplicateItemDialog";
import { DemoNotice } from "@/components/ui/DemoNotice";
import { PushNotificationsToggle } from "@/components/PushNotificationsToggle";
import { DataExportCard } from "@/components/manage/DataExportCard";
import { WorkoutPlansCard } from "@/components/manage/WorkoutPlansCard";
import { HealthImportCard } from "@/components/manage/HealthImportCard";
import { FoodTargetsCard } from "@/components/manage/FoodTargetsCard";
import { HiddenLinksCard } from "@/components/manage/HiddenLinksCard";
import { UsualTimesCard } from "@/components/manage/UsualTimesCard";
import { JournalLockCard } from "@/components/manage/JournalLockCard";
import { ManageNavContext, SECTION_PARENT, SectionTile } from "@/components/manage/ManageSection";
import { SIDEBAR_LINK_CLS, SidebarItem, SidebarLabel } from "@/components/ui/SidebarItem";
import { useItemActions, type ManageableItem } from "@/lib/useItemActions";
import { getAllItems, getAllCategories, getItemIdentitiesWithHistory, withDataLock } from "@/lib/db/indexedDb";
import { putItemAndSync, deleteCategoryAndSync } from "@/lib/supabase/sync";
import { ensureCategoryId, categoryRowsToSeedForDemo, setCategoryAppearanceAndSync, setCategoryOrderAndSync } from "@/lib/categoryResolution";
import { useCareLog } from "@/lib/useCareLog";
import type { CareEntry } from "@/lib/supabase/careLog";
import { lookupFoodCategory } from "@/taxonomy/classify";
import { POLAND_FOOD_CATALOG } from "@/taxonomy/polandFoodCatalog";
import { normalizeName, titleCaseFallback } from "@/taxonomy/normalizeName";
import { type ItemType } from "@/taxonomy/categories";
import { useFoodNutritionGroupOverrides } from "@/lib/useFoodNutritionGroupOverrides";
import { todayLocalISODate } from "@/lib/aggregations/common";
import { buildDemoDataset } from "@/lib/demoData";
import { defaultWorkoutUnitForCategory, type RawItem, type RawCategory, type WorkoutUnit } from "@/lib/types";
import { AppearanceCard } from "@/components/manage/AppearanceCard";
import { VisibleSectionsCard } from "@/components/manage/VisibleSectionsCard";
import { LogRemindersCard } from "@/components/manage/LogRemindersCard";
import { WishlistListsCard } from "@/components/manage/WishlistListsCard";
import { WeightGoalCard } from "@/components/manage/WeightGoalCard";
import { LabResultsCard } from "@/components/manage/LabResultsCard";
import { ReminderListsCard } from "@/components/manage/ReminderListsCard";
import { DoctorSpecialtiesCard } from "@/components/manage/DoctorSpecialtiesCard";
import { StoolOptionsCard } from "@/components/manage/StoolOptionsCard";
import { CoffeeCard } from "@/components/manage/CoffeeCard";
import { HomeTasksCard } from "@/components/manage/HomeTasksCard";
import { DoctorsCard } from "@/components/manage/DoctorsCard";
import { FoodProductsCard } from "@/components/manage/FoodProductsCard";
import { ItemSection, TYPE_SECTIONS, displayCategoryNames, toManageable } from "@/components/manage/ItemSection";
import { SectionHeader } from "@/components/ui/ListSection";

export default function ManagePage() {
  const { status, events, isDemoData, refresh: refreshShared } = useData();
  const careLog = useCareLog();
  const { isVisible: isDomainVisible } = useVisibleDomains();
  const [rawItems, setRawItems] = useState<RawItem[] | null>(null);
  const [categoryRows, setCategoryRows] = useState<RawCategory[]>([]);
  // Item identities with at least one log/diary entry — an item in this
  // set can only be archived, never hard-deleted (see
  // getItemIdentitiesWithHistory's doc comment). Empty in demo mode: the
  // demo dataset's items are all in-memory anyway, so Delete there is
  // always safe and harmless.
  const [itemsWithHistory, setItemsWithHistory] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  // The section open as its own screen; `null` is the list of sections.
  // Each open pushes a history entry so the phone's back gesture returns to
  // the list rather than leaving Settings.
  const [activeSection, setActiveSection] = useState<string | null>(null);
  // The screen the back button returns to: the section a sub-section was
  // opened from, else the Settings list.
  const [backLabel, setBackLabel] = useState("Settings");
  const desktop = useIsDesktop();
  // The section list beside the content on desktop; hidden until asked for.
  const [navOpen, setNavOpen] = useState(false);
  const wide = useMediaQuery("(min-width: 80rem)");
  useEffect(() => {
    if (!navOpen || wide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen, wide]);
  const [linkedItem, setLinkedItem] = useState<string | null>(null);
  // `current` is the section on screen, which Back from a sub-section
  // returns to and names.
  const openSection = useCallback((title: string, current: string | null = null) => {
    const from = current;
    // Remember where this screen was scrolled, so Back lands there at once
    // rather than waiting for the browser's own (late) scroll restore.
    window.history.replaceState({ ...window.history.state, manageScroll: window.scrollY }, "");
    window.history.pushState({ ...window.history.state, manageSection: title, manageFrom: from }, "");
    setActiveSection(title);
    setBackLabel(from ?? "Settings");
    window.scrollTo(0, 0);
  }, []);
  // A desktop sidebar pick swaps the section in place, like a tab.
  const selectSection = useCallback((title: string) => {
    setLinkedItem(null);
    window.history.replaceState({ ...window.history.state, manageSection: title, manageFrom: null, manageScroll: 0 }, "");
    setActiveSection(title);
    setBackLabel("Settings");
    window.scrollTo(0, 0);
  }, []);
  const closeSection = useCallback(() => {
    setLinkedItem(null);
    if (window.history.state?.manageSection) window.history.back();
    else setActiveSection(null);
  }, []);
  // `/manage/?section=<title>&item=<id>` (links from other pages, built by
  // `settingsHref`) opens that section, and that item in it — before the
  // first paint, so the list never flashes up first.
  useLayoutEffect(() => {
    const url = new URL(window.location.href);
    const linked = url.searchParams.get("section");
    if (!linked) return;
    const item = url.searchParams.get("item");
    url.searchParams.delete("section");
    url.searchParams.delete("item");
    window.history.replaceState(window.history.state, "", url);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the section comes from the URL, read once on arrival
    setLinkedItem(item);
    openSection(linked);
  }, [openSection]);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      flushSync(() => {
        setLinkedItem(null);
        setActiveSection(e.state?.manageSection ?? null);
        setBackLabel(e.state?.manageFrom ?? "Settings");
      });
      window.scrollTo(0, e.state?.manageScroll ?? 0);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const [actionError, setActionError] = useState<string | null>(null);
  // Set when Add matches an existing item's name (active or archived) —
  // surfaced as a dialog instead of silently either creating a duplicate
  // or (for an archived match) failing to sync against the DB's
  // per-user unique-name constraint.
  const [duplicateConflict, setDuplicateConflict] = useState<{ itemType: ItemType; item: ManageableItem } | null>(null);

  // Demo-mode state — purely in-memory, exactly like buildDemoDataset()
  // itself (see its own doc comment): never written to IndexedDB or
  // Supabase, so it's structurally impossible for it to still be there
  // once someone actually signs in. Seeded once (lazy initializer) from
  // the same deterministic demo dataset every other page shows, so
  // there's something real-looking to add/rename/archive/recategorize
  // interactively without an account.
  const [demoItems, setDemoItems] = useState<RawItem[]>(() => buildDemoDataset().items);
  const [demoCategoryRows, setDemoCategoryRows] = useState<RawCategory[]>([]);
  const [demoBusyIdentity, setDemoBusyIdentity] = useState<string | null>(null);

  // Status-neutral: reads whatever's currently in IndexedDB without
  // touching the shared data status, so the effect below can call this on
  // every status change without looping (see next comment).
  const loadLocalSnapshot = useCallback(async () => {
    // One atomic read against withDataLock — pullFromCloud's destructive
    // clear-and-repopulate is also one withDataLock call (see sync.ts), so
    // this can never land mid-pull and see an empty or half-repopulated
    // cache.
    const [items, categories, withHistory] = await withDataLock(() =>
      Promise.all([getAllItems(), getAllCategories(), getItemIdentitiesWithHistory()]),
    );
    setRawItems(items);
    setCategoryRows(categories);
    setItemsWithHistory(withHistory);
  }, []);

  useEffect(() => {
    if (status === "loading") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads an external system (IndexedDB) on status change, not a React-state sync loop
    void loadLocalSnapshot();
    // Re-loads whenever the shared data status changes (sign-in pull,
    // initial mount) and after every shared refresh (a new `events` array),
    // since a background pull refills the cache without changing status.
    // Deliberately calls the status-neutral snapshot
    // loader here, not the mutation-triggering `refresh` below — `refresh`
    // itself calls `refreshShared`, which cycles `status` through
    // "loading" → a terminal state; if this effect called `refresh` (or
    // anything that touches `refreshShared`) it would re-trigger itself on
    // every one of those transitions and loop forever.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, events]);

  const refresh = useCallback(async () => {
    await loadLocalSnapshot();
    await refreshShared();
  }, [loadLocalSnapshot, refreshShared]);

  const {
    busyIdentity: realBusyIdentity,
    toggleArchive: realToggleArchive,
    rename: realRename,
    changeCategory: realChangeCategory,
    setReminderTime: realSetReminderTime,
    setUnit: realSetUnit,
    deleteItem: realDeleteItem,
  } = useItemActions(refresh);

  const {
    overrides: nutritionGroupOverrides,
    setOverride: realSetNutritionGroup,
    clearOverride: realClearNutritionGroup,
  } = useFoodNutritionGroupOverrides();

  const itemsByType = useMemo(() => {
    const map: Record<ItemType, ManageableItem[]> = { food: [], supplement: [], outcome: [], habit: [], workout: [] };
    const source = isDemoData ? demoItems : rawItems;
    if (!source) return map;
    const withHistory = isDemoData ? new Set<string>() : itemsWithHistory;
    for (const it of source) map[it.itemType].push(toManageable(it, withHistory));

    // The Poland food catalog (src/taxonomy/polandFoodCatalog.ts) backs the
    // Log page's "browse foods you haven't logged yet" grid — a name in
    // there has no real `food_items` row until it's either tapped once (Log
    // page) or explicitly hidden (here), so it can't show up any other way
    // in this list. Folded in as itemIdentity "" pseudo-rows — same
    // sentinel the Log page already uses for catalog-only entries — so
    // Hide can materialize + archive it on click, the same
    // materialize-then-act pattern used for removing a never-used default
    // category.
    const knownFoodNames = new Set(map.food.map((i) => normalizeName(i.item)));
    for (const [category, names] of Object.entries(POLAND_FOOD_CATALOG)) {
      for (const name of names) {
        const norm = normalizeName(name);
        if (knownFoodNames.has(norm)) continue;
        knownFoodNames.add(norm);
        map.food.push({ itemIdentity: "", item: name, category, isArchived: false });
      }
    }
    return map;
  }, [isDemoData, demoItems, rawItems, itemsWithHistory]);

  const activeCategoryRows = isDemoData ? demoCategoryRows : categoryRows;

  const categoryNamesByType = useMemo(() => {
    const map = {} as Record<ItemType, string[]>;
    for (const section of TYPE_SECTIONS) map[section.type] = displayCategoryNames(section.type, activeCategoryRows);
    return map;
  }, [activeCategoryRows]);

  const categoryAppearanceByType = useMemo(() => {
    const map = {} as Record<ItemType, Map<string, { icon: string | null; color: string | null }>>;
    for (const section of TYPE_SECTIONS) map[section.type] = new Map();
    for (const row of activeCategoryRows) {
      map[row.itemType]?.set(normalizeName(row.name), { icon: row.icon, color: row.color });
    }
    return map;
  }, [activeCategoryRows]);

  // Decision care-log entries linked to a supplement, newest-first per
  // supplement id (careLog.data is already sorted that way). Powers the
  // "why am I taking this" line on the supplement's row.
  const decisionsBySupplementId = useMemo(() => {
    const map = new Map<string, CareEntry[]>();
    for (const e of careLog.data) {
      if (e.kind !== "decision" || !e.supplementItemId) continue;
      const list = map.get(e.supplementItemId);
      if (list) list.push(e);
      else map.set(e.supplementItemId, [e]);
    }
    return map;
  }, [careLog.data]);

  async function handleAdd(itemType: ItemType, name: string, categoryChoice: string): Promise<boolean> {
    const trimmed = titleCaseFallback(name);
    if (!trimmed) return false;
    const existing = itemsByType[itemType].find((i) => i.itemIdentity !== "" && normalizeName(i.item) === normalizeName(trimmed));
    if (existing) {
      setDuplicateConflict({ itemType, item: existing });
      return false;
    }
    // Food still gets a name-based guess as a convenience; every type falls
    // back to whatever the category picker is showing (its first option by
    // default) if nothing more specific applies.
    const guessed = itemType === "food" ? lookupFoodCategory(trimmed, categoryNamesByType.food) : null;
    const category = guessed ?? (categoryChoice || categoryNamesByType[itemType][0]);
    const categoryId = await ensureCategoryId(itemType, category);

    const item: RawItem = {
      identity: crypto.randomUUID(),
      itemType,
      rawName: trimmed,
      category,
      categoryId,
      isArchived: false,
      createdDate: todayLocalISODate(),
      reminderTime: null,
      unit: itemType === "workout" ? defaultWorkoutUnitForCategory(category) : null,
    };
    await putItemAndSync(item);
    await refresh();
    return true;
  }

  /** Resolves a typed ingredient name to a real food_items id for a
   * product — reuses whatever already matches by name, or materializes a
   * new item (guessing its category the same way `handleAdd` does) rather
   * than blocking on a duplicate-name dialog, since picking an existing
   * ingredient by typing its name is the expected path here. */
  async function resolveOrCreateFoodIngredient(name: string): Promise<string> {
    const trimmed = titleCaseFallback(name);
    const existing = itemsByType.food.find((i) => i.itemIdentity !== "" && normalizeName(i.item) === normalizeName(trimmed));
    if (existing) return existing.itemIdentity;
    const guessed = lookupFoodCategory(trimmed, categoryNamesByType.food);
    const category = guessed ?? categoryNamesByType.food[0];
    const categoryId = isDemoData ? demoEnsureCategoryId("food", category) : await ensureCategoryId("food", category);
    const item: RawItem = {
      identity: crypto.randomUUID(),
      itemType: "food",
      rawName: trimmed,
      category,
      categoryId,
      isArchived: false,
      createdDate: todayLocalISODate(),
      reminderTime: null,
      unit: null,
    };
    if (isDemoData) {
      setDemoItems((prev) => [...prev, item]);
      return item.identity;
    }
    await putItemAndSync(item);
    await refresh();
    return item.identity;
  }

  /** Stops offering a catalog suggestion on the Log page — since there's no
   * real row for it yet, "hide" means creating one and archiving it in the
   * same step, not toggling a flag on something that already exists. */
  async function handleHideCatalogFood(name: string, category: string) {
    const categoryId = await ensureCategoryId("food", category);
    const item: RawItem = {
      identity: crypto.randomUUID(),
      itemType: "food",
      rawName: name,
      category,
      categoryId,
      isArchived: true,
      createdDate: todayLocalISODate(),
      reminderTime: null,
      unit: null,
    };
    await putItemAndSync(item);
    await refresh();
  }

  async function handleAddCategory(itemType: ItemType, name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    await ensureCategoryId(itemType, trimmed);
    await refresh();
  }

  async function handleReorderCategories(itemType: ItemType, names: string[]) {
    await setCategoryOrderAndSync(itemType, names);
    await refresh();
  }

  async function handleSetCategoryAppearance(itemType: ItemType, name: string, appearance: { icon: string | null; color: string | null }) {
    await setCategoryAppearanceAndSync(itemType, name, appearance);
    await refresh();
  }

  async function handleRemoveCategory(itemType: ItemType, name: string) {
    setActionError(null);
    // Re-read fresh rather than trusting this page's `itemsByType` state,
    // which only reflects whatever was loaded as of the last `refresh()` —
    // stale enough (e.g. right after adding an item under this category)
    // to let a removal through here that Supabase's `on delete restrict`
    // FK would reject anyway, dead-lettering it silently in the outbox.
    // Catalog-only rows (itemIdentity "") aren't real items yet, so they
    // never block a category removal the way an actually-tracked item does.
    // Locked (rather than a plain getAllItems() call) so this can't land
    // mid-pull and read an empty/half-repopulated items store — see
    // loadLocalSnapshot's own comment above.
    const freshItems = isDemoData ? demoItems : await withDataLock(() => getAllItems());
    const inUse = freshItems.some((i) => i.itemType === itemType && i.category === name);
    if (inUse) {
      setActionError(`"${name}" is still used by at least one ${itemType} item — recategorize those first.`);
      return;
    }
    // A never-used built-in default has no row yet to delete — materialize
    // it (and the rest of that type's defaults, same as any other
    // first-ever use) before removing exactly this one, so the removal
    // actually persists instead of the default just reappearing next render.
    const id = await ensureCategoryId(itemType, name);
    await deleteCategoryAndSync(id);
    await refresh();
  }

  /** Permanently removes an item — only ever reachable when it has no
   * logged history (see ItemRow's `hasHistory === false` gate) and after
   * the row's own Delete/Keep confirm. `deleteItemAndSync` re-verifies that
   * freshly right before deleting and throws if it's since become stale
   * (something logged this item since this page last loaded) — surfaced in
   * the page's error line rather than silently swallowed. */
  async function handleDelete(item: ManageableItem) {
    setActionError(null);
    try {
      await realDeleteItem(item);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Couldn't delete this item — please try again.");
      await refresh();
    }
  }

  // --- Demo-mode equivalents of the handlers above — same shapes, but
  // mutating local state instead of IndexedDB/Supabase. See the demo-state
  // declarations up top for why this never touches real storage. ---

  function demoDeleteItem(item: ManageableItem) {
    setDemoBusyIdentity(item.itemIdentity);
    setDemoItems((prev) => prev.filter((it) => it.identity !== item.itemIdentity));
    setDemoBusyIdentity(null);
  }

  function demoSetUnit(item: ManageableItem, unit: WorkoutUnit) {
    setDemoBusyIdentity(item.itemIdentity);
    setDemoItems((prev) => prev.map((it) => (it.identity === item.itemIdentity ? { ...it, unit } : it)));
    setDemoBusyIdentity(null);
  }

  function demoToggleArchive(item: ManageableItem) {
    setDemoBusyIdentity(item.itemIdentity);
    setDemoItems((prev) => prev.map((it) => (it.identity === item.itemIdentity ? { ...it, isArchived: !it.isArchived } : it)));
    setDemoBusyIdentity(null);
  }

  function demoRename(item: ManageableItem, newName: string) {
    const trimmed = titleCaseFallback(newName);
    if (!trimmed || trimmed === item.item) return;
    setDemoBusyIdentity(item.itemIdentity);
    setDemoItems((prev) => prev.map((it) => (it.identity === item.itemIdentity ? { ...it, rawName: trimmed } : it)));
    setDemoBusyIdentity(null);
  }

  /** Resolves (materializing whatever's missing, demo-state version of
   * `ensureCategoryId`) a category id, folding the seeded rows into
   * `demoCategoryRows` in the same update. */
  function demoEnsureCategoryId(itemType: ItemType, name: string): string {
    const existing = demoCategoryRows.find((c) => c.itemType === itemType && c.name === name);
    if (existing) return existing.id;
    const seeded = categoryRowsToSeedForDemo(itemType, name, demoCategoryRows);
    setDemoCategoryRows((prev) => [...prev, ...seeded]);
    return seeded.find((c) => c.name === name)?.id ?? seeded[0].id;
  }

  function demoChangeCategory(item: ManageableItem, itemType: ItemType, newCategory: string) {
    if (!newCategory || newCategory === item.category) return;
    setDemoBusyIdentity(item.itemIdentity);
    const categoryId = demoEnsureCategoryId(itemType, newCategory);
    setDemoItems((prev) =>
      prev.map((it) => (it.identity === item.itemIdentity ? { ...it, category: newCategory, categoryId } : it)),
    );
    setDemoBusyIdentity(null);
  }

  function demoHandleAdd(itemType: ItemType, name: string, categoryChoice: string): Promise<boolean> {
    const trimmed = titleCaseFallback(name);
    if (!trimmed) return Promise.resolve(false);
    const existing = itemsByType[itemType].find((i) => i.itemIdentity !== "" && normalizeName(i.item) === normalizeName(trimmed));
    if (existing) {
      setDuplicateConflict({ itemType, item: existing });
      return Promise.resolve(false);
    }
    const guessed = itemType === "food" ? lookupFoodCategory(trimmed, categoryNamesByType.food) : null;
    const category = guessed ?? (categoryChoice || categoryNamesByType[itemType][0]);
    const categoryId = demoEnsureCategoryId(itemType, category);
    setDemoItems((prev) => [
      ...prev,
      {
        identity: crypto.randomUUID(),
        itemType,
        rawName: trimmed,
        category,
        categoryId,
        isArchived: false,
        createdDate: todayLocalISODate(),
        reminderTime: null,
        unit: itemType === "workout" ? defaultWorkoutUnitForCategory(category) : null,
      },
    ]);
    return Promise.resolve(true);
  }

  function demoHideCatalogFood(name: string, category: string): Promise<void> {
    const categoryId = demoEnsureCategoryId("food", category);
    setDemoItems((prev) => [
      ...prev,
      {
        identity: crypto.randomUUID(),
        itemType: "food",
        rawName: name,
        category,
        categoryId,
        isArchived: true,
        createdDate: todayLocalISODate(),
        reminderTime: null,
        unit: null,
      },
    ]);
    return Promise.resolve();
  }

  function demoAddCategory(itemType: ItemType, name: string): Promise<void> {
    const trimmed = name.trim();
    if (!trimmed) return Promise.resolve();
    demoEnsureCategoryId(itemType, trimmed);
    return Promise.resolve();
  }

  function demoReorderCategories(itemType: ItemType, names: string[]): Promise<void> {
    for (const name of names) demoEnsureCategoryId(itemType, name);
    setDemoCategoryRows((prev) =>
      prev.map((c) => {
        const i = c.itemType === itemType ? names.findIndex((n) => normalizeName(n) === normalizeName(c.name)) : -1;
        return i === -1 ? c : { ...c, sortOrder: i };
      }),
    );
    return Promise.resolve();
  }

  function demoSetCategoryAppearance(itemType: ItemType, name: string, appearance: { icon: string | null; color: string | null }): Promise<void> {
    const id = demoEnsureCategoryId(itemType, name);
    setDemoCategoryRows((prev) => prev.map((c) => (c.id === id ? { ...c, ...appearance } : c)));
    return Promise.resolve();
  }

  function demoRemoveCategory(itemType: ItemType, name: string): Promise<void> {
    setActionError(null);
    if (itemsByType[itemType].some((i) => i.itemIdentity !== "" && i.category === name)) {
      setActionError(`"${name}" is still used by at least one ${itemType} item — recategorize those first.`);
      return Promise.resolve();
    }
    // Same materialize-then-remove as the real handler — a never-used
    // default has no row yet, so it has to be seeded before it can be
    // removed, or the removal wouldn't persist.
    const id = demoEnsureCategoryId(itemType, name);
    setDemoCategoryRows((prev) => prev.filter((c) => c.id !== id));
    return Promise.resolve();
  }

  const busyIdentity = isDemoData ? demoBusyIdentity : realBusyIdentity;

  // Only the initial load blanks the whole page — once `rawItems` has
  // loaded at least once, later `status` flickers (every archive/rename/
  // add/category edit here calls `refreshShared`, which cycles status
  // through "loading" and back) must NOT unmount the page again: doing so
  // was what threw the scroll position back to the top on every action.
  // Demo mode never hits this at all — `demoItems` is seeded synchronously.
  if (!isDemoData && rawItems === null) return <PageSkeleton cards={4} />;
  if (status === "empty" && !isDemoData) return <EmptyState />;

  // Every editable grouping, keyed by its title — the page lays them out in
  // the groups below.
  const manageSections: { label: string; el: ReactNode }[] = [
    { label: "Reminder lists", el: <ReminderListsCard key="reminder-lists" isDemoData={isDemoData} searchQuery={searchQuery} /> },
    { label: "Doctors", el: <DoctorsCard key="doctors" searchQuery={searchQuery} /> },
    {
      label: "Food products",
      el: (
        <FoodProductsCard
          key="food-products"
          searchQuery={searchQuery}
          foodItems={itemsByType.food.filter((i) => i.itemIdentity !== "")}
          onResolveIngredient={resolveOrCreateFoodIngredient}
        />
      ),
    },
    { label: "Food targets", el: <FoodTargetsCard key="food-targets" searchQuery={searchQuery} /> },
    { label: "Hidden links", el: <HiddenLinksCard key="hidden-links" searchQuery={searchQuery} /> },
    { label: "Doctor types", el: <DoctorSpecialtiesCard key="doctor-types" isDemoData={isDemoData} searchQuery={searchQuery} /> },
    { label: "Lab results", el: <LabResultsCard key="lab-results" searchQuery={searchQuery} /> },
    { label: "Stool options", el: <StoolOptionsCard key="stool-options" isDemoData={isDemoData} searchQuery={searchQuery} /> },
    { label: "Coffee", el: <CoffeeCard key="coffee" isDemoData={isDemoData} searchQuery={searchQuery} /> },
    { label: "Home", el: <HomeTasksCard key="home" searchQuery={searchQuery} /> },
    {
      label: "Workout plans",
      el: (
        <WorkoutPlansCard
          key="workout-plans"
          isDemoData={isDemoData}
          searchQuery={searchQuery}
          workoutItems={(isDemoData ? demoItems : (rawItems ?? [])).filter((i) => i.itemType === "workout")}
        />
      ),
    },
    { label: "Apple Health", el: <HealthImportCard key="apple-health" isDemoData={isDemoData} searchQuery={searchQuery} /> },
    { label: "Weight goal", el: <WeightGoalCard key="weight-goal" isDemoData={isDemoData} searchQuery={searchQuery} /> },
    { label: "Wishlist lists", el: <WishlistListsCard key="wishlist-lists" isDemoData={isDemoData} searchQuery={searchQuery} /> },
    ...TYPE_SECTIONS.map((section) => ({
      label: section.label,
      el: (
        <ItemSection
          key={section.type}
          itemType={section.type}
          label={section.label}
          placeholder={section.placeholder}
          items={itemsByType[section.type]}
          categories={categoryNamesByType[section.type]}
          decisionsBySupplementId={section.type === "supplement" ? decisionsBySupplementId : undefined}
          searchQuery={searchQuery}
          busyIdentity={busyIdentity}
          onToggleArchive={(item) => (isDemoData ? demoToggleArchive(item) : void realToggleArchive(item))}
          onRename={(item, name) => (isDemoData ? demoRename(item, name) : void realRename(item, name))}
          onChangeCategory={(item, category) => {
            if (isDemoData) {
              demoChangeCategory(item, section.type, category);
              return;
            }
            void ensureCategoryId(section.type, category).then((id) => realChangeCategory(item, category, id));
          }}
          onAdd={(name, category) => (isDemoData ? demoHandleAdd(section.type, name, category) : handleAdd(section.type, name, category))}
          onAddCategory={(name) => (isDemoData ? demoAddCategory(section.type, name) : handleAddCategory(section.type, name))}
          onRemoveCategory={(name) => (isDemoData ? demoRemoveCategory(section.type, name) : handleRemoveCategory(section.type, name))}
          categoryAppearanceByName={categoryAppearanceByType[section.type]}
          onReorderCategories={(names) => (isDemoData ? demoReorderCategories(section.type, names) : handleReorderCategories(section.type, names))}
          onSetCategoryAppearance={(name, appearance) =>
            isDemoData ? demoSetCategoryAppearance(section.type, name, appearance) : handleSetCategoryAppearance(section.type, name, appearance)
          }
          onHideCatalogFood={
            section.type === "food" ? (name, category) => (isDemoData ? demoHideCatalogFood(name, category) : handleHideCatalogFood(name, category)) : undefined
          }
          onSetReminderTime={isDemoData ? undefined : (item, time) => void realSetReminderTime(item, time)}
          onSetUnit={(item, unit) => (isDemoData ? demoSetUnit(item, unit) : void realSetUnit(item, unit))}
          nutritionGroupOverrides={section.type === "food" ? nutritionGroupOverrides : undefined}
          onSetNutritionGroup={
            section.type === "food" && !isDemoData
              ? (item, groupId) => void (groupId ? realSetNutritionGroup(item.item, groupId) : realClearNutritionGroup(item.item))
              : undefined
          }
          onDelete={(item) => (isDemoData ? demoDeleteItem(item) : void handleDelete(item))}
        />
      ),
    })),
  ];
  const sectionByLabel = new Map(manageSections.map((sec) => [sec.label, sec.el]));
  const appSections: { label: string; el: ReactNode }[] = [
    { label: "Appearance", el: <AppearanceCard key="appearance" /> },
    { label: "Visible sections", el: <VisibleSectionsCard key="visible-sections" /> },
    { label: "Log reminders", el: <LogRemindersCard key="log-reminders" isDemoData={isDemoData} searchQuery={searchQuery} /> },
    { label: "Usual times", el: <UsualTimesCard key="usual-times" searchQuery={searchQuery} /> },
    { label: "Journal lock", el: <JournalLockCard key="journal-lock" searchQuery={searchQuery} /> },
    { label: "Your data", el: <DataExportCard key="your-data" isDemoData={isDemoData} /> },
  ];
  for (const sec of appSections) sectionByLabel.set(sec.label, sec.el);

  // Tracking sections turned off in Visible sections drop out of Settings too.
  const sectionDomain: Record<string, TrackedDomain> = {
    Food: "food",
    "Food products": "food",
    "Food targets": "food",
    Symptoms: "outcome",
    Supplements: "supplement",
    Habits: "habit",
    Workout: "workout",
    "Workout plans": "workout",
    "Apple Health": "workout",
    Coffee: "coffee",
    Home: "home",
    "Stool options": "stool",
  };
  const isShown = (label: string) => !(label in sectionDomain) || isDomainVisible(sectionDomain[label]);
  const groups: { title: string; labels: string[] }[] = [
    { title: "Tracking", labels: ["Food", "Food targets", "Symptoms", "Supplements", "Habits", "Workout", "Coffee", "Home", "Stool options", "Hidden links"] },
    { title: "Health", labels: ["Doctors", "Doctor types", "Lab results", "Weight goal"] },
    { title: "Lists", labels: ["Reminder lists", "Wishlist lists"] },
    { title: "App", labels: ["Appearance", "Visible sections", "Log reminders", "Usual times", "Journal lock", "Your data"] },
  ].map((group) => ({ ...group, labels: group.labels.filter(isShown) }));
  const isSearching = searchQuery.trim().length > 0;
  const groupBox = "inset-rows grouped-card";
  // On desktop a section is always open beside the sidebar, the first one
  // until another is picked.
  const shown = activeSection ?? (desktop ? groups[0].labels[0] ?? "Appearance" : null);
  const subSections = Object.entries(SECTION_PARENT).filter(([, parent]) => parent === shown).map(([label]) => label).filter(isShown);
  const showBack = activeSection !== null && !isSearching && (!desktop || (shown !== null && shown in SECTION_PARENT));
  const searchField = <SearchField value={searchQuery} onChange={setSearchQuery} placeholder={desktop ? "Search" : "Search every item, in every section…"} className="w-full" />;
  const notices = (
    <>
      {isDemoData && <DemoNotice className="mt-2" />}
      {actionError && (
        <p className="mt-2 text-sm" style={{ color: "var(--status-warning)" }}>
          {actionError}
        </p>
      )}
    </>
  );
  const nutritionEvidence = (
    <Link href="/manage/nutrition-evidence" className="flex min-h-11 items-center gap-3 px-3.5">
      <SectionTile title="Nutrition evidence" />
      <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
        Nutrition evidence
      </span>
      <span className="ml-auto" style={{ color: "var(--text-muted)" }}>
        <ChevronIcon dir="right" size={14} />
      </span>
    </Link>
  );
  const body =
    shown !== null && !isSearching ? (
      <>
        {sectionByLabel.get(shown)}
        {subSections.length > 0 && <div className={groupBox}>{subSections.map((label) => sectionByLabel.get(label))}</div>}
      </>
    ) : isSearching ? (
      <div className="flex flex-col gap-3">{manageSections.filter((sec) => isShown(sec.label)).map((sec) => sec.el)}</div>
    ) : (
      groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-1.5">
          <SectionHeader as="h2" className="px-4">
            {group.title}
          </SectionHeader>
          <div className={`${groupBox} [--row-inset:3.375rem]`}>
            {group.labels.map((label) => sectionByLabel.get(label))}
            {group.title === "App" && nutritionEvidence}
          </div>
        </div>
      ))
    );
  const backButton = showBack && (
    <button type="button" onClick={closeSection} className="-ml-1 mb-1 flex min-h-11 items-center gap-0.5 text-sm font-medium" style={{ color: "var(--ui-accent)" }}>
      <ChevronIcon dir="left" size={16} />
      {backLabel}
    </button>
  );
  const pushToggle = !isDemoData && <PushNotificationsToggle />;
  const parent = shown !== null ? SECTION_PARENT[shown] : undefined;
  const crumbs: { label: string; onClick?: () => void }[] = isSearching
    ? [{ label: "Settings" }, { label: "Search results" }]
    : [{ label: "Settings" }, ...(parent && showBack ? [{ label: parent, onClick: closeSection }] : parent ? [{ label: parent, onClick: () => selectSection(parent) }] : []), ...(shown ? [{ label: shown }] : [])];
  // The sidebar marks a sub-section's parent, as the section it lives in.
  const selected = shown === null || isSearching ? null : (SECTION_PARENT[shown] ?? shown);

  return (
    <ManageNavContext.Provider value={{ active: shown, open: (title) => openSection(title, shown), linkedItem }}>
      {desktop ? (
        <div className="flex flex-col gap-4">
          <div>
            <div className="flex min-h-10 items-center gap-3">
              <button
                type="button"
                onClick={() => setNavOpen((open) => !open)}
                aria-expanded={navOpen}
                aria-controls="settings-sections"
                aria-label={navOpen ? "Hide Settings sections" : "Show Settings sections"}
                title={navOpen ? "Hide sections" : "Show sections"}
                className={`${CONTROL_CLS} w-9 justify-center px-0`}
                style={{ color: navOpen ? "var(--ui-accent)" : "var(--text-secondary)" }}
              >
                <SidebarIcon />
              </button>
              <PageTitle className="flex min-w-0 flex-1 items-center gap-2">
                {crumbs.map((crumb, i) => (
                  <Fragment key={crumb.label}>
                    {i > 0 && (
                      <span aria-hidden="true" className="shrink-0" style={{ color: "var(--text-muted)" }}>
                        <ChevronIcon size={18} />
                      </span>
                    )}
                    {crumb.onClick ? (
                      <button type="button" onClick={crumb.onClick} className="shrink-0 font-medium" style={{ color: "var(--text-muted)" }}>
                        {crumb.label}
                      </button>
                    ) : (
                      <span className="min-w-0 truncate" style={i < crumbs.length - 1 ? { color: "var(--text-muted)", fontWeight: 500 } : undefined}>
                        {crumb.label}
                      </span>
                    )}
                  </Fragment>
                ))}
              </PageTitle>
              {pushToggle}
              <div className="w-60 shrink-0">{searchField}</div>
            </div>
            {notices}
          </div>
          <div className="relative flex items-start gap-6">
            {navOpen && (
              <>
                {/* Below xl the sections float over the content instead of squeezing it. */}
                {!wide && <div className="fixed inset-0 z-20" aria-hidden="true" onClick={() => setNavOpen(false)} />}
                <div
                  id="settings-sections"
                  className={
                    wide
                      ? "sticky top-4 flex max-h-[calc(100dvh-2rem)] w-60 shrink-0 flex-col gap-4 overflow-y-auto pb-2"
                      : "menu-surface absolute top-0 left-0 z-30 flex max-h-[calc(100dvh-8rem)] w-64 flex-col gap-4 overflow-y-auto rounded-menu p-2"
                  }
                >
                  {groups.map((group) => (
                    <nav key={group.title} aria-label={group.title} className="flex flex-col gap-1.5">
                      <SectionHeader as="h2" className="px-2">
                        {group.title}
                      </SectionHeader>
                      <div className="flex flex-col gap-0.5">
                        {group.labels.map((label) => (
                          <SidebarItem
                            key={label}
                            label={label}
                            icon={<SectionTile title={label} />}
                            active={label === selected}
                            onClick={() => {
                              setSearchQuery("");
                              selectSection(label);
                              if (!wide) setNavOpen(false);
                            }}
                          />
                        ))}
                        {group.title === "App" && (
                          <Link href="/manage/nutrition-evidence" className={SIDEBAR_LINK_CLS} style={{ color: "var(--text-primary)" }}>
                            <SectionTile title="Nutrition evidence" />
                            <SidebarLabel label="Nutrition evidence" />
                          </Link>
                        )}
                      </div>
                    </nav>
                  ))}
                </div>
              </>
            )}
            {/* Home lays out its own columns across the width; other sections keep a reading measure. */}
            <div className={`flex min-w-0 flex-1 flex-col gap-5 ${shown === "Home" && !isSearching ? "" : "max-w-3xl"}`}>{body}</div>
          </div>
        </div>
      ) : (
      <div className="flex max-w-2xl flex-col gap-5">
        <div>
          {backButton}
          <PageHeading actions={shown === null && pushToggle}>
            {shown !== null && !isSearching ? shown : "Settings"}
          </PageHeading>
          {notices}
        </div>

        {shown === null && searchField}

        {body}
      </div>
      )}

      {duplicateConflict && (
        <DuplicateItemDialog
          name={duplicateConflict.item.item}
          isArchived={duplicateConflict.item.isArchived}
          busy={busyIdentity === duplicateConflict.item.itemIdentity}
          onClose={() => setDuplicateConflict(null)}
          onUnarchive={() => {
            const { item } = duplicateConflict;
            if (isDemoData) demoToggleArchive(item);
            else void realToggleArchive(item);
            setDuplicateConflict(null);
          }}
        />
      )}
    </ManageNavContext.Provider>
  );
}

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
