import { describe, expect, it } from "vitest";
import type { CoffeeItem, CoffeeLog } from "@/lib/supabase/coffee";
import type { LogCandidate, TimelineEntry } from "@/lib/logCandidates";
import type { RawCategory, RawDiaryEntry, RawItem, RawLog, RawPeriodLog, RawStoolLog, RawWorkoutLog } from "@/lib/types";
import { CATEGORIES_BY_TYPE } from "@/taxonomy/categories";
import { POLAND_FOOD_CATALOG } from "@/taxonomy/polandFoodCatalog";
import {
  categoryNamesFor,
  groupByCategory,
  groupWorkoutItems,
  lastWeightByExercise,
  mergeDayTimeline,
  seasonalMonth,
  cycleSummary,
  loggedItemsOn,
  stoolEntriesOn,
  timelineRowsFor,
  usualFoodsAtMeal,
  valuesForDate,
  workoutEntriesOn,
} from "./logDerived";

const DAY = "2026-06-15";

const log = (p: Partial<RawLog>): RawLog =>
  ({ identity: Math.random().toString(36), itemIdentity: "a", itemType: "food", date: DAY, value: 1, updatedAt: null, mealTag: null, ...p }) as RawLog;
const cand = (item: string, p: Partial<LogCandidate> = {}): LogCandidate => ({
  key: item,
  item,
  itemType: "food",
  category: "Fruit",
  itemIdentity: item,
  count: 1,
  ...p,
});
const item = (rawName: string, p: Partial<RawItem> = {}): RawItem =>
  ({ identity: rawName, itemType: "workout", rawName, category: "Cardio", categoryId: null, isArchived: false, unit: null, ...p }) as RawItem;
const stool = (id: string, loggedAt: string, p: Partial<RawStoolLog> = {}): RawStoolLog =>
  ({ id, date: loggedAt.slice(0, 10), loggedAt, bristolScores: [4], note: null, ...p }) as RawStoolLog;
const workout = (id: string, exercise: string, date: string, updatedAt: number, weightKg = 0): RawWorkoutLog =>
  ({ id, exercise, date, updatedAt, weightKg }) as RawWorkoutLog;
const category = (itemType: RawCategory["itemType"], name: string, sortOrder: number | null): RawCategory =>
  ({ id: `${itemType}:${name}`, itemType, name, icon: null, color: null, sortOrder }) as RawCategory;
const entry = (key: string, updatedAt: string, p: Partial<TimelineEntry> = {}): TimelineEntry =>
  ({ key, item: key, itemType: "habit", itemIdentity: key, time: "", updatedAt, mealTag: null, productId: null, value: 1, note: null, category: null, unit: null, ...p }) as TimelineEntry;
const cup = (id: string, itemId: string, loggedAt: string): CoffeeLog =>
  ({ id, itemId, date: loggedAt.slice(0, 10), loggedAt, characteristics: [] }) as unknown as CoffeeLog;

describe("valuesForDate", () => {
  it("keeps the day's values, zero included, and skips other days and empty values", () => {
    const map = valuesForDate(
      [log({ itemIdentity: "sleep", value: 420 }), log({ itemIdentity: "pain", value: 0 }), log({ itemIdentity: "x", value: null }), log({ itemIdentity: "old", date: "2026-06-14", value: 5 })],
      DAY,
    );
    expect(map).toEqual(new Map([["sleep", 420], ["pain", 0]]));
  });

  it("is empty with no logs", () => {
    expect(valuesForDate([], DAY).size).toBe(0);
  });
});

describe("usualFoodsAtMeal", () => {
  it("ranks recent meal logs, then meal logs ever, then total count, then name", () => {
    const candidates = [cand("Apple", { count: 9 }), cand("Bread", { count: 2 }), cand("Cheese", { count: 5 }), cand("Dates", { count: 5 }), cand("Eggs", { count: 5 })];
    const logs = [
      log({ itemIdentity: "Bread", mealTag: "Breakfast", date: "2026-06-10" }),
      log({ itemIdentity: "Cheese", mealTag: "Breakfast", date: "2025-01-01" }),
      log({ itemIdentity: "Cheese", mealTag: "Breakfast", date: "2025-01-02" }),
      log({ itemIdentity: "Apple", mealTag: "Dinner", date: DAY }),
    ];
    expect(usualFoodsAtMeal(candidates, logs, "Breakfast", DAY).map((c) => c.item)).toEqual(["Bread", "Cheese", "Apple", "Dates", "Eggs"]);
  });

  it("counts as recent only the 60 days up to the viewed day", () => {
    const candidates = [cand("Old"), cand("Future"), cand("Edge")];
    const logs = [
      log({ itemIdentity: "Old", mealTag: "Lunch", date: "2026-04-15" }),
      log({ itemIdentity: "Old", mealTag: "Lunch", date: "2026-04-14" }),
      log({ itemIdentity: "Future", mealTag: "Lunch", date: "2026-06-16" }),
      log({ itemIdentity: "Future", mealTag: "Lunch", date: "2026-06-17" }),
      log({ itemIdentity: "Edge", mealTag: "Lunch", date: "2026-04-16" }),
    ];
    // Edge sits exactly 60 days back, so it's the only recent one.
    expect(usualFoodsAtMeal(candidates, logs, "Lunch", DAY).map((c) => c.item)).toEqual(["Edge", "Future", "Old"]);
  });

  it("only offers foods that were logged, at most eight", () => {
    const candidates = [
      ...Array.from({ length: 10 }, (_, i) => cand(`Food ${i}`)),
      cand("Never", { count: 0 }),
      cand("Vitamin D", { itemType: "supplement", count: 50 }),
    ];
    const result = usualFoodsAtMeal(candidates, [], "Snack", DAY);
    expect(result).toHaveLength(8);
    expect(result.map((c) => c.item)).not.toContain("Never");
    expect(result.map((c) => c.item)).not.toContain("Vitamin D");
  });

  it("is empty with no candidates", () => {
    expect(usualFoodsAtMeal([], [log({})], "Lunch", DAY)).toEqual([]);
  });
});

describe("stoolEntriesOn / workoutEntriesOn", () => {
  it("keeps the day's movements, latest first", () => {
    const logs = [stool("a", `${DAY}T08:00:00Z`), stool("b", `${DAY}T19:00:00Z`), stool("c", "2026-06-14T23:00:00Z")];
    expect(stoolEntriesOn(logs, DAY).map((s) => s.id)).toEqual(["b", "a"]);
    expect(stoolEntriesOn([], DAY)).toEqual([]);
  });

  it("keeps the day's workouts, most recently changed first", () => {
    const logs = [workout("a", "Run", DAY, 100), workout("b", "Swim", DAY, 300), workout("c", "Run", "2026-06-14", 999)];
    expect(workoutEntriesOn(logs, DAY).map((g) => g.id)).toEqual(["b", "a"]);
    expect(workoutEntriesOn([], DAY)).toEqual([]);
  });
});

describe("loggedItemsOn", () => {
  const items = [
    item("Zinc", { itemType: "supplement", category: "Minerals" }),
    item("Iron", { itemType: "supplement", category: "Minerals", isArchived: true }),
    item("Vitamin D", { itemType: "supplement", category: "Vitamins" }),
  ];
  const dose = (id: string, p: Partial<RawLog> = {}) => log({ itemIdentity: id, itemType: "supplement", ...p });
  const base = { items, date: DAY, itemType: "supplement" as const, categoryNames: ["Vitamins", "Minerals"] };

  it("is empty for a day with nothing logged", () => {
    expect(loggedItemsOn({ ...base, logs: [dose("Zinc", { date: "2026-06-14" }), dose("Iron", { value: 0 })] })).toEqual([]);
  });

  it("lists the day's items in category order then A–Z, counting doses and items archived since", () => {
    const logs = [dose("Zinc"), dose("Zinc"), dose("Iron"), dose("Vitamin D")];
    expect(loggedItemsOn({ ...base, logs }).map((i) => [i.name, i.value])).toEqual([["Vitamin D", 1], ["Iron", 1], ["Zinc", 2]]);
  });

  it("follows a tap still being saved, both ways", () => {
    const shown = (id: string, saved: number | null) => (id === "Zinc" ? null : id === "Iron" ? 1 : saved);
    expect(loggedItemsOn({ ...base, logs: [dose("Zinc")], shown }).map((i) => i.name)).toEqual(["Iron"]);
  });

  it("gives a symptom its level", () => {
    const pain = item("Pain", { itemType: "outcome", category: "Other" });
    expect(loggedItemsOn({ ...base, items: [pain], itemType: "outcome", logs: [log({ itemIdentity: "Pain", itemType: "outcome", value: 3 })] })[0].value).toBe(3);
  });
});

describe("cycleSummary", () => {
  it("shows the period day and flow while on a period, and says so when nothing is logged", () => {
    const periodLogs = ["2026-06-13", "2026-06-14", DAY].map((date, i) => ({ id: `p${i}`, date, intensity: "Super Heavy", collectionMethods: [], updatedAt: 0 }) as unknown as RawPeriodLog);
    expect(cycleSummary(periodLogs, DAY)).toEqual({ figure: "Day 3", text: "Super heavy flow" });
    expect(cycleSummary(periodLogs, "2026-07-20")).toEqual({ figure: null, text: "No bleeding logged" });
  });
});

describe("lastWeightByExercise", () => {
  it("takes each exercise's weight from its latest day, whatever the order", () => {
    const logs = [workout("1", "Squat", "2026-06-10", 0, 60), workout("2", "Squat", "2026-06-12", 0, 65), workout("3", "Squat", "2026-06-11", 0, 70), workout("4", "Bench", "2026-06-01", 0, 40)];
    expect(lastWeightByExercise(logs)).toEqual({ Squat: 65, Bench: 40 });
  });

  it("keeps the first entry seen when two share the latest day", () => {
    expect(lastWeightByExercise([workout("1", "Row", DAY, 0, 30), workout("2", "Row", DAY, 0, 35)])).toEqual({ Row: 30 });
  });

  it("is empty with no workouts", () => {
    expect(lastWeightByExercise([])).toEqual({});
  });
});

describe("categoryNamesFor", () => {
  it("falls back to the built-in list before any category rows exist", () => {
    expect(categoryNamesFor([], "workout")).toEqual([...CATEGORIES_BY_TYPE.workout].sort((a, b) => a.localeCompare(b)));
  });

  it("uses only the type's own rows, in the order arranged in Settings", () => {
    const rows = [category("habit", "Sleep", 2), category("habit", "Morning", 1), category("habit", "Evening", null), category("food", "Fruit", 0)];
    expect(categoryNamesFor(rows, "habit")).toEqual(["Morning", "Sleep", "Evening"]);
  });
});

describe("groupByCategory", () => {
  const alpha = (a: string, b: string) => a.localeCompare(b);
  const opts = { items: [] as RawItem[], withCatalog: false, search: "", categoryNames: ["Fruit", "Veg", "Empty"], compareCategory: alpha };

  it("groups items A–Z, case-insensitively, and drops empty categories", () => {
    const groups = groupByCategory({ ...opts, candidates: [cand("pear"), cand("Apple"), cand("apple"), cand("Kale", { category: "Veg" })] });
    expect(groups.map((g) => [g.category, g.items.map((c) => c.item)])).toEqual([
      ["Fruit", ["apple", "Apple", "pear"]],
      ["Veg", ["Kale"]],
    ]);
  });

  it("keeps a category found on an item even when it isn't in the list", () => {
    const groups = groupByCategory({ ...opts, candidates: [cand("Oats", { category: "Grains" })] });
    expect(groups.map((g) => g.category)).toEqual(["Grains"]);
  });

  it("orders groups by the given category order", () => {
    const groups = groupByCategory({ ...opts, compareCategory: (a, b) => b.localeCompare(a), candidates: [cand("Apple"), cand("Kale", { category: "Veg" })] });
    expect(groups.map((g) => g.category)).toEqual(["Veg", "Fruit"]);
  });

  it("narrows by a trimmed, case-insensitive search and drops emptied groups", () => {
    const groups = groupByCategory({ ...opts, search: "  APP ", candidates: [cand("Apple"), cand("Pear"), cand("Kale", { category: "Veg" })] });
    expect(groups.map((g) => [g.category, g.items.map((c) => c.item)])).toEqual([["Fruit", ["Apple"]]]);
    expect(groupByCategory({ ...opts, search: "zzz", candidates: [cand("Apple")] })).toEqual([]);
  });

  it("is empty with nothing to show", () => {
    expect(groupByCategory({ ...opts, candidates: [] })).toEqual([]);
  });

  it("folds in the food catalog only when asked, as untracked entries", () => {
    const [catalogCategory, names] = Object.entries(POLAND_FOOD_CATALOG)[0];
    const without = groupByCategory({ ...opts, candidates: [] });
    expect(without).toEqual([]);
    const withCatalog = groupByCategory({ ...opts, withCatalog: true, candidates: [] });
    const entry = withCatalog.find((g) => g.category === catalogCategory)!.items.find((c) => c.item === names[0])!;
    expect(entry).toMatchObject({ itemIdentity: "", count: 0, itemType: "food", key: `catalog|${catalogCategory}|${names[0]}` });
  });

  it("never offers a catalog name the user already has, archived or not", () => {
    const [, names] = Object.entries(POLAND_FOOD_CATALOG)[0];
    const archived = item(names[0].toUpperCase(), { itemType: "food", isArchived: true });
    const groups = groupByCategory({ ...opts, withCatalog: true, items: [archived], candidates: [] });
    const all = groups.flatMap((g) => g.items.map((c) => c.item.toLowerCase()));
    expect(all).not.toContain(names[0].toLowerCase());
  });
});

describe("groupWorkoutItems", () => {
  it("groups active exercises A–Z, drops archived ones and empty groups, and attaches each group's look", () => {
    const items = [item("rowing"), item("Bike"), item("Squat", { category: "Strength Training", isArchived: true })];
    const groups = groupWorkoutItems(items, [], (c) => `look:${c}`);
    expect(groups.map((g) => [g.category, g.items.map((i) => i.rawName), g.chrome])).toEqual([["Cardio", ["Bike", "rowing"], "look:Cardio"]]);
  });

  it("orders groups as arranged in Settings and keeps unlisted categories", () => {
    const items = [item("Bike"), item("Squat", { category: "Strength Training" }), item("Climb", { category: "Outdoor" })];
    const rows = [category("workout", "Strength Training", 0), category("workout", "Cardio", 1)];
    expect(groupWorkoutItems(items, rows, () => null).map((g) => g.category)).toEqual(["Strength Training", "Cardio", "Outdoor"]);
  });

  it("is empty with no exercises", () => {
    expect(groupWorkoutItems([], [], () => null)).toEqual([]);
  });
});

describe("mergeDayTimeline", () => {
  const run = item("Run", { identity: "run", unit: "min" } as Partial<RawItem>);
  const lookups = { workoutItemIdByName: new Map([["run", "run"]]), workoutItemById: new Map([["run", run]]) };
  const note = (content: string | null, date = DAY): RawDiaryEntry => ({ identity: "n", itemIdentity: "run", itemType: "workout", date, content, title: null, updatedAt: null });

  it("merges entries, movements and workouts, latest first", () => {
    const merged = mergeDayTimeline({
      ...lookups,
      dayTimeline: [entry("habit", "2026-06-15T09:00:00.000Z")],
      stoolEntries: [stool("s1", "2026-06-15T12:00:00.000Z", { bristolScores: [2, 4], note: "ok" })],
      workoutEntries: [workout("w1", "Run", DAY, Date.parse("2026-06-15T07:00:00.000Z"), 0)],
      diary: [note("Easy pace")],
      date: DAY,
    });
    expect(merged.map((e) => e.key)).toEqual(["s1", "habit", "w1"]);
    expect(merged[0]).toMatchObject({ itemType: "stool", item: "Types 2, 4 · Hard, Normal", note: "ok", mealTag: null, unit: null });
    expect(merged[2]).toMatchObject({ itemType: "workout", itemIdentity: "run", category: "Cardio", unit: "min", value: 0, note: "Easy pace", updatedAt: "2026-06-15T07:00:00.000Z" });
  });

  it("links a workout to no item when its exercise is unknown, in kg with no note", () => {
    const [w] = mergeDayTimeline({ ...lookups, dayTimeline: [], stoolEntries: [], workoutEntries: [workout("w", "Yoga", DAY, 0, 0)], diary: [note("x")], date: DAY });
    expect(w).toMatchObject({ itemIdentity: "", category: null, unit: "kg", note: null });
  });

  it("ignores another day's note and an empty note", () => {
    const opts = { ...lookups, dayTimeline: [], stoolEntries: [], workoutEntries: [workout("w", "Run", DAY, 0)], date: DAY };
    expect(mergeDayTimeline({ ...opts, diary: [note("x", "2026-06-14")] })[0].note).toBeNull();
    expect(mergeDayTimeline({ ...opts, diary: [note(null)] })[0].note).toBeNull();
  });

  it("breaks a time tie by key, latest key first", () => {
    const at = "2026-06-15T09:00:00.000Z";
    const merged = mergeDayTimeline({ ...lookups, dayTimeline: [entry("a", at), entry("c", at), entry("b", at)], stoolEntries: [], workoutEntries: [], diary: [], date: DAY });
    expect(merged.map((e) => e.key)).toEqual(["c", "b", "a"]);
  });

  it("is empty for an empty day", () => {
    expect(mergeDayTimeline({ ...lookups, dayTimeline: [], stoolEntries: [], workoutEntries: [], diary: [], date: DAY })).toEqual([]);
  });
});

describe("timelineRowsFor", () => {
  const food = (key: string, at: string, mealTag: string | null) => entry(key, at, { itemType: "food", mealTag });

  it("folds a meal's foods into one row at its latest food", () => {
    const rows = timelineRowsFor(
      [food("f3", "2026-06-15T13:05:00.000Z", "Lunch"), entry("h", "2026-06-15T10:00:00.000Z"), food("f1", "2026-06-15T13:00:00.000Z", "Lunch"), food("f0", "2026-06-15T08:00:00.000Z", "Breakfast")],
      null,
    );
    expect(rows.map((r) => (r.kind === "meal" ? `${r.mealTag}:${r.entries.map((e) => e.key)}` : r.kind === "entry" ? r.entry.key : r.key))).toEqual([
      "Lunch:f3,f1",
      "h",
      "Breakfast:f0",
    ]);
  });

  it("keeps a food logged without a meal as its own row", () => {
    expect(timelineRowsFor([food("f", "2026-06-15T13:00:00.000Z", null)], null)).toEqual([{ kind: "entry", entry: food("f", "2026-06-15T13:00:00.000Z", null) }]);
  });

  it("adds the day's coffee cups by time, naming a missing coffee 'Coffee'", () => {
    const items = [{ id: "c1", name: "Flat white" }] as CoffeeItem[];
    const logs = [cup("a", "c1", "2026-06-15T11:00:00.000Z"), cup("b", "gone", "2026-06-15T07:00:00.000Z"), cup("c", "c1", "2026-06-14T11:00:00.000Z")];
    const rows = timelineRowsFor([entry("h", "2026-06-15T09:00:00.000Z")], { items, logs, date: DAY });
    expect(rows.map((r) => (r.kind === "coffee" ? `${r.name}@${r.at}` : r.kind))).toEqual(["Flat white@2026-06-15T11:00:00.000Z", "entry", "Coffee@2026-06-15T07:00:00.000Z"]);
  });

  it("leaves cups out when Coffee is hidden", () => {
    const rows = timelineRowsFor([], null);
    expect(rows).toEqual([]);
    expect(timelineRowsFor([], { items: [], logs: [cup("a", "x", `${DAY}T08:00:00.000Z`)], date: DAY })).toHaveLength(1);
  });
});

describe("seasonalMonth", () => {
  it("follows the calendar day across a month boundary", () => {
    expect(seasonalMonth("2026-11-30")).toEqual({ month: 11, short: "Nov" });
    expect(seasonalMonth("2026-12-01")).toEqual({ month: 12, short: "Dec" });
    expect(seasonalMonth("2027-01-01")).toEqual({ month: 1, short: "Jan" });
  });
});
