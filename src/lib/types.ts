import type { ItemType } from "@/taxonomy/categories";

/** Seeded as real `workout_items` rows (see categoryResolution.ts's
 * `ensureDefaultWorkoutItems`) the first time a signed-in user with none
 * yet opens the Workout tab — preserves the exact 7 exercises this app
 * used to hardcode, now just as a starting point rather than the whole
 * list. Exercise names are otherwise fully user-defined from here on
 * (Running, Swimming, Yoga, ... — see the Workout section of Manage). */
export const WORKOUT_EXERCISES = [
  "Squat",
  "Deadlift",
  "Overhead Press",
  "Power Clean",
  "Bench Press",
  "Push Ups",
  "Row Machine",
] as const;
export type WorkoutExercise = string;

/** What a `RawWorkoutLog.weightKg` value actually means for a given exercise —
 * kg for strength work, but a yoga/cardio session is more naturally tracked
 * in minutes, and a bodyweight exercise in reps. Configured per exercise on
 * its `workout_items` row (see `RawItem.unit`), defaulting to "kg" (every
 * exercise before units existed was strength work). Free text, not a fixed
 * set — the Manage page lets a unit be added/edited/deleted like anything
 * else, so `WORKOUT_UNITS` below is only the built-in starting suggestions
 * (with a tuned stepper — see NumberStepper's `UNIT_STEP_PRESETS`), never
 * an exhaustive list. */
export const WORKOUT_UNITS = ["kg", "minutes", "hours", "reps"] as const;
export type WorkoutUnit = string;

const KNOWN_WORKOUT_UNIT_LABEL: Record<string, string> = {
  kg: "kg",
  minutes: "min",
  hours: "h",
  reps: "reps",
};

/** Short display label for a unit — the 3 built-in units abbreviate
 * (minutes -> min); anything a user typed in for a custom unit is shown
 * exactly as they typed it, since there's no abbreviation to guess. */
export function workoutUnitLabel(unit: string): string {
  return KNOWN_WORKOUT_UNIT_LABEL[unit] ?? unit;
}

/** What a logged value measures, for a form label: kg is a weight, time
 * units a duration, reps a rep count, anything custom a plain amount. */
export function workoutValueLabel(unit: string): string {
  if (unit === "kg") return "Weight";
  if (["minutes", "min", "hours", "h"].includes(unit)) return "Duration";
  if (unit === "reps") return "Reps";
  return "Amount";
}

/** Sensible default unit for a brand-new exercise, guessed from the
 * category it's filed under at creation time — Strength Training is
 * naturally weighted, Cardio is naturally timed, anything else (Flexibility
 * & Mind-Body, or any custom category) defaults to a plain rep count. Only
 * a one-time convenience like `lookupFoodCategory`: the unit is a real,
 * explicit column from then on and freely editable on the Manage page, so
 * a wrong guess here (e.g. a Strength Training exercise that's actually
 * timed, like a plank) is a one-click fix, not a trap. */
export function defaultWorkoutUnitForCategory(category: string): WorkoutUnit {
  if (category === "Strength Training") return "kg";
  if (category === "Cardio") return "minutes";
  return "reps";
}

/** One logged set — an exercise + a numeric value (see `WorkoutUnit` for
 * what it means) on a given day, from the Log page's Workout tab.
 * `exercise` is a plain display name locally, resolved to/from
 * `workout_items.id` only at the Supabase sync boundary (`buildWorkoutLogRow`/
 * `pullFromCloud` in `sync.ts`) — `workout_logs.item_id` is a real foreign
 * key there, same as every other log table, but the in-app shape stays a name
 * to avoid touching the aggregation/UI code that reads it. `weightKg` keeps
 * its original name/column even though it now holds whatever unit the
 * exercise is configured for (minutes, reps) — renaming the column would
 * be a second migration on live data for a cosmetic gain only; every read
 * site pairs it with the resolved unit label rather than assuming kg. */
export interface RawWorkoutLog {
  id: string;
  date: string; // YYYY-MM-DD
  exercise: WorkoutExercise;
  weightKg: number;
  /** Epoch-millisecond timestamp of when this entry was last created or edited. */
  updatedAt: number;
}

export const PERIOD_INTENSITIES = ["Light", "Medium", "Heavy", "Super Heavy"] as const;
export type PeriodIntensity = (typeof PERIOD_INTENSITIES)[number];

/** The app's four suggested collection methods — shown as chips in the
 * Cycle Tracker's editor. `RawPeriodLog.collectionMethods` isn't
 * constrained to these (see its own comment): this is a UI suggestion
 * list, not the full domain, same relationship WORKOUT_UNITS has to
 * `workout_items.unit`. */
export const COLLECTION_METHODS = ["Tampon", "Pad", "Panty Liner", "Period Underwear"] as const;
export type CollectionMethod = string;

/**
 * One calendar day flagged as a period day — Supabase's `period_logs`
 * table. Standalone, like `RawStoolLog`: no item/category of its own, at
 * most one row per date (enforced by a unique constraint), and a day's
 * presence in the table is itself what "on your period" means — there's
 * no separate boolean. Period length, cycle length, cycle day, and
 * predictions are all derived from a list of these at the app layer (see
 * `src/lib/aggregations/cycle.ts`), never stored.
 */
export interface RawPeriodLog {
  id: string;
  date: string; // YYYY-MM-DD
  intensity: PeriodIntensity;
  /** Free text, not a fixed set — see COLLECTION_METHODS' own comment. */
  collectionMethods: CollectionMethod[];
  /** Epoch-millisecond timestamp of when this entry was last created or edited. */
  updatedAt: number;
}

/**
 * A tracked-item definition (a food, symptom, supplement, or habit) — one
 * unified shape in app code even though Supabase stores each type in its
 * own table (`food_items`/`supplement_items`/`habit_items`/`symptom_items`).
 * `category`/`categoryId` are always already resolved — the `category_id`
 * FK (same shape for all four types now) is resolved to a name at read
 * time — nothing in the app re-derives a category from the item's name.
 */
export interface RawItem {
  /** Stable identity, unique per user; the row's primary key (`id` in Supabase). */
  identity: string;
  itemType: ItemType;
  /** Display name — what the item actually is, no separate "raw vs
   * canonical" distinction now that classification isn't name-matched. */
  rawName: string;
  category: string;
  /** The `categories` table row this item points at. */
  categoryId: string | null;
  /** User-controlled, reversible "I don't do this anymore" — an archived
   * item's full history stays in every analysis; only the Log page's
   * tap-candidate pool hides it. Toggled from the Manage/Habits page, never
   * inferred automatically. There's no "removed" state anymore — the
   * composite FKs from logs/diary to items make items undeletable while
   * they have history, so archiving is the only retirement path. */
  isArchived: boolean;
  /** ISO date the item was created, if known. */
  createdDate: string | null;
  /** Local wall-clock "HH:MM" for a daily reminder push, supplement/habit
   * items only; null means no reminder. Set from the Manage page. The
   * server also tracks a `reminder_last_sent_date` dedupe stamp, but that's
   * cron-only bookkeeping this type deliberately never carries — see
   * setItemReminderTimeAndSync in lib/supabase/sync.ts for why. */
  reminderTime: string | null;
  /** Workout items only — what a logged value for this exercise means (kg,
   * minutes, reps). Null for every other type, and for a workout item
   * that predates units (treated as "kg" wherever it's read — see
   * WORKOUT_UNITS' own comment). */
  unit: WorkoutUnit | null;
}

/** One log entry for an item on a given day — Supabase's `<type>_logs` tables. */
export interface RawLog {
  /** The natural dedupe/merge key. */
  identity: string;
  itemIdentity: string;
  itemType: ItemType;
  date: string; // YYYY-MM-DD
  /** Recorded numeric value (count, minutes, etc.) — may be 0. */
  value: number | null;
  /** ISO timestamp used to resolve merge conflicts / order same-day entries. */
  updatedAt: string | null;
  /** "Breakfast" | "Lunch" | "Dinner" | "Snack" — set from the Log page's
   * meal selector, independent of when the tap actually happened, so
   * logging breakfast at night still files it as breakfast. Food only. */
  mealTag: string | null;
  /** Set when this log was created by logging a food product rather than
   * the ingredient directly — purely descriptive, never required. Food
   * only, like mealTag. */
  productId: string | null;
}

/** A user-defined category — Supabase's `categories` table, shared across
 * all four item types (food, supplement, habit, outcome). */
export interface RawCategory {
  id: string;
  itemType: ItemType;
  name: string;
  /** Optional custom icon / colour keys (customIcons.tsx). Display-only,
   * shown on the Settings category chip. */
  icon: string | null;
  color: string | null;
  /** Position the user dragged it to in Settings; unset sorts A–Z after
   * the ordered ones (see categoryOrder.ts). */
  sortOrder?: number | null;
}

/** A free-text note tied to a specific item + day — Supabase's `<type>_diary` tables. */
export interface RawDiaryEntry {
  identity: string;
  itemIdentity: string;
  itemType: ItemType;
  date: string;
  content: string | null;
  title: string | null;
  updatedAt: string | null;
}

/** The colour / symptom / floatation / characteristic chips a user can
 * add, rename or hide from Settings live in the `stool_options` table.
 * These are the built-in lists shown to anyone who hasn't customised the
 * respective `kind` yet (and the set the first edit materializes). Logged
 * values are plain strings — a hidden or imported one stays intact. */
export type StoolOptionKind = "color" | "symptom" | "floatation" | "characteristic";

export const DEFAULT_STOOL_COLORS = ["Brown", "Dark Brown", "Light Brown", "Green", "Yellow", "Black", "Pale"];

/** Hex dot shown next to each built-in colour; a custom colour carries its
 * own `swatch` on the `stool_options` row. */
export const STOOL_COLOR_SWATCH: Record<string, string> = {
  Brown: "#8a5a34",
  "Dark Brown": "#4f3420",
  "Light Brown": "#b98a58",
  Green: "#4a7a5c",
  Yellow: "#d1ab3e",
  Black: "#2b2b2b",
  Pale: "#cabfa8",
};

export const DEFAULT_STOOL_SYMPTOMS = [
  "Abdominal cramps",
  "Anal cramping",
  "Anal pressure",
  "Bleeding",
  "Burning sensation",
  "Excessive flatulence",
  "Incomplete evacuation",
  "Mucus",
  "Tense pelvic floor",
  "Urgency",
  "Visible food particles",
];

export const DEFAULT_STOOL_FLOATATIONS = ["Floats", "Partially Floats"];

/** Properties of the stool / the act itself. Was three fixed booleans
 * (`isSmelly` / `isSticky` / `isStraining`) until 2026-09-09. */
export const DEFAULT_STOOL_CHARACTERISTICS = ["Smelly", "Sticky", "Straining"];

/** Paper-cleanliness grades plus the non-paper methods — one flat list, so
 * a single movement can record "Paper – dirty" and "Water and soap"
 * together. Not user-editable (unlike the four lists above). */
export const HYGIENE_OPTIONS = ["Clean", "Slightly Dirty", "Dirty", "Very Dirty", "Water", "Water and soap", "Wet wipes"] as const;
export type HygieneOption = (typeof HYGIENE_OPTIONS)[number];

/** How much stool there was — counted in pellets for hard, separate lumps,
 * in pieces otherwise. One pick of each per movement, since a movement can
 * have both; not user-editable. */
export const STOOL_PELLET_AMOUNTS = ["1 pellet", "2–3 pellets", "3–6 pellets", "6–10 pellets", "More than 10 pellets"] as const;
export const STOOL_PIECE_AMOUNTS = ["1–2 pieces", "2–3 pieces", "More than 3 pieces"] as const;
export type StoolPieceAmount = (typeof STOOL_PIECE_AMOUNTS)[number];
export type StoolAmount = (typeof STOOL_PELLET_AMOUNTS)[number] | StoolPieceAmount;

/** How big those pellets or pieces were. */
export const STOOL_SIZES = ["Small", "Medium", "Large"] as const;
export type StoolSize = (typeof STOOL_SIZES)[number];

/**
 * One bowel movement — Supabase's `stool_logs` table. Its own first-class
 * log type, not an "outcome" item with a subcategory hack: no name, no
 * category, no archive state, and (unlike the other four types) more than
 * one entry per day is normal, ordered by `loggedAt`.
 */
export interface RawStoolLog {
  id: string;
  date: string;
  loggedAt: string;
  /** One or more of 1–7 — a single bowel movement can include more than one
   * consistency (e.g. both a Type 1 and a Type 3 piece), so this is never
   * collapsed to a single value. Always has at least one score: a day with
   * no bowel movement is simply no row, not a typeless one. */
  bristolScores: number[];
  color: string | null;
  /** Unset (null) means neither observed — a normal sinking stool isn't
   * itself trackable, only the two notable states are. */
  floatation: string | null;
  /** How many pellets — null if not logged. Entries without a `pieceAmount`
   * may hold a piece count here instead. */
  amount: StoolAmount | null;
  /** How many pieces, alongside any pellets — null if not logged. */
  pieceAmount: StoolPieceAmount | null;
  /** How big they were — null if not logged. */
  size: StoolSize | null;
  /** Properties of the stool / the act — "Smelly", "Sticky", "Straining"
   * by default, editable from Settings. Empty if none logged. */
  characteristics: string[];
  /** Paper cleanliness grade(s) and/or method(s) used — empty if not logged. */
  hygiene: HygieneOption[];
  /** Symptoms tied to this movement — empty if none logged. General
   * symptoms (bloating, fatigue, …) live on the Symptoms tab instead. */
  symptoms: string[];
  timeOnToiletMinutes: number | null;
  note: string | null;
  updatedAt: string | null;
}

/** One row of the canonical, long-format analytical dataset. */
export interface CanonicalEvent {
  /** = the source RawLog identity; primary key for storage/merge. */
  id: string;
  date: string; // YYYY-MM-DD
  item: string;
  itemType: ItemType;
  category: string;
  value: number | null;
  /** value > 0. */
  completed: boolean;
  /** Whether the source item is currently archived — never affects inclusion
   * here (archived items keep their full history in every analysis), only
   * lets a UI group by active/archived. */
  isArchived: boolean;
  source: "item-log";
  itemIdentity: string;
  note: string | null;
  updatedAt: string | null;
  mealTag: string | null;
}
