import { equal, merge } from "./merge";

export type Row = Record<string, unknown>;

interface Table {
  /** The columns that say which record it is, next to its owner. */
  key: readonly string[];
  /** False when the table has no updated_at to tell two versions apart. */
  versioned: boolean;
  /** A column holding many settings. Different ones changed on two devices go together. */
  settings?: string;
}

/** Everything Day keeps. Each table belongs to one person through user_id. */
export const TABLES = {
  categories: { key: ["id"], versioned: false },
  symptom_items: { key: ["id"], versioned: true },
  symptom_logs: { key: ["id"], versioned: true },
  supplement_items: { key: ["id"], versioned: true },
  supplement_logs: { key: ["id"], versioned: true },
  supplement_paper_days: { key: ["item_id", "date"], versioned: false },
  habit_items: { key: ["id"], versioned: true },
  habit_logs: { key: ["id"], versioned: true },
  workout_items: { key: ["id"], versioned: true },
  workout_logs: { key: ["id"], versioned: true },
  food_items: { key: ["id"], versioned: true },
  food_logs: { key: ["id"], versioned: true },
  meals: { key: ["date", "meal_tag"], versioned: true },
  stool_logs: { key: ["id"], versioned: true },
  stool_options: { key: ["id"], versioned: true },
  period_logs: { key: ["date"], versioned: true },
  checkins: { key: ["date"], versioned: true },
  blood_pressure: { key: ["id"], versioned: true },
  journal_entries: { key: ["id"], versioned: true },
  home_tasks: { key: ["id"], versioned: true },
  home_task_entries: { key: ["id"], versioned: false },
  user_preferences: { key: [], versioned: true, settings: "prefs" },
} as const satisfies Record<string, Table>;

export type TableName = keyof typeof TABLES;
export const TABLE_NAMES = Object.keys(TABLES) as TableName[];

/** The column that points to a record of another table, by its id. */
export const LINKS: Partial<Record<TableName, readonly [string, TableName]>> = {
  symptom_logs: ["item_id", "symptom_items"],
  symptom_items: ["category_id", "categories"],
  workout_logs: ["item_id", "workout_items"],
  workout_items: ["category_id", "categories"],
  home_task_entries: ["task_id", "home_tasks"],
};

/** Two of these are the same thing if these columns are the same, and their name if they have one. */
const SAME_BY: Partial<Record<TableName, readonly string[]>> = { categories: ["item_type"], workout_items: ["unit"], stool_options: ["kind", "label"] };

/** The same name to the database, which looks at neither capitals nor the spaces around it. */
export const sameName = (a: Row, b: Row) => String(a.name).trim().toLowerCase() === String(b.name).trim().toLowerCase();

/** Whether two records that were added apart are one thing, so that joining them mixes up nothing. */
export function sameThing(table: TableName, a: Row, b: Row): boolean {
  const by = SAME_BY[table];
  return by !== undefined && by.every((column) => a[column] === b[column]) && sameName(a, b);
}

/** Filled in by the database, so never sent. */
const GENERATED = new Set(["name_key"]);

export function keyOf(table: TableName, row: Row): string {
  return JSON.stringify(
    TABLES[table].key.map((column) => {
      const value = row[column];
      if (typeof value !== "string" || !value) throw new Error(`A ${table} record needs its ${column}`);
      return value;
    }),
  );
}

export function sendable(row: Row): Row {
  return Object.fromEntries(Object.entries(row).filter(([column]) => !GENERATED.has(column)));
}

const TIME = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/;

function sameValue(a: unknown, b: unknown): boolean {
  if (typeof a === "string" && typeof b === "string" && TIME.test(a) && TIME.test(b)) return Date.parse(a) === Date.parse(b);
  return equal(a, b);
}

/** Whether the server's record holds every value of this one. The time of
 * saving doesn't count. */
export function sameContent(mine: Row, theirs: Row): boolean {
  return Object.keys(sendable(mine)).every((column) => column === "updated_at" || sameValue(mine[column], theirs[column]));
}

export const hasSettings = (table: TableName) => "settings" in TABLES[table];

/** My record with their changes to other settings taken in. Null when there
 * are none to take in this way, or both changed the same one. */
export function together(table: TableName, base: Row | null, mine: Row, theirs: Row): Row | null {
  const { settings }: Table = TABLES[table];
  if (!settings) return null;
  const both = merge(base?.[settings], mine[settings], theirs[settings]);
  return both && { ...mine, [settings]: both.value };
}
