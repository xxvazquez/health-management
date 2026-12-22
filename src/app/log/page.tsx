"use client";

import { ListSkeleton } from "@/components/ui/Skeleton";
import { TrackerList } from "@/components/log/TrackerList";
import { FoodSection, CopyMealSheet } from "@/components/log/FoodSection";
import { CheckInCard, answeredCount } from "@/components/log/CheckInCard";
import { DayTimeline } from "@/components/log/DayTimeline";
import { FoodToolbar, LogHeader, type LogScreenLink } from "@/components/log/LogHeader";
import { SectionAccordion, SectionCards, SectionColumn, SectionFooter, SectionIcon, type SectionSummary } from "@/components/log/DaySections";
import { LogTimelineSheets } from "@/components/log/LogTimelineSheets";
import { UndoToast, useUndoOffer } from "@/components/log/UndoToast";
import { useLogLayout } from "@/components/log/useLogLayout";
import { useTrackerTaps } from "@/components/log/useTrackerTaps";
import {
  COFFEE_ACCENT,
  DAY_SECTIONS,
  HOME_ACCENT,
  CYCLE_ACCENT,
  MEAL_OPTIONS,
  SECTION_LINKS,
  STOOL_ACCENT,
  TABS,
  WORKOUT_ACCENT,
  defaultMealForTime,
  formatDateLabel,
  isDaySection,
  type DaySection,
  type LogTab,
} from "@/components/log/logSections";
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MoreMenuItem } from "@/components/ui/MoreMenu";
import { haptic } from "@/lib/haptic";
import { useToday } from "@/lib/useToday";
import { useCheckIns } from "@/lib/useCheckIns";
import { usePendingWrites } from "@/lib/usePendingWrites";
import { useEntryWrites } from "@/components/log/useEntryWrites";
import { useLogSnapshot } from "@/components/log/useLogSnapshot";
import { useLogNavigation } from "@/components/log/useLogNavigation";
import {
  categoryNamesFor,
  cycleSummary,
  groupByCategory,
  groupWorkoutItems,
  lastWeightByExercise,
  loggedItemsOn,
  mergeDayTimeline,
  seasonalMonth,
  stoolEntriesOn,
  timelineRowsFor,
  usualFoodsAtMeal,
  valuesForDate,
  workoutEntriesOn,
} from "@/components/log/logDerived";
import { bandLabelForValue } from "@/taxonomy/inputKinds";
import { useData } from "@/lib/DataContext";
import { useCareLog } from "@/lib/useCareLog";
import { useVisibleDomains, type TrackedDomain } from "@/lib/visibleDomains";
import { useAuth } from "@/lib/supabase/AuthContext";
import {
  incrementDailyLogAndSync,
  putItemAndSync,
  putWorkoutLogAndSync,
  toggleDailyLogAndSync,
  updateLogTimeAndSync,
  decrementDailyLogAndSync,
  decrementDailyLogForMealAndSync,
  savePaperLogAndSync,
} from "@/lib/supabase/sync";
import {
  buildLogCandidates,
  combineDateAndTime,
  dayTimelineEntries,
  decideChipTapAction,
  autoLogTime,
  defaultLogTimeValue,
  loggedCountsForDate,
  type LogCandidate,
  type TimelineEntry,
} from "@/lib/logCandidates";
import { buildCanonicalEvents } from "@/lib/canonical/buildCanonicalEvents";
import { createTimeOrderedId } from "@/lib/sortableId";
import { ensureCategoryId } from "@/lib/categoryResolution";
import { categoryComparator } from "@/lib/categoryOrder";
import { hiddenPicksForMonth, seasonalPicksForMonth, weeklyCategoryPriority } from "@/lib/aggregations/seasonal";
import { useHiddenSeasonalPicks } from "@/lib/useHiddenSeasonalPicks";
import { addDaysToDate } from "@/lib/aggregations/common";
import { normalizeName, titleCaseFallback } from "@/taxonomy/normalizeName";
import { TYPE_ACCENT, colorForCategorySlot, type ItemType } from "@/taxonomy/categories";
import { CategoryCards } from "@/components/log/CategoryBrowser";
import { lookupFoodCategory } from "@/taxonomy/classify";
import { StoolTab } from "@/components/log/StoolTab";
import { lastStoolOnOrBefore } from "@/components/log/stoolText";
import { useStoolOptions } from "@/lib/useStoolOptions";
import { WorkoutTab, type NewWorkoutEntry } from "@/components/log/WorkoutTab";
import { WorkoutPlanView } from "@/components/log/WorkoutPlanView";
import { useWorkoutPlans } from "@/lib/useWorkoutPlans";
import { planCoversDate } from "@/lib/workoutPlans";
import { Segmented } from "@/components/ui/Segmented";
import { CycleTab } from "@/components/log/CycleTab";
import { CoffeeTab, type CoffeeLogSubmission } from "@/components/log/CoffeeTab";
import { HomeMonthStepper, HomeTab } from "@/components/log/HomeTab";
import { PrintSheetsSheet } from "@/components/log/PrintSheetsSheet";
import { IsolatedSymptoms } from "@/components/log/IsolatedSymptoms";
import { useSupplementPaperDays, useSupplementTracking } from "@/lib/useSupplementPaper";
import { PaperPeriodStepper, SupplementPaperLog } from "@/components/log/SupplementPaperLog";
import { periodContaining, type PaperPeriod } from "@/lib/aggregations/paperLog";
import { useHomeTasks } from "@/lib/useHomeTasks";
import { useCoffee } from "@/lib/useCoffee";
import { useCoffeeOptions } from "@/lib/useCoffeeOptions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PlusIcon } from "@/components/ui/icons";
import { keepFieldFocus } from "@/components/ui/SearchField";
import { useRecipes } from "@/lib/useRecipes";
import { RecipesSheet, type RecipeDraft } from "@/components/recipes/Recipes";
import type { Recipe } from "@/lib/supabase/recipes";
import { CustomIcon, customColorValue, defaultCategoryIcon } from "@/components/ui/customIcons";
import { useMeals } from "@/lib/useMeals";
import { useFoodProducts } from "@/lib/useFoodProducts";
import type { FoodProduct } from "@/lib/supabase/foodProducts";
import type { NewProductDraft } from "@/components/log/ProductForm";
import { AddFromSearchRow, AddItemSheets } from "@/components/log/AddItemSheets";
import { useAddItem, type NewItemDraft } from "@/components/log/useAddItem";
import { TimeField } from "@/components/ui/TimeField";
import { ErrorState } from "@/components/ui/EmptyState";
import { usePreferences } from "@/lib/usePreferences";
import { settingsHref } from "@/components/manage/ManageSection";
import { useAppleHealthLogId } from "@/lib/appleHealth";
import {
  workoutUnitLabel,
  defaultWorkoutUnitForCategory,
  type RawLog,
  type RawItem,
  type RawWorkoutLog,
  type WorkoutUnit,
} from "@/lib/types";

/** Every Log section, each dropping out when hidden from Settings. Timeline
 * has no `domain`: it reads back over the others, so it always shows. */
const ALL_LOG_TABS: { id: LogTab; label: string; domain?: TrackedDomain }[] = [
  ...TABS.map((t) => ({ id: t.type as LogTab, label: t.label, domain: t.type })),
  { id: "stool", label: "Stool", domain: "stool" },
  { id: "workout", label: "Workout", domain: "workout" },
  { id: "cycle", label: "Cycle", domain: "cycle" },
  { id: "coffee", label: "Coffee", domain: "coffee" },
  { id: "home", label: "Home", domain: "home" },
  { id: "paper", label: "Paper entry", domain: "supplement" },
  { id: "timeline", label: "Timeline" },
];

/** The sections whose items are tapped on the day screen. */
const TRACKERS = ["outcome", "supplement", "habit"] as const;
type TrackerType = (typeof TRACKERS)[number];
const isTracker = (tab: LogTab): tab is TrackerType => (TRACKERS as readonly LogTab[]).includes(tab);
/** "7 logged", "4 taken", "3 done". */
const SCREEN_ACCENT: Record<string, string> = { workout: WORKOUT_ACCENT, home: HOME_ACCENT, food: TYPE_ACCENT.food, coffee: COFFEE_ACCENT };

const LOGGED_WORD: Record<TrackerType, string> = { outcome: "logged", supplement: "taken", habit: "done" };

export default function LogPage() {
  const { refresh, isDemoData, status, events } = useData();
  const { isVisible, domainOrder } = useVisibleDomains();
  const { prefs } = usePreferences();
  const { openPanel } = useAuth();
  const layout = useLogLayout();
  const checkIns = useCheckIns();
  const { offer: undoOffer, show: offerUndo, dismiss: dismissUndo } = useUndoOffer();
  // Observation-type care-log entries (Health → Visits) — surfaced on
  // the Symptoms tab as one-offs that aren't tracked day to day.
  const careLog = useCareLog();
  const stoolOptions = useStoolOptions();
  const coffee = useCoffee();
  const coffeeOptions = useCoffeeOptions();
  const meals = useMeals();
  const foodProducts = useFoodProducts();
  const today = useToday();
  const home = useHomeTasks();
  const supplementTracking = useSupplementTracking();
  const paperDays = useSupplementPaperDays();
  // Paper log enters a week or month at once; it opens on this month.
  const [paperPeriod, setPaperPeriod] = useState<PaperPeriod | null>(null);
  const shownPaperPeriod = paperPeriod ?? periodContaining("month", today);
  // Home counts by month; it follows the calendar until one is picked.
  const [homeMonthChoice, setHomeMonth] = useState<string | null>(null);
  const homeMonth = homeMonthChoice ?? today.slice(0, 7);
  // Filters the category grid below by name — cleared on tab switch since
  // each tab's items are a different set (see selectTab).
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  // The section a searched name is being added to.
  const [addTo, setAddTo] = useState<TrackerType | null>(null);
  // Food's meal or Supplements' time-of-day tag, depending on which of the
  // two countable tabs is active — reset to a fresh time-of-day guess in
  // selectTab whenever you switch between them, since a value from one set
  // ("Lunch") isn't meaningful in the other.
  const [meal, setMeal] = useState<string>(defaultMealForTime);
  const { tab, tabRef, date, setDate, selectTab, backToList, openSection } = useLogNavigation({
    today,
    status,
    isVisible,
    // A section's search starts empty; Food re-picks the meal for the time of day.
    onSelect: (t) => {
      setSearch("");
      setSearchOpen(false);
      setAddTo(null);
      if (t === "food") setMeal(defaultMealForTime());
    },
  });
  // Supplements kept on paper are entered by the week or month.
  const paperSupplements = tab === "paper" || (tab === "supplement" && supplementTracking.method === "paper");
  const isDay = tab === "summary" || (isDaySection(tab) && !paperSupplements && layout !== "phone");
  // A time picked by hand for taps — lets you log at 9pm something you
  // actually did at 10am. Kept (not reset after each tap) while the day,
  // section and meal stay the same; otherwise `logTime` below falls back
  // to "now" or the meal's usual time.
  const [pickedTime, setPickedTime] = useState<{ key: string; time: string } | null>(null);
  // Target of Food's "Copy to…" sheet — null while it's closed.
  const [copyTarget, setCopyTarget] = useState<{ meal: string; date: string } | null>(null);
  // Workout's own copy of the same idea as `logTime` above — it renders
  // outside the shared `tabConfig`-gated block (see the render below), same
  // as Stool's own `loggedAtTime` draft field.
  const [workoutTime, setWorkoutTime] = useState(() => defaultLogTimeValue());
  // Workout's Log / Plan switch — null until the user picks one, which
  // opens on Plan whenever an active plan covers the day being viewed.
  const [workoutModeChoice, setWorkoutModeChoice] = useState<"log" | "plan" | null>(null);
  // After a long break the meal and workout time are re-picked for the time of day.
  const [, setResumedAt] = useState(0);
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt !== null && Date.now() - hiddenAt >= 30 * 60_000) {
        if (tabRef.current === "food") setMeal(defaultMealForTime());
        setWorkoutTime(defaultLogTimeValue());
      }
      hiddenAt = null;
      // Re-render so a tap's "now" is the current time, not when the app was left.
      setResumedAt(Date.now());
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [tabRef]);
  const workoutPlans = useWorkoutPlans();
  const { data: effective, ready: dataReady, error: dataError, refreshAfterWrite } = useLogSnapshot({ isDemoData, status, events, refresh });
  // A failed write is reported by `runPending`; the day is re-read so whatever part of it saved shows.
  const { pendingKeys, isPending, isBusy, run: runPending } = usePendingWrites({ onFailure: refreshAfterWrite });
  // The category open in Food's browser.
  const [foodCategory, setFoodCategory] = useState("");
  const [confirmingDeleteKeys, setConfirmingDeleteKeys] = useState<Set<string>>(new Set());
  // A timeline entry deleted from its long-press / right-click menu.
  const [menuDeleteEntry, setMenuDeleteEntry] = useState<TimelineEntry | null>(null);
  // Which timeline entry has its editable detail sheet open —
  // the row itself is a compact, fixed-height tap target (Apple's own
  // Calendar/Reminders keep list rows uniform height and push editing into
  // a detail view instead of expanding a row in place). Keyed rather than
  // holding the entry object itself, so an edit made inside the sheet (new
  // time, new meal tag, ...) is reflected immediately instead of showing
  // the stale value the sheet was opened with.
  const [detailKey, setDetailKey] = useState<string | null>(null);
  // A timed/counted workout logged again on a day that already has it —
  // asks before adding the new value onto the existing entry.
  const [workoutMerge, setWorkoutMerge] = useState<{ existing: RawWorkoutLog; value: number; unit: WorkoutUnit } | null>(null);
  // The timeline shows each meal's foods as one row; this is the meal
  // whose food list sheet is open (a food's own sheet opens on top of it).
  const [mealSheetTag, setMealSheetTag] = useState<string | null>(null);
  const recipes = useRecipes();
  // Open Recipes sheet; `recipeId` opens straight onto that recipe, `seed` onto a new one.
  const [printOpen, setPrintOpen] = useState(false);
  const [recipesOpen, setRecipesOpen] = useState<{ recipeId?: string; seed?: Partial<RecipeDraft> } | null>(null);


  const candidates = useMemo(() => buildLogCandidates(effective.items, effective.logs), [effective]);

  const counts = useMemo(() => loggedCountsForDate(effective.logs, date), [effective, date]);

  const tabConfig = TABS.find((t) => t.type === (addTo ?? tab));
  const router = useRouter();
  const sectionLinks = SECTION_LINKS[tab];
  const sectionMenu: MoreMenuItem[] =
    isDaySection(tab) || tab === "summary"
      ? []
      : [
          ...(tab === "home" && home.me ? [{ label: "Print sheets", onClick: () => setPrintOpen(true) }] : []),
          ...(sectionLinks?.manage && !isDemoData ? [{ label: tab === "home" ? "Manage tasks" : "Manage items", onClick: () => router.push(settingsHref(sectionLinks.manage!)) }] : []),
          ...(sectionLinks?.trends && !sectionLinks.trendsLabel ? [{ label: "Show trends", onClick: () => router.push(`/analytics/#${sectionLinks.trends}`) }] : []),
        ];

  const logTimeKey = `${date}|${tab}|${meal}`;
  const logTime =
    pickedTime?.key === logTimeKey
      ? pickedTime.time
      : autoLogTime({
          date,
          today,
          slot: tabConfig?.countable ? meal : null,
          currentSlot: tab === "food" ? defaultMealForTime() : null,
          slotTimes: prefs.slotTimes,
        });
  function setLogTime(time: string) {
    setPickedTime({ key: logTimeKey, time });
  }
  const taps = useTrackerTaps({
    logs: effective.logs,
    date,
    time: logTime,
    readOnly: isDemoData,
    onSignIn: openPanel,
    isBusy,
    run: runPending,
    afterWrite: refreshAfterWrite,
    offerUndo,
    dismissUndo,
  });

  const isolatedObservations = useMemo(
    () => careLog.data.filter((e) => e.kind === "observation"),
    [careLog.data],
  );

  const shownSections = useMemo(() => ALL_LOG_TABS.filter((t) => !t.domain || isVisible(t.domain)), [isVisible]);
  // The account's own order (Settings → Visible sections) once it has set one.
  const daySections = useMemo(() => {
    const shown = DAY_SECTIONS.filter((id) => isVisible(id));
    return prefs.orders?.domains ? shown.sort((a, b) => domainOrder.indexOf(a) - domainOrder.indexOf(b)) : shown;
  }, [isVisible, domainOrder, prefs.orders]);

  // For the Food tab specifically, a chip's checkmark reflects whether it
  // was logged for the *currently selected meal*, not the whole day — so
  // switching from Breakfast to Lunch shows everything unticked again and
  // milk can be logged separately for breakfast, lunch, and dinner instead
  // of one tap toggling a single day-wide entry.
  const mealCounts = useMemo(
    () => (tabConfig?.countable ? loggedCountsForDate(effective.logs, date, meal) : counts),
    [effective, date, meal, tabConfig?.countable, counts],
  );

  // For duration-kind items (currently just Sleep duration): the actual
  // logged value for the day, keyed by item identity — a plain tap count
  // doesn't mean anything for these, only the value does.
  const durationValueForDate = useMemo(() => valuesForDate(effective.logs, date), [effective, date]);

  const tabCandidates = useMemo(() => candidates.filter((c) => c.itemType === tab), [candidates, tab]);

  // The foods logged most at the selected meal, topped up with the overall
  // favourites — the Food strip's first tab, so the common case is one tap,
  // not a scroll. Hidden until there's a real pattern to show.
  const frequentFoods = useMemo(
    () => (tab === "food" ? usualFoodsAtMeal(candidates, effective.logs, meal, date) : []),
    [candidates, effective.logs, meal, tab, date],
  );

  const productNameById = useMemo(() => new Map(foodProducts.data.map((p) => [p.id, p.name])), [foodProducts.data]);

  const stoolEntriesForDate = useMemo(() => stoolEntriesOn(effective.stoolLogs, date), [effective, date]);

  const lastStool = useMemo(() => lastStoolOnOrBefore(effective.stoolLogs, date), [effective, date]);

  const workoutEntriesForDate = useMemo(() => workoutEntriesOn(effective.workoutLogs, date), [effective, date]);

  const workoutLastWeights = useMemo(() => lastWeightByExercise(effective.workoutLogs), [effective]);

  // The order the user arranged this tab's categories in Settings.
  const compareCategory = useMemo(
    () => (tabConfig ? categoryComparator(effective.categories, tabConfig.type) : (a: string, b: string) => a.localeCompare(b)),
    [effective.categories, tabConfig],
  );
  // In the order the user arranged them, so a new item defaults to the first one shown.
  const categoryNamesForTab = useMemo(
    () => (tabConfig ? categoryNamesFor(effective.categories, tabConfig.type) : []),
    [effective.categories, tabConfig],
  );

  // Food's list whatever the tab: seasonal picks and catalog quick-logs are food-only.
  const foodCategoryNames = useMemo(() => categoryNamesFor(effective.categories, "food"), [effective.categories]);

  const groupedByCategory = useMemo(
    () =>
      tab === "food"
        ? groupByCategory({
            candidates: tabCandidates,
            items: effective.items,
            withCatalog: true,
            search,
            categoryNames: categoryNamesForTab,
            compareCategory,
          })
        : [],
    [tabCandidates, tab, categoryNamesForTab, effective.items, search, compareCategory],
  );

  // Symptoms, Supplements and Habits, narrowed by the search.
  const trackerGroups = useMemo(() => {
    const groupsOf = (type: TrackerType) =>
      groupByCategory({
        candidates: candidates.filter((c) => c.itemType === type),
        items: effective.items,
        withCatalog: false,
        search: tab === "food" ? "" : search,
        categoryNames: categoryNamesFor(effective.categories, type),
        compareCategory: categoryComparator(effective.categories, type),
      });
    return { outcome: groupsOf("outcome"), supplement: groupsOf("supplement"), habit: groupsOf("habit") };
  }, [candidates, effective.items, effective.categories, search, tab]);

  const dayTimeline = useMemo(
    () => dayTimelineEntries(effective.items, effective.logs, effective.diary, date, paperDays.byItem),
    [effective, date, paperDays.byItem],
  );

  // The icon/colour a category was given in Settings, keyed `type:name`.
  // Used to tint a category header (and show its glyph) only where one is
  // actually set — everything else keeps its built-in look.
  const categoryAppearance = useMemo(() => {
    const map = new Map<string, { icon: string | null; color: string | null }>();
    for (const c of effective.categories) map.set(`${c.itemType}:${normalizeName(c.name)}`, { icon: c.icon, color: c.color });
    return map;
  }, [effective.categories]);
  const categoryChrome = useCallback(
    (itemType: ItemType, name: string): { color: string | null; iconKey: string | null } => {
      const a = categoryAppearance.get(`${itemType}:${normalizeName(name)}`);
      return { color: a?.color ? customColorValue(a.color) : null, iconKey: a?.icon ?? null };
    },
    [categoryAppearance],
  );

  // Every workout item, archived included, so older timeline entries and
  // notes still resolve by name.
  const workoutItems = useMemo(() => effective.items.filter((i) => i.itemType === "workout"), [effective.items]);
  const workoutItemIdByName = useMemo(
    () => new Map(workoutItems.map((i) => [normalizeName(i.rawName), i.identity])),
    [workoutItems],
  );
  const workoutItemById = useMemo(() => new Map(workoutItems.map((i) => [i.identity, i])), [workoutItems]);

  const workoutGroupedByCategory = useMemo(
    () => groupWorkoutItems(workoutItems, effective.categories, (category) => categoryChrome("workout", category)),
    [workoutItems, effective.categories, categoryChrome],
  );

  const combinedTimeline = useMemo(
    () =>
      mergeDayTimeline({
        dayTimeline,
        stoolEntries: stoolEntriesForDate,
        workoutEntries: workoutEntriesForDate,
        diary: effective.diary,
        date,
        workoutItemIdByName,
        workoutItemById,
      }),
    [dayTimeline, stoolEntriesForDate, workoutEntriesForDate, workoutItemIdByName, workoutItemById, effective.diary, date],
  );

  // The timeline opens an entry's editable detail in a sheet
  // rather than expanding its row — see `detailKey`'s own comment.
  const detailEntry = combinedTimeline.find((e) => e.key === detailKey) ?? null;
  const detailHealthId = useAppleHealthLogId(detailEntry?.itemIdentity ?? "", detailEntry?.itemType === "workout" ? date : undefined);

  // The timeline with each meal's foods folded into one row at the time of
  // that meal's latest entry; the row opens a sheet listing the foods.
  // Coffee cups join it by time and open the Coffee section.
  const coffeeShown = isVisible("coffee");
  const timelineRows = useMemo(
    () => timelineRowsFor(combinedTimeline, coffeeShown ? { items: coffee.items.data, logs: coffee.logs.data, date } : null),
    [combinedTimeline, coffeeShown, coffee.items.data, coffee.logs.data, date],
  );
  const mealSheetEntries = mealSheetTag ? (timelineRows.find((r) => r.kind === "meal" && r.mealTag === mealSheetTag) as { entries: TimelineEntry[] } | undefined)?.entries ?? null : null;
  /** Opens a new recipe filled in from a logged meal's foods, rating and note. */
  function saveMealAsRecipe(mealTag: string, itemIds: string[]) {
    const note = meals.noteFor(date, mealTag).trim();
    setRecipesOpen({
      seed: {
        name: note.split("\n")[0].slice(0, 80),
        mealTag,
        rating: meals.ratingFor(date, mealTag),
        ingredients: Array.from(new Set(itemIds)).map((itemId) => ({ itemId, amount: null, unit: null })),
      },
    });
  }

  // Logged all at once, a meal's foods share one time — shown once then.
  const mealSheetSharedTime = mealSheetEntries?.every((e) => e.time === mealSheetEntries[0].time) ? mealSheetEntries[0].time : null;
  // Close the meal sheet once its last food is gone, or on another day.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (mealSheetTag && !mealSheetEntries && !detailKey) setMealSheetTag(null);
  }, [mealSheetTag, mealSheetEntries, detailKey]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMealSheetTag(null);
  }, [date]);

  // Unfiltered canonical events (no archived-item or date-range filtering,
  // unlike the dashboards' DataContext) so "weeks since last eaten" stays
  // accurate even for something that went quiet long enough to be archived
  // from the regular dashboards.
  const seasonalCanonical = useMemo(() => buildCanonicalEvents(effective.items, effective.logs, []), [effective]);

  const { month: currentMonth, short: monthShort } = useMemo(() => seasonalMonth(today), [today]);
  const { hidden: hiddenSeasonalPicks, hide: hideSeasonalPick, unhide: unhideSeasonalPick } = useHiddenSeasonalPicks();
  const seasonalPicks = useMemo(
    () => seasonalPicksForMonth(seasonalCanonical, currentMonth, today, hiddenSeasonalPicks),
    [seasonalCanonical, currentMonth, today, hiddenSeasonalPicks],
  );
  // Ranked by neglect for the underlying priority logic, but shown A–Z —
  // scanning a long chip row is easier alphabetically than by a number
  // most people won't stop to read anyway.
  const seasonalPicksSorted = useMemo(
    () => [...seasonalPicks].sort((a, b) => a.item.localeCompare(b.item)),
    [seasonalPicks],
  );
  const hiddenThisMonth = useMemo(
    () => hiddenPicksForMonth(currentMonth, hiddenSeasonalPicks),
    [currentMonth, hiddenSeasonalPicks],
  );
  const [hiddenPicksOpen, setHiddenPicksOpen] = useState(false);
  const weeklyPriority = useMemo(
    () => weeklyCategoryPriority(seasonalCanonical, today),
    [seasonalCanonical, today],
  );
  const leastTrackedCategory = weeklyPriority[0] ?? null;

  function toggleConfirmDelete(key: string) {
    setConfirmingDeleteKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const entryWrites = useEntryWrites({
    date,
    readOnly: isDemoData,
    stoolLogs: effective.stoolLogs,
    workoutLogs: effective.workoutLogs,
    periodLogs: effective.periodLogs,
    run: runPending,
    afterWrite: refreshAfterWrite,
  });

  /** Deletes a timeline entry, closing its delete confirmation. */
  async function handleDeleteEntry(entry: TimelineEntry) {
    if (isDemoData) return;
    setConfirmingDeleteKeys((prev) => {
      if (!prev.has(entry.key)) return prev;
      const next = new Set(prev);
      next.delete(entry.key);
      return next;
    });
    await entryWrites.deleteEntry(entry);
  }

  /** Applies the currently-selected Time (see `logTime` state) to a
   * just-created/updated log, so a tap actually gets timestamped as
   * whatever time was picked rather than always "right now" — same idea
   * as Stool's own time field, just applied after the fact since tap-to-
   * log has no separate "commit" step to attach a time to up front. A
   * no-op when there's nothing to correct (a decrement/removal, or the
   * picked time already matches). */
  async function applyLogTime(log: RawLog | null) {
    if (!log) return;
    const iso = combineDateAndTime(date, logTime);
    if (log.updatedAt !== iso) await updateLogTimeAndSync(log.identity, iso);
  }

  async function handleIncrement(candidate: LogCandidate) {
    if (isDemoData) return;
    await runPending(candidate.key, async () => {
      const log = await incrementDailyLogAndSync(candidate.itemIdentity, candidate.itemType, date, tabConfig?.countable ? meal : null);
      await applyLogTime(log);
      await refreshAfterWrite();
    });
  }

  /** Logs every ingredient of a product at once, for the current meal — one
   * `food_logs` row per ingredient (same as tapping each one individually),
   * each remembering the product so the meal box and per-ingredient chips
   * can show where it came from. Not a toggle: tapping again logs the same
   * product again, same as re-tapping any food chip. */
  async function handleLogProduct(product: FoodProduct) {
    if (isDemoData || product.ingredientItemIds.length === 0) return;
    const pendingKey = `product:${product.id}`;
    await runPending(pendingKey, async () => {
      for (const itemIdentity of product.ingredientItemIds) {
        const log = await incrementDailyLogAndSync(itemIdentity, "food", date, meal, product.id);
        await applyLogTime(log);
      }
      await refreshAfterWrite();
    });
  }

  /** Logs a recipe's foods for the current meal, skipping any already
   * logged there so logging it twice never doubles the meal. */
  async function handleLogRecipe(recipe: Recipe): Promise<boolean> {
    if (isDemoData) return false;
    if (recipe.ingredients.length === 0) return true;
    return runPending(`recipe:${recipe.id}`, async () => {
      const existing = loggedCountsForDate(effective.logs, date, meal);
      for (const ing of recipe.ingredients) {
        if (existing.has(ing.itemId)) continue;
        const log = await incrementDailyLogAndSync(ing.itemId, "food", date, meal, null);
        await applyLogTime(log);
      }
      await refreshAfterWrite();
    });
  }

  /** Logs everything in the selected meal again under another meal/day,
   * skipping items already logged there, then jumps to the copy. */
  async function handleCopyMeal(target: { meal: string; date: string }) {
    if (isDemoData) return;
    await runPending("__copy-meal__", async () => {
      const existing = loggedCountsForDate(effective.logs, target.date, target.meal);
      const seen = new Set<string>();
      const iso = combineDateAndTime(
        target.date,
        autoLogTime({ date: target.date, today, slot: target.meal, currentSlot: defaultMealForTime(), slotTimes: prefs.slotTimes }),
      );
      for (const l of effective.logs) {
        if (l.itemType !== "food" || l.date !== date || (l.value ?? 0) <= 0) continue;
        if (l.mealTag !== meal && l.mealTag != null) continue;
        if (seen.has(l.itemIdentity) || existing.has(l.itemIdentity)) continue;
        seen.add(l.itemIdentity);
        const log = await incrementDailyLogAndSync(l.itemIdentity, "food", target.date, target.meal, l.productId);
        if (log.updatedAt !== iso) await updateLogTimeAndSync(log.identity, iso);
      }
      await refreshAfterWrite();
      setCopyTarget(null);
      setDate(target.date);
      setMeal(target.meal);
    });
  }

  async function handleDecrement(candidate: LogCandidate) {
    if (isDemoData) return;
    await runPending(candidate.key, async () => {
      if (tabConfig?.countable) {
        await decrementDailyLogForMealAndSync(candidate.itemIdentity, date, meal);
      } else {
        await decrementDailyLogAndSync(candidate.itemIdentity, date);
      }
      await refreshAfterWrite();
    });
  }

  /** Creates a new item from the add form and logs it like a tap would. */
  async function saveNewItem({ name, category }: NewItemDraft) {
    if (!tabConfig) return;
    const categoryId = await ensureCategoryId(tabConfig.type, category);
    const item: RawItem = {
      identity: crypto.randomUUID(),
      itemType: tabConfig.type,
      rawName: name,
      category,
      categoryId,
      isArchived: false,
      createdDate: date,
      reminderTime: null,
      unit: tabConfig.type === "workout" ? defaultWorkoutUnitForCategory(category) : null,
    };
    await putItemAndSync(item);
    if (tabConfig.countable) {
      await applyLogTime(await incrementDailyLogAndSync(item.identity, item.itemType, date, meal));
    } else {
      const { added } = await toggleDailyLogAndSync(item.identity, item.itemType, date);
      await applyLogTime(added);
    }
  }

  /** A typed ingredient name -> a food item id: reuses the item already
   * tracked under that name (bringing it back if archived), otherwise
   * creates it, guessing its category from the name. */
  async function resolveFoodIngredient(name: string): Promise<string> {
    const clean = titleCaseFallback(name);
    const key = normalizeName(clean);
    const existing = effective.items.find((i) => i.itemType === "food" && normalizeName(i.rawName) === key);
    if (existing) {
      if (existing.isArchived) await putItemAndSync({ ...existing, isArchived: false });
      return existing.identity;
    }
    const category = lookupFoodCategory(clean, foodCategoryNames) ?? foodCategoryNames[0];
    const item: RawItem = {
      identity: crypto.randomUUID(),
      itemType: "food",
      rawName: clean,
      category,
      categoryId: await ensureCategoryId("food", category),
      isArchived: false,
      createdDate: date,
      reminderTime: null,
      unit: null,
    };
    await putItemAndSync(item);
    return item.identity;
  }

  /** Creates a product, resolving each ingredient name to a food item. */
  async function saveProduct(draft: NewProductDraft) {
    const ids: string[] = [];
    for (const ingredient of draft.ingredients) {
      const id = await resolveFoodIngredient(ingredient);
      if (!ids.includes(id)) ids.push(id);
    }
    return foodProducts.create({ name: draft.name, brand: draft.brand, ingredientItemIds: ids });
  }

  /** Shared by the seasonal-picks and Poland-catalog quick-log flows:
   * matching an existing item just increments it; a never-tracked food gets
   * created under the given category and logged in the same tap.
   * `pendingKey` is caller-supplied so each surface's own busy check (keyed
   * differently — see handleQuickLogSeasonal/Catalog) lines up. */
  async function createAndLogNewFood(itemName: string, pendingKey: string, category: string) {
    if (isDemoData) return;
    const norm = normalizeName(itemName);
    const existing = candidates.find((c) => c.itemType === "food" && normalizeName(c.item) === norm);
    if (existing) {
      handleChipTap(existing);
      return;
    }

    await runPending(pendingKey, async () => {
      const categoryId = await ensureCategoryId("food", category);
      const item: RawItem = {
        identity: crypto.randomUUID(),
        itemType: "food",
        rawName: itemName,
        category,
        categoryId,
        isArchived: false,
        createdDate: date,
        reminderTime: null,
        unit: null,
      };
      await putItemAndSync(item);
      await applyLogTime(await incrementDailyLogAndSync(item.identity, "food", date, meal));
      await refreshAfterWrite();
    });
  }

  function handleQuickLogSeasonal(itemName: string) {
    if (isDemoData) return openPanel();
    setSearch("");
    const category = lookupFoodCategory(itemName, foodCategoryNames) ?? foodCategoryNames[0];
    return createAndLogNewFood(itemName, `seasonal:${normalizeName(itemName)}`, category);
  }

  /** Poland-catalog chips already know their own category (see
   * polandFoodCatalog.ts), so — unlike the seasonal-picks flow — this never
   * needs to guess one from the name. */
  function handleQuickLogCatalog(c: LogCandidate) {
    return createAndLogNewFood(c.item, c.key, c.category);
  }

  /** A food is logged once per meal, so the same item can be tapped again
   * under Breakfast, Lunch and Dinner; tapping one already logged for the
   * selected meal removes just that meal's entry. A catalog-only chip
   * (itemIdentity "", see groupedByCategory) creates the item first. */
  function handleChipTap(c: LogCandidate) {
    // Example data can't be logged to; a tap offers sign-in instead of doing nothing.
    if (isDemoData) return openPanel();
    haptic();
    setSearch("");
    const action = decideChipTapAction(c, mealCounts.get(c.key) ?? 0, Boolean(tabConfig?.countable));
    switch (action) {
      case "create":
        void handleQuickLogCatalog(c);
        break;
      case "increment":
        void handleIncrement(c);
        break;
      case "decrement":
        void handleDecrement(c);
        break;
      case "toggle":
        break;
    }
  }

  async function handleSaveCoffeeLog(itemId: string, submission: CoffeeLogSubmission) {
    haptic();
    await coffee.logs.add({ ...submission, itemId, date });
  }

  async function handleUpdateCoffeeLog(id: string, itemId: string, submission: CoffeeLogSubmission) {
    await coffee.logs.edit(id, { ...submission, itemId, date });
  }

  const workoutMode = workoutModeChoice ?? (workoutPlans.plans.some((p) => p.isActive && planCoversDate(p, date)) ? "plan" : "log");

  async function handleSaveWorkoutEntry(entry: NewWorkoutEntry) {
    if (isDemoData) return openPanel();
    // Strength sets stay separate; minutes, hours and reps add up into the
    // day's one entry for that exercise.
    const unit: WorkoutUnit = workoutItemById.get(workoutItemIdByName.get(normalizeName(entry.exercise)) ?? "")?.unit ?? "kg";
    const existing = unit === "kg" ? undefined : workoutEntriesForDate.find((g) => g.exercise === entry.exercise);
    if (existing) {
      setWorkoutMerge({ existing, value: Number(entry.weightKg), unit });
      return;
    }
    haptic();
    const log: RawWorkoutLog = {
      id: createTimeOrderedId(),
      date,
      exercise: entry.exercise,
      weightKg: Number(entry.weightKg),
      updatedAt: new Date(combineDateAndTime(date, entry.time)).getTime(),
    };
    await putWorkoutLogAndSync(log);
    await refreshAfterWrite();
  }

  async function handleConfirmWorkoutMerge() {
    if (!workoutMerge) return;
    const { existing, value } = workoutMerge;
    haptic();
    await runPending(existing.id, async () => {
      await putWorkoutLogAndSync({ ...existing, weightKg: Math.round((existing.weightKg + value) * 100) / 100 });
      await refreshAfterWrite();
      setWorkoutMerge(null);
    });
  }

  /** A timeline row's long-press / right-click menu. */
  function timelineMenuItems(entry: TimelineEntry): MoreMenuItem[] {
    const trends = SECTION_LINKS[entry.itemType as LogTab]?.trends;
    return [
      { label: "Edit", onClick: () => setDetailKey(entry.key) },
      ...(trends ? [{ label: "Show trends", onClick: () => router.push(`/analytics/#${trends}`) }] : []),
      ...(!isDemoData ? [{ label: "Delete", destructive: true, separated: true, onClick: () => setMenuDeleteEntry(entry) }] : []),
    ];
  }

  /** A category's icon — its own from Settings, else the built-in default
   * for that name (or the tab's fallback). The phone rail shows it from `sm` up. */
  function railIcon(type: ItemType, category: string) {
    const chrome = categoryChrome(type, category);
    return <CustomIcon icon={chrome.iconKey ?? defaultCategoryIcon(type, category)} size={14} />;
  }

  /** The grouped category card every Log tab shares for search results and
   * single-category tabs. */
  function renderCategoryCards(groups: { category: string; items: LogCandidate[] }[], renderItem: (c: LogCandidate) => ReactNode) {
    if (!tabConfig) return null;
    const type = tabConfig.type;
    return (
      <CategoryCards
        groups={groups}
        appearance={(category) => {
          const chrome = categoryChrome(type, category);
          return { color: chrome.color ?? colorForCategorySlot(category), icon: chrome.iconKey ?? defaultCategoryIcon(type, category) };
        }}
        renderItem={renderItem}
      />
    );
  }

  // The Time field is neutral while it reads roughly "now", and only picks
  // up a tinted border once it's been set to a different day or a time more
  // than a few minutes off — a quiet "you're logging this for earlier",
  // not a permanent focal point.
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const [logHrs, logMins] = logTime.split(":").map(Number);
  const timeIsExplicit = date !== today || Math.abs((logHrs || 0) * 60 + (logMins || 0) - nowMinutes) > 5;

  const searchQuery = search.trim();
  const activeProducts = foodProducts.data.filter((p) => !p.isArchived);
  const matchingProducts = tab === "food" && searchQuery ? activeProducts.filter((p) => `${p.name} ${p.brand ?? ""}`.toLowerCase().includes(searchQuery.toLowerCase())) : activeProducts;
  function tapTracker(c: LogCandidate) {
    if (c.itemType === "outcome") taps.cycleSymptom(c);
    else if (c.itemType === "supplement") taps.cycleDose(c);
    else taps.toggle(c);
  }
  const addItem = useAddItem({
    tab: tabConfig ?? null,
    query: searchQuery,
    candidates,
    items: effective.items,
    categoryNames: categoryNamesForTab,
    listed: tab === "food" ? groupedByCategory : TRACKERS.flatMap((t) => trackerGroups[t]),
    products: activeProducts,
    readOnly: isDemoData,
    run: runPending,
    afterWrite: refreshAfterWrite,
    onSignIn: openPanel,
    onLogExisting: async (c) => {
      if (tabConfig?.countable) await handleIncrement(c);
      // Already logged that day: a tap would clear or raise it instead.
      else if (!counts.get(c.itemIdentity)) tapTracker(c);
    },
    saveItem: saveNewItem,
    saveProduct,
    onProductSaved: async (created) => {
      setSearch("");
      await refreshAfterWrite();
      if (created) await handleLogProduct(created);
    },
    unarchive: (item) => putItemAndSync({ ...item, isArchived: false }),
  });
  const addRow = <AddFromSearchRow flow={addItem} readOnly={isDemoData} />;

  const seasonalLoggedForMeal = new Set(
    candidates.filter((c) => c.itemType === "food" && (mealCounts.get(c.key) ?? 0) > 0).map((c) => normalizeName(c.item)),
  );

  const summaries: SectionSummary[] = daySections.map((id) => {
    const label = ALL_LOG_TABS.find((t) => t.id === id)!.label;
    if (id === "cycle") return { id, label, accent: CYCLE_ACCENT, ...cycleSummary(effective.periodLogs, date) };
    const logged = loggedItemsOn({
      items: effective.items,
      logs: effective.logs,
      date,
      itemType: id,
      categoryNames: categoryNamesFor(effective.categories, id),
      shown: taps.display,
    });
    return {
      id,
      label,
      accent: TYPE_ACCENT[id],
      figure: logged.length > 0 ? `${logged.length} ${LOGGED_WORD[id]}` : null,
      text: "None logged",
      items: logged.map((i) => {
        const band = id === "habit" ? bandLabelForValue(i.name, i.value) : null;
        return band ? { ...i, name: `${i.name} ${band}` } : i;
      }),
      hint: id === "outcome" ? `${layout === "desktop" ? "Click" : "Tap"} a symptom to set level 1, 2 or 3` : undefined,
    };
  });

  const checkIn = checkIns.forDate(date);
  const openDaySection = isDaySection(tab) && !paperSupplements ? tab : null;
  const phoneTracker = layout === "phone" && isTracker(tab) && !paperSupplements ? tab : null;
  // The day searches all three lists; a phone's open section only its own.
  const searchedTypes: TrackerType[] = phoneTracker ? [phoneTracker] : daySections.filter(isTracker);
  const searching = searchQuery !== "" && (isDay || phoneTracker !== null);

  const go = (id: LogTab) => (layout === "phone" ? openSection(id) : selectTab(id));
  const screenLink = (id: LogTab): LogScreenLink[] => {
    const section = shownSections.find((t) => t.id === id);
    return section ? [{ id, label: section.label, active: id === "paper" ? paperSupplements : tab === id, onOpen: () => go(id) }] : [];
  };
  const mainScreens: LogScreenLink[] = [...screenLink("workout"), { id: "journal", label: "Journal", href: "/personal/", onOpen: () => router.push("/personal/") }, ...screenLink("paper"), ...screenLink("timeline")];
  const moreScreens: LogScreenLink[] = [...screenLink("home"), ...screenLink("food"), ...screenLink("coffee")];

  const trendsLink = (id: LogTab) => {
    const links = SECTION_LINKS[id];
    return links?.trends && links.trendsLabel ? { href: `/analytics/#${links.trends}`, label: links.trendsLabel } : undefined;
  };

  function renderTracker(type: TrackerType) {
    return (
      <TrackerList
        type={type}
        accent={TYPE_ACCENT[type]}
        groups={trackerGroups[type]}
        loggedCount={(c) => counts.get(c.itemIdentity) ?? 0}
        symptomLevel={taps.levelOf}
        doseCount={taps.dosesOf}
        measureValue={(id) => durationValueForDate.get(id)}
        isPending={isPending}
        onToggle={taps.toggle}
        onCycleSymptom={taps.cycleSymptom}
        onCycleDose={taps.cycleDose}
        onSetBand={taps.setBand}
        onSetDuration={taps.setDuration}
      />
    );
  }

  /** What the search finds, section by section, then the offer to add a name that isn't tracked. */
  function renderSearch() {
    return (
      <div className="flex flex-col gap-4">
        {searchedTypes
          .filter((type) => trackerGroups[type].length > 0)
          .map((type) => (
            <section key={type} aria-label={TABS.find((t) => t.type === type)!.label} className={layout === "tablet" ? "" : "grouped-card px-3.5 py-2.5 lg:px-5"} style={{ "--log-accent": TYPE_ACCENT[type] } as CSSProperties}>
              {!phoneTracker && (
                <h2 className="mb-1.5 flex items-center gap-3 text-base font-semibold">
                  <SectionIcon id={type} accent={TYPE_ACCENT[type]} />
                  {TABS.find((t) => t.type === type)!.label}
                </h2>
              )}
              {renderTracker(type)}
            </section>
          ))}
        {addItem.offer && (
          <div className="flex flex-col">
            {searchedTypes.map((type) => (
              <button
                key={type}
                type="button"
                onMouseDown={keepFieldFocus}
                onClick={() => {
                  setAddTo(type);
                  addItem.startItem();
                }}
                className="flex min-h-11 items-center gap-2 text-left text-sm"
                style={{ color: "var(--ui-accent)" }}
              >
                <PlusIcon size={13} />
                {isDemoData ? "Sign in to add" : "Add"} “{searchQuery}” to {TABS.find((t) => t.type === type)!.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  function renderDaySection(id: DaySection) {
    if (id === "cycle") {
      return (
        <>
          <CycleTab
        periodLogs={effective.periodLogs}
        date={date}
        today={today}
        isDemoData={isDemoData}
        accent={CYCLE_ACCENT}
        onSetDay={entryWrites.setPeriodDay}
        onClearDay={entryWrites.clearPeriodDay}
        onNavigateToDate={setDate}
      />
          {layout === "desktop" && <SectionFooter trends={trendsLink("cycle")} />}
        </>
      );
    }
    const manage = SECTION_LINKS[id]?.manage;
    return (
      <>
        {trackerGroups[id].length === 0 && (
          <p className="py-2 text-sm" style={{ color: "var(--text-secondary)" }}>
            Nothing tracked here yet. Search a name to add your first {TABS.find((t) => t.type === id)!.singular}.
          </p>
        )}
        {renderTracker(id)}
        {id === "outcome" && <IsolatedSymptoms observations={isolatedObservations} today={today} />}
        <SectionFooter
          trends={layout === "desktop" ? trendsLink(id) : undefined}
          manageHref={manage && !isDemoData ? settingsHref(manage) : undefined}
          time={{ value: logTime, onChange: setLogTime, explicit: timeIsExplicit }}
        />
      </>
    );
  }

  const paneAccent = { "--log-accent": summaries.find((s) => s.id === openDaySection)?.accent } as CSSProperties;

  const checkInCard = (
    <CheckInCard
      key={`${date}|${checkIns.loading}`}
      checkIn={checkIn}
      onSave={(patch) => void checkIns.save(date, patch)}
      collapsible={layout === "phone"}
      plain={layout === "tablet"}
    />
  );

  /** A screen of its own: a phone's section, or anything but the day. */
  function renderScreen() {
    if (tab === "home") {
      return home.error ? (
        <ErrorState what="your home counts" />
      ) : home.loading || !home.me ? (
        <ListSkeleton rows={4} />
      ) : (
        <HomeTab
          tasks={home.counted}
          entries={home.entries}
          counts={home.counts}
          me={home.me}
          partner={home.partner}
          both={home.both}
          month={homeMonth}
          today={today}
          accent={HOME_ACCENT}
          onAdd={home.addEntries}
          onRemoveEntry={home.removeEntry}
        />
      );
    }
    if (tab === "coffee") {
      return coffee.error ? (
        <ErrorState what="your coffee log" />
      ) : (
      <CoffeeTab
        items={coffee.items.data}
        logs={coffee.logs.data}
        options={coffeeOptions}
        currency={coffee.currency.value}
        date={date}
        accent={COFFEE_ACCENT}
        isDemoData={isDemoData}
        onAddItem={coffee.items.add}
        onSaveLog={handleSaveCoffeeLog}
        onUpdateLog={handleUpdateCoffeeLog}
        onDeleteLog={coffee.logs.remove}
      />
      );
    }
    if (dataError) return <ErrorState what="this day's log" />;
    if (!dataReady) return <ListSkeleton rows={4} />;
    if (paperSupplements) {
      return (
        <SupplementPaperLog
          items={effective.items}
          logs={effective.logs}
          schedules={prefs.itemSchedules ?? {}}
          confirmedByItem={paperDays.byItem}
          onPaper={supplementTracking.onPaper}
          onSetOnPaper={supplementTracking.setOnPaper}
          ready={paperDays.ready}
          period={shownPaperPeriod}
          onPeriodChange={setPaperPeriod}
          today={today}
          accent={TYPE_ACCENT.supplement}
          readOnly={isDemoData}
          onSave={async (doses, days) => {
            await savePaperLogAndSync(doses, days);
            paperDays.markConfirmed(days);
            await refreshAfterWrite();
          }}
        />
      );
    }
    if (tab === "workout") {
      return (
        <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <Segmented
            value={workoutMode}
            onChange={setWorkoutModeChoice}
            accent={WORKOUT_ACCENT}
            options={[
              ["log", "Log"],
              ["plan", "Plan"],
            ]}
          />
          <span className="flex items-center gap-5">
            {layout === "desktop" && (
              <Link href={trendsLink("workout")!.href} className="hit-slop text-sm" style={{ color: "var(--ui-accent)" }}>
                {trendsLink("workout")!.label}
              </Link>
            )}
            <TimeField value={workoutTime} onChange={setWorkoutTime} />
          </span>
        </div>
        {workoutMode === "plan" ? (
          <WorkoutPlanView
            plans={workoutPlans.plans}
            itemsById={workoutItemById}
            allLogs={effective.workoutLogs}
            entries={workoutEntriesForDate}
            date={date}
            today={today}
            accent={WORKOUT_ACCENT}
            onLog={(exercise, value) => handleSaveWorkoutEntry({ exercise, weightKg: String(value), time: workoutTime })}
            onOpenEntry={setDetailKey}
            onNavigateToDate={setDate}
          />
        ) : (
          <WorkoutTab
            groups={workoutGroupedByCategory}
            entries={workoutEntriesForDate}
            lastValues={workoutLastWeights}
            accent={WORKOUT_ACCENT}
            time={workoutTime}
            onSave={handleSaveWorkoutEntry}
            onOpenEntry={setDetailKey}
          />
        )}
      </div>
      );
    }
    if (tab === "timeline") {
      return timelineRows.length > 0 ? (
        <div>
          <DayTimeline
            rows={timelineRows}
            ratingFor={(mealTag) => meals.ratingFor(date, mealTag)}
            isPending={isPending}
            menuItemsFor={timelineMenuItems}
            onOpenMeal={setMealSheetTag}
            onOpenCoffee={() => go("coffee")}
            onOpenEntry={setDetailKey}
          />
        </div>
      ) : (
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          Nothing logged on this day.
        </p>
      );
    }
    if (tab === "food") {
      return (
        <div className="flex flex-col gap-3">
          <FoodToolbar
            search={search}
            onSearchChange={setSearch}
            meal={meal}
            onMealChange={setMeal}
            logTime={logTime}
            onLogTimeChange={setLogTime}
            timeIsExplicit={timeIsExplicit}
          />
          <FoodSection
          groups={groupedByCategory}
          frequentFoods={frequentFoods}
          meal={meal}
          searching={Boolean(searchQuery)}
          activeCategory={foodCategory}
          onSelectCategory={setFoodCategory}
          categoryIcon={(category) => railIcon("food", category)}
          renderCards={renderCategoryCards}
          loggedCount={(c) => mealCounts.get(c.key) ?? 0}
          isPending={isPending}
          readOnly={isDemoData}
          onTapFood={handleChipTap}
          onSaveAsRecipe={(ids) => saveMealAsRecipe(meal, ids)}
          onCopyMeal={() => setCopyTarget({ meal: MEAL_OPTIONS.find((m) => m !== meal) ?? meal, date })}
          recipeCount={recipes.data.length}
          onOpenRecipes={() => setRecipesOpen({})}
          products={matchingProducts}
          onLogProduct={(p) => {
            setSearch("");
            void handleLogProduct(p);
          }}
          addRow={addRow}
          seasonal={{
            month: monthShort,
            picks: seasonalPicksSorted,
            hidden: hiddenThisMonth,
            priority: leastTrackedCategory,
            hiddenOpen: hiddenPicksOpen,
            onToggleHidden: () => setHiddenPicksOpen((v) => !v),
            isLogged: (item) => seasonalLoggedForMeal.has(normalizeName(item)),
            onLog: (item) => void handleQuickLogSeasonal(item),
            onHide: hideSeasonalPick,
            onUnhide: unhideSeasonalPick,
          }}
        />
        </div>
      );
    }
    return isDaySection(tab) ? renderDaySection(tab) : null;
  }

  /** The day's rows, or a placeholder while they load or can't be read. */
  function renderDay() {
    if (dataError) return <ErrorState what="this day's log" />;
    if (!dataReady) return <ListSkeleton rows={4} />;
    if (layout === "phone") {
      return (
        <>
          {isVisible("stool") && (
            <StoolTab
              entries={stoolEntriesForDate}
              options={stoolOptions}
              isDemoData={isDemoData}
              isPending={isPending}
              last={lastStool && prefs.showLastStool ? { entry: lastStool, when: formatDateLabel(lastStool.date, today) } : null}
              accent={STOOL_ACCENT}
              onSave={entryWrites.saveStoolEntry}
              onUpdate={entryWrites.updateStoolEntry}
              onDelete={entryWrites.deleteStoolEntry}
            />
          )}
          <SectionCards sections={summaries} onOpen={openSection} />
        </>
      );
    }
    return (
      <SectionAccordion
        sections={summaries}
        openId={openDaySection}
        onToggle={(id) => (id === openDaySection ? backToList() : selectTab(id))}
      >
        {openDaySection && renderDaySection(openDaySection)}
      </SectionAccordion>
    );
  }

  /** The tablet's right side: the check-in, a section or another screen under its own heading. */
  function renderPane() {
    if (searching) return renderSearch();
    if (tab === "summary") return checkInCard;
    const trends = paperSupplements ? undefined : trendsLink(tab);
    const hint = summaries.find((s) => s.id === openDaySection)?.hint;
    return (
      <>
        {(openDaySection || tab === "workout" || tab === "timeline" || tab === "food" || tab === "coffee") && (
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 className="text-base font-semibold">{shownSections.find((t) => t.id === tab)?.label}</h2>
            {trends && (
              <Link href={trends.href} className="hit-slop text-sm" style={{ color: "var(--ui-accent)" }}>
                {trends.label}
              </Link>
            )}
            {hint && (
              <p className="w-full text-sm" style={{ color: "var(--text-secondary)" }}>
                {hint}
              </p>
            )}
          </div>
        )}
        {openDaySection && dataReady && !dataError ? renderDaySection(openDaySection) : renderScreen()}
      </>
    );
  }

  const ownTitle = layout === "phone" ? tab !== "summary" : tab === "home" || paperSupplements;
  const ownScreenLabel = paperSupplements ? "Paper entry" : (shownSections.find((t) => t.id === tab)?.label ?? null);

  return (
    <div className="group/log flex flex-col gap-3" data-layout={layout}>
      <LogHeader
        layout={layout}
        isDay={layout === "phone" ? tab === "summary" : isDay}
        title={ownTitle ? ownScreenLabel : null}
        hint={tab === "outcome" ? "Tap to set level 1, 2 or 3" : undefined}
        trends={paperSupplements ? undefined : trendsLink(tab)}
        isDemoData={isDemoData}
        date={date}
        today={today}
        onPreviousDay={() => setDate((d) => addDaysToDate(d, -1))}
        onNextDay={() => setDate((d) => (d < today ? addDaysToDate(d, 1) : d))}
        onPickDate={setDate}
        periodStepper={
          tab === "home" ? (
            <HomeMonthStepper month={homeMonth} onChange={setHomeMonth} thisMonth={today.slice(0, 7)} today={today} />
          ) : paperSupplements ? (
            <PaperPeriodStepper period={shownPaperPeriod} onChange={setPaperPeriod} today={today} />
          ) : undefined
        }
        onBack={backToList}
        tabs={[{ id: "summary", label: "Day", active: isDay, onOpen: () => tab !== "summary" && backToList() }, ...mainScreens]}
        more={moreScreens}
        sectionMenu={sectionMenu}
        search={
          isDay || phoneTracker
            ? {
                open: searchOpen,
                value: search,
                onOpen: () => setSearchOpen(true),
                onChange: setSearch,
                onClose: () => {
                  setSearch("");
                  setSearchOpen(false);
                },
              }
            : null
        }
      />

      {layout === "tablet" ? (
        <div className="grid grid-cols-[232px_minmax(0,1fr)] items-start gap-4">
          <nav aria-label="Log sections" className="flex flex-col gap-3">
            <SectionColumn
              rows={[
                { id: "summary", label: "Check-in", figure: checkIns.loading ? null : `${answeredCount(checkIn)} of 3`, active: tab === "summary", onOpen: () => tab !== "summary" && backToList() },
                ...summaries.map((s) => ({
                  id: s.id,
                  label: s.label,
                  accent: s.accent,
                  figure: dataReady ? s.figure : null,
                  active: openDaySection === s.id,
                  onOpen: () => openDaySection !== s.id && selectTab(s.id),
                })),
              ]}
            />
            <SectionColumn rows={[...mainScreens, ...moreScreens].map((r) => ({ ...r, accent: SCREEN_ACCENT[r.id] }))} />
          </nav>
          <div className="grouped-card min-w-0 px-4 py-3.5" style={paneAccent}>{renderPane()}</div>
        </div>
      ) : searching ? (
        renderSearch()
      ) : isDay ? (
        <div className="flex flex-col gap-3">
          {checkInCard}
          {renderDay()}
        </div>
      ) : (
        <>
          {layout === "desktop" && (tab === "food" || tab === "coffee") && <h2 className="text-base font-semibold">{ownScreenLabel}</h2>}
          {openDaySection ? (
            <div className="grouped-card px-3.5 py-2" style={paneAccent}>
              {renderScreen()}
            </div>
          ) : (
            renderScreen()
          )}
        </>
      )}

      {tabConfig && <AddItemSheets flow={addItem} tab={tabConfig} meal={meal} isPending={isPending} />}
      <UndoToast offer={undoOffer} onDone={dismissUndo} />
      {printOpen && <PrintSheetsSheet tasks={home.tasks} sharedPages={home.sharedPages} month={homeMonth} accent={HOME_ACCENT} onClose={() => setPrintOpen(false)} />}
      {recipesOpen && (
        <RecipesSheet
          recipes={recipes}
          initialRecipeId={recipesOpen.recipeId}
          seed={recipesOpen.seed}
          accent={TYPE_ACCENT.food}
          meal={meal}
          onLog={
            isDemoData
              ? undefined
              : (r) =>
                  void handleLogRecipe(r).then((logged) => {
                    if (!logged) return;
                    setRecipesOpen(null);
                    selectTab("food");
                  })
          }
          pendingId={[...pendingKeys].find((k) => k.startsWith("recipe:"))?.slice(7) ?? null}
          onClose={() => setRecipesOpen(null)}
        />
      )}
      {workoutMerge &&
        (() => {
          const { existing, value, unit } = workoutMerge;
          const label = workoutUnitLabel(unit);
          const total = Math.round((existing.weightKg + value) * 100) / 100;
          return (
            <ConfirmDialog
              title={`${existing.exercise} is already logged`}
              message={`${existing.weightKg} ${label} so far today. Add ${value} ${label} to make ${total} ${label}?`}
              confirmLabel="Add"
              busy={isPending(existing.id)}
              onConfirm={() => void handleConfirmWorkoutMerge()}
              onClose={() => setWorkoutMerge(null)}
            />
          );
        })()}
      <LogTimelineSheets
        date={date}
        readOnly={isDemoData}
        isPending={isPending}
        onDeleteEntry={(entry) => void handleDeleteEntry(entry)}
        menuDeleteEntry={menuDeleteEntry}
        onCloseMenuDelete={() => setMenuDeleteEntry(null)}
        mealSheet={mealSheetTag && mealSheetEntries ? { tag: mealSheetTag, entries: mealSheetEntries, sharedTime: mealSheetSharedTime } : null}
        mealRating={(mealTag) => meals.ratingFor(date, mealTag)}
        mealNote={(mealTag) => meals.noteFor(date, mealTag)}
        onRateMeal={(mealTag, r) => void meals.setRating(date, mealTag, r)}
        onSaveMealNote={(mealTag, note) => void meals.setNote(date, mealTag, note)}
        productName={(id) => productNameById.get(id) ?? "product"}
        onSaveMealAsRecipe={saveMealAsRecipe}
        onCloseMeal={() => setMealSheetTag(null)}
        detail={
          detailEntry
            ? {
                entry: detailEntry,
                valueReadOnly: isDemoData || detailEntry.key === detailHealthId,
                stoolLog: detailEntry.itemType === "stool" ? effective.stoolLogs.find((l) => l.id === detailEntry.itemIdentity) : undefined,
                confirmingDelete: confirmingDeleteKeys.has(detailEntry.key),
              }
            : null
        }
        onOpenEntry={setDetailKey}
        onChangeTime={(entry, t) => void entryWrites.changeEntryTime(entry, t)}
        onChangeMeal={(entry, v) => void entryWrites.changeEntryMeal(entry, v)}
        onChangeValue={(entry, v) => void entryWrites.changeEntryValue(entry, v)}
        onSaveNote={(entry, content) => void entryWrites.saveNote(entry, content)}
        onToggleDelete={toggleConfirmDelete}
        onCloseEntry={() => setDetailKey(null)}
      />
      {copyTarget && (
        <CopyMealSheet
          meal={meal}
          date={date}
          today={today}
          target={copyTarget}
          meals={MEAL_OPTIONS}
          busy={isPending("__copy-meal__")}
          onChangeTarget={setCopyTarget}
          onConfirm={(target) => void handleCopyMeal(target)}
          onClose={() => setCopyTarget(null)}
        />
      )}
    </div>
  );
}
