import type { RawItem, RawLog, RawWorkoutLog, RawStoolLog, RawPeriodLog, PeriodIntensity, WorkoutExercise } from "@/lib/types";
import { COLLECTION_METHODS } from "@/lib/types";
import type { ItemType } from "@/taxonomy/categories";
import { mondayOf, plannedSetsForWeek, type WorkoutPlan } from "@/lib/workoutPlans";
import { todayLocalISODate } from "@/lib/aggregations/common";

/** Every demo item/log identity starts with this — purely in-memory,
 * never written to IndexedDB or Supabase, so it can never mix with real
 * data or leak into a signed-in sync. */
const DEMO_ID_PREFIX = "demo:";

// [name, category] tuples — explicit now that there's no more name-matched
// classification to infer a category from. Category is a real column on
// every item; the demo dataset sets it directly, same as a real user would
// when adding an item.
const FOODS: [string, string][] = [
  ["Tomato", "Veggies"], ["Broccoli", "Veggies"], ["Carrot", "Veggies"], ["Onion", "Veggies"],
  ["Garlic", "Veggies"], ["Cauliflower", "Veggies"], ["Spinach", "Veggies"], ["Kale", "Veggies"],
  ["Banana", "Fruit"], ["Apple", "Fruit"], ["Blueberries", "Fruit"], ["Orange", "Fruit"], ["Strawberries", "Fruit"],
  ["Beans", "Legumes"], ["Chickpeas", "Legumes"], ["Lentils", "Legumes"],
  ["Oats", "Grains"], ["Rice", "Grains"], ["Bread", "Grains"], ["Potatoes", "Veggies"],
  ["Cheese", "Dairy"], ["Yoghurt", "Dairy"], ["Eggs", "Dairy"], ["Milk", "Dairy"],
  ["Chicken", "Meat"], ["Salmon", "Fish"], ["Tuna", "Fish"], ["Cod", "Fish"],
  ["Almonds", "Nuts & Seeds"], ["Walnuts", "Nuts & Seeds"], ["Peanut butter", "Nuts & Seeds"], ["Chia", "Nuts & Seeds"],
  ["Coffee", "Misc"], ["Chocolate", "Misc"],
];
const DAILY_SUPPLEMENTS: [string, string][] = [
  ["Vitamin D", "Vitamins"],
  ["Magnesium", "Minerals"],
];
const OCCASIONAL_SUPPLEMENTS: [string, string][] = [
  ["Vitamin C", "Vitamins"],
  ["Omega-3", "Omega-3"],
  ["Iron", "Minerals"],
  ["Folate", "Vitamins"],
];
/** {id, name} for every demo supplement — the option list for the care-log
 * decision picker while signed out. Ids match `buildDemoDataset`'s items. */
export function demoSupplementItems(): { id: string; name: string }[] {
  return [...DAILY_SUPPLEMENTS, ...OCCASIONAL_SUPPLEMENTS]
    .map(([name]) => ({ id: demoItemIdentity(name), name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Its own category — a stepper-tracked amount, not a yes/no habit. Other
// measurables (weight, steps, …) would live here too.
const DAILY_HABIT: [string, string] = ["Sleep", "Measures"];
// Each rolls its own daily chance, so the demo shows a realistic spread of
// consistencies (and a full history) rather than every habit sitting near
// the same low number.
const OCCASIONAL_HABITS: [string, string, number][] = [
  ["Take a shower", "Daily", 0.82],
  ["Read", "Daily", 0.64],
  ["No alcohol", "Food", 0.58],
  ["Walk", "Body", 0.48],
  ["Meditate", "Daily", 0.4],
  ["Stretch", "Body", 0.34],
  ["Workout", "Body", 0.27],
  ["Fasting", "Food", 0.19],
  ["Physiotherapy", "Body", 0.12],
];
const SYMPTOMS: [string, string][] = [
  ["Bloating", "Digestive Symptom"],
  ["Flatulence", "Digestive Symptom"],
  ["Headache", "Other Symptom"],
];
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"] as const;

/** A handful of realistic recurring combos, logged on top of the random
 * daily foods above — without this, exact-set repeats across independently
 * random days are vanishingly rare, so "Favorite combinations by meal"
 * would have nothing to show in the demo. Purely additive to the existing
 * generator (drawn from the food stream), not a second algorithm —
 * favoriteCombosByMeal itself is untouched and just finds these like it
 * would find any real recurring meal. */
const SIGNATURE_MEALS: { meal: (typeof MEALS)[number]; items: [string, string][]; chance: number }[] = [
  { meal: "Breakfast", items: [["Oats", "Grains"], ["Blueberries", "Fruit"], ["Almonds", "Nuts & Seeds"]], chance: 0.4 },
  { meal: "Lunch", items: [["Chicken", "Meat"], ["Rice", "Grains"], ["Broccoli", "Veggies"]], chance: 0.35 },
  { meal: "Dinner", items: [["Salmon", "Fish"], ["Potatoes", "Veggies"], ["Spinach", "Veggies"]], chance: 0.35 },
  { meal: "Snack", items: [["Peanut butter", "Nuts & Seeds"], ["Apple", "Fruit"]], chance: 0.3 },
];

/** Today's lunch is fixed rather than rolled, so the demo always opens on
 * the same recognisable meal; the e2e smoke tests look for it. */
export const DEMO_TODAY_LUNCH = SIGNATURE_MEALS.find((s) => s.meal === "Lunch")!;

const DEMO_SEED = 20260101;
// ~8 months so the year-scale views (Trends → Habits "Year", etc.) have a
// real multi-month history to show. Anything older than ANALYTICS_START_DATE
// is clipped by DataContext anyway.
const DEMO_WINDOW_DAYS = 250;

/** A handful of core lifts, each trained roughly weekly with a plausible
 * upward trend — enough for the Strength Progress table and its charts to
 * have something real to show (started/current/best all differ) instead
 * of the Workout page just being the one dashboard demo mode leaves empty. */
const WORKOUT_PROGRESSIONS: { exercise: WorkoutExercise; startKg: number; incrementKg: number; cadenceDays: number; phase: number }[] = [
  { exercise: "Squat", startKg: 60, incrementKg: 2.5, cadenceDays: 7, phase: 2 },
  { exercise: "Deadlift", startKg: 70, incrementKg: 2.5, cadenceDays: 7, phase: 5 },
  { exercise: "Bench Press", startKg: 40, incrementKg: 1.25, cadenceDays: 7, phase: 0 },
];

/** Small deterministic PRNG (mulberry32) — same seed always produces the
 * exact same sequence, so the "random-looking" demo dataset is actually
 * fully reproducible: identical every time it's built, on every machine. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One independent random stream per demo section, so adding or removing a
 * draw in one section never reshuffles the others. */
function demoStream(section: number) {
  const rand = mulberry32((DEMO_SEED + Math.imul(section, 0x9e3779b9)) | 0);
  return {
    rand,
    pick: <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)],
    chance: (p: number): boolean => rand() < p,
  };
}

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function demoItemIdentity(rawName: string): string {
  return `${DEMO_ID_PREFIX}${rawName.toLowerCase().replace(/\s+/g, "-")}`;
}

/** Demo mode's sample plan, starting this week at the demo history's
 * level: Monday at base for both lifts, Wednesday heavy squat, Friday a
 * little over base for both. */
export function buildDemoWorkoutPlans(): WorkoutPlan[] {
  const start = mondayOf(todayLocalISODate());
  const squat = demoItemIdentity("Squat");
  const bench = demoItemIdentity("Bench Press");
  return [
    {
      id: "demo-plan-1",
      name: "Squat & bench",
      startDate: start,
      weeks: 8,
      holdOnMiss: true,
      isActive: true,
      lifts: [
        { itemId: squat, baseKg: 92.5, weeklyGainKg: 2.5 },
        { itemId: bench, baseKg: 57.5, weeklyGainKg: 1.25 },
      ],
      sessions: [
        { weekday: 1, itemId: squat, mode: "kg", amount: 0 },
        { weekday: 1, itemId: bench, mode: "kg", amount: 0 },
        { weekday: 3, itemId: squat, mode: "kg", amount: 5 },
        { weekday: 5, itemId: squat, mode: "kg", amount: 2.5 },
        { weekday: 5, itemId: bench, mode: "kg", amount: 2.5 },
      ],
      createdDate: start,
    },
  ];
}

interface DemoDataset {
  items: RawItem[];
  logs: RawLog[];
  workoutLogs: RawWorkoutLog[];
  stoolLogs: RawStoolLog[];
  periodLogs: RawPeriodLog[];
}

/**
 * Builds a plausible-looking, fully deterministic demo dataset — same
 * content every time, anchored to today so it always reads as current.
 * Pure function: never touches IndexedDB or Supabase. Shown automatically
 * by DataContext whenever nobody's signed in and there's no real local
 * data yet, so the app never looks empty to a first-time visitor.
 */
export function buildDemoDataset(): DemoDataset {
  const days = demoStream(0);
  const food = demoStream(1);
  const supplements = demoStream(2);
  const habits = demoStream(3);
  const symptoms = demoStream(4);
  const stool = demoStream(5);
  const workout = demoStream(6);
  const steps = demoStream(7);
  const cycle = demoStream(8);

  // The app's day starts at 3 AM, so the demo's newest day is the same day
  // the Log opens on.
  const today = new Date(`${todayLocalISODate()}T00:00:00`);
  const createdDate = isoDate(new Date(today.getTime() - DEMO_WINDOW_DAYS * 86_400_000));

  const itemsByName = new Map<string, RawItem>();
  const logs: RawLog[] = [];
  let logCounter = 0;

  function ensureItem(itemType: ItemType, rawName: string, category: string): string {
    const identity = demoItemIdentity(rawName);
    if (!itemsByName.has(rawName)) {
      itemsByName.set(rawName, {
        identity,
        itemType,
        rawName,
        category,
        categoryId: null,
        isArchived: false,
        createdDate,
        reminderTime: null,
        unit: itemType === "workout" ? "kg" : null,
      });
    }
    return identity;
  }

  function writeLog(itemIdentity: string, itemType: ItemType, date: string, mealTag: string | null, value = 1): void {
    logCounter++;
    logs.push({
      identity: `${DEMO_ID_PREFIX}log:${itemIdentity}:${date}:${logCounter}`,
      itemIdentity,
      itemType,
      date,
      value,
      updatedAt: new Date(`${date}T12:00:00`).toISOString(),
      mealTag,
      productId: null,
    });
  }

  const stoolLogs: RawStoolLog[] = [];
  let stoolCounter = 0;
  // Weighted toward the 3–4 target range, with occasional wider readings —
  // same shape a real, mostly-in-range logger's history looks like.
  const BRISTOL_POOL = [3, 4, 3, 4, 2, 5, 3, 4, 6];

  for (let dayOffset = DEMO_WINDOW_DAYS; dayOffset >= 0; dayOffset--) {
    const d = new Date(today);
    d.setDate(d.getDate() - dayOffset);
    const date = isoDate(d);

    const isToday = dayOffset === 0;
    // Skip some days entirely — real tracking has gaps too.
    if (days.chance(0.08) && !isToday) continue;

    const foodCount = 2 + Math.floor(food.rand() * 3);
    const mealPool = isToday ? MEALS.filter((m) => m !== DEMO_TODAY_LUNCH.meal) : MEALS;
    for (let i = 0; i < foodCount; i++) {
      const [name, category] = food.pick(FOODS);
      writeLog(ensureItem("food", name, category), "food", date, food.pick(mealPool));
    }

    for (const signature of SIGNATURE_MEALS) {
      const rolled = food.chance(signature.chance);
      if (isToday ? signature !== DEMO_TODAY_LUNCH : !rolled) continue;
      for (const [name, category] of signature.items) {
        writeLog(ensureItem("food", name, category), "food", date, signature.meal);
      }
    }

    for (const [name, category] of DAILY_SUPPLEMENTS) {
      if (supplements.chance(0.85)) writeLog(ensureItem("supplement", name, category), "supplement", date, null);
    }
    if (supplements.chance(0.3)) {
      const [name, category] = supplements.pick(OCCASIONAL_SUPPLEMENTS);
      writeLog(ensureItem("supplement", name, category), "supplement", date, null);
    }

    // Sleep is a duration in minutes — mostly 6–8½h, in 15-minute steps.
    if (habits.chance(0.85)) {
      const sleepMinutes = (habits.chance(0.15) ? 315 : 375) + Math.floor(habits.rand() * 9) * 15;
      writeLog(ensureItem("habit", DAILY_HABIT[0], DAILY_HABIT[1]), "habit", date, null, sleepMinutes);
    }
    for (const [name, category, freq] of OCCASIONAL_HABITS) {
      if (habits.chance(freq)) writeLog(ensureItem("habit", name, category), "habit", date, null);
    }

    if (symptoms.chance(0.15)) {
      const [name, category] = symptoms.pick(SYMPTOMS);
      writeLog(ensureItem("outcome", name, category), "outcome", date, null);
    }

    if (stool.chance(0.7)) {
      stoolCounter++;
      const bristolScores = stool.chance(0.12) ? [stool.pick(BRISTOL_POOL), stool.pick(BRISTOL_POOL)] : [stool.pick(BRISTOL_POOL)];
      stoolLogs.push({
        id: `${DEMO_ID_PREFIX}stool:${stoolCounter}`,
        date,
        loggedAt: new Date(`${date}T09:00:00`).toISOString(),
        bristolScores,
        color: "Brown",
        floatation: stool.chance(0.1) ? (stool.chance(0.5) ? "Floats" : "Partially Floats") : null,
        amount: bristolScores.includes(1) ? "3–6 pellets" : null,
        pieceAmount: bristolScores.every((s) => s === 1) ? null : stool.chance(0.7) ? "1–2 pieces" : "2–3 pieces",
        size: stool.chance(0.6) ? "Medium" : stool.chance(0.5) ? "Small" : "Large",
        characteristics: [
          ...(stool.chance(0.1) ? ["Sticky"] : []),
          ...(stool.chance(0.08) ? ["Smelly"] : []),
          ...(stool.chance(0.05) ? ["Straining"] : []),
        ],
        hygiene: stool.chance(0.6) ? ["Clean"] : ["Slightly Dirty"],
        symptoms: stool.chance(0.08) ? ["Urgency"] : stool.chance(0.06) ? ["Incomplete evacuation"] : [],
        timeOnToiletMinutes: 3 + Math.floor(stool.rand() * 8),
        note: null,
        updatedAt: new Date(`${date}T09:00:00`).toISOString(),
      });
    }
  }

  const workoutLogs: RawWorkoutLog[] = [];
  let workoutCounter = 0;
  for (const prog of WORKOUT_PROGRESSIONS) {
    // Same registry every real user gets via ensureDefaultWorkoutItems —
    // without this, demo mode's row-per-exercise Workout tab would have
    // nothing to render despite workoutLogs below having real history.
    ensureItem("workout", prog.exercise, "Strength Training");
    let weightKg = prog.startKg;
    for (let dayOffset = DEMO_WINDOW_DAYS; dayOffset >= 0; dayOffset--) {
      if (dayOffset % prog.cadenceDays !== prog.phase) continue;
      if (workout.chance(0.1)) continue; // skipped session — training has gaps too
      if (workout.chance(0.55)) weightKg += prog.incrementKg;

      const d = new Date(today);
      d.setDate(d.getDate() - dayOffset);
      const date = isoDate(d);
      workoutCounter++;
      workoutLogs.push({
        id: `${DEMO_ID_PREFIX}workout:${prog.exercise}:${workoutCounter}`,
        date,
        exercise: prog.exercise,
        weightKg,
        updatedAt: new Date(`${date}T18:00:00`).getTime(),
      });
    }
  }

  // The sample plan's sessions so far this week, logged at their targets,
  // so the Plan view reads as a plan in progress.
  const todayIso = isoDate(today);
  const exerciseByIdentity = new Map(WORKOUT_PROGRESSIONS.map((p) => [demoItemIdentity(p.exercise), p.exercise]));
  for (const plan of buildDemoWorkoutPlans()) {
    for (const set of plannedSetsForWeek(plan, mondayOf(todayIso), todayIso, () => [])) {
      const exercise = exerciseByIdentity.get(set.itemId);
      if (!exercise || set.date >= todayIso) continue;
      workoutLogs.push({
        id: `${DEMO_ID_PREFIX}workout:plan:${exercise}:${set.date}`,
        date: set.date,
        exercise,
        weightKg: set.targetKg,
        updatedAt: new Date(`${set.date}T18:30:00`).getTime(),
      });
    }
  }

  // Steps arrive daily from Apple Health for a real account.
  const stepsIdentity = ensureItem("workout", "Steps", "Cardio");
  itemsByName.set("Steps", { ...itemsByName.get("Steps")!, unit: "steps" });
  for (let dayOffset = DEMO_WINDOW_DAYS; dayOffset >= 0; dayOffset--) {
    const d = new Date(today);
    d.setDate(d.getDate() - dayOffset);
    const date = isoDate(d);
    workoutLogs.push({
      id: `${DEMO_ID_PREFIX}workout:${stepsIdentity}:${date}`,
      date,
      exercise: "Steps",
      weightKg: 4000 + Math.floor(steps.rand() * 8000),
      // Imported late in the evening; today's is still coming in, so never later than now.
      updatedAt: Math.min(Date.now(), new Date(`${date}T23:00:00`).getTime()),
    });
  }

  // Anchored further back than DEMO_WINDOW_DAYS (unlike food/stool/workout
  // above) so the Analysis section has more than one completed cycle to
  // compute a real average/variation from, not just the single most recent
  // one — a lone data point would make "variation" meaningless.
  const periodLogs: RawPeriodLog[] = [];
  let periodCounter = 0;
  const CYCLE_LENGTH_POOL = [25, 26, 27, 27, 28, 29, 30];
  const PERIOD_INTENSITY_BY_DAY: PeriodIntensity[] = ["Heavy", "Heavy", "Medium", "Medium", "Light", "Light"];
  let cycleStart = new Date(today);
  cycleStart.setDate(cycleStart.getDate() - 165);
  while (cycleStart <= today) {
    const periodLength = 4 + Math.floor(cycle.rand() * 3); // 4–6 days
    const methods = cycle.chance(0.5) ? [cycle.pick(COLLECTION_METHODS)] : [cycle.pick(COLLECTION_METHODS), cycle.pick(COLLECTION_METHODS)];
    for (let day = 0; day < periodLength; day++) {
      const d = new Date(cycleStart);
      d.setDate(d.getDate() + day);
      if (d > today) break;
      const date = isoDate(d);
      periodCounter++;
      periodLogs.push({
        id: `${DEMO_ID_PREFIX}period:${periodCounter}`,
        date,
        intensity: PERIOD_INTENSITY_BY_DAY[Math.min(day, PERIOD_INTENSITY_BY_DAY.length - 1)],
        collectionMethods: Array.from(new Set(methods)),
        updatedAt: new Date(`${date}T09:00:00`).getTime(),
      });
    }
    const next = new Date(cycleStart);
    next.setDate(next.getDate() + cycle.pick(CYCLE_LENGTH_POOL));
    cycleStart = next;
  }

  return { items: Array.from(itemsByName.values()), logs, workoutLogs, stoolLogs, periodLogs };
}
