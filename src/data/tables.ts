import { equal, merge } from "./merge";

export type Row = Record<string, unknown>;

interface Table {
  /** The columns that say which record it is, next to its owner. */
  key: readonly string[];
  /** False when the table has no updated_at to tell two versions apart. */
  versioned: boolean;
  /** A column holding many settings. Different ones changed on two devices go together. */
  settings?: string;
  /** Belongs to two linked people, and the database gives it to both. Its user_id
   * is only on the device: whoever is signed in there. */
  shared?: boolean;
  /** Different columns changed on two devices go together, and so do different values inside one that holds several. */
  columns?: boolean;
  /** Never asks which of two versions to keep: what was changed here goes into the server's record, and what was deleted there stays deleted.
   * These are the columns that change, which tell two versions apart. */
  quiet?: readonly string[];
}

/** Everything Day keeps. A table belongs to one person through user_id, unless it is shared. */
export const TABLES = {
  categories: { key: ["id"], versioned: false },
  symptom_items: { key: ["id"], versioned: true },
  symptom_logs: { key: ["id"], versioned: true },
  symptom_diary: { key: ["id"], versioned: true },
  supplement_items: { key: ["id"], versioned: true },
  supplement_logs: { key: ["id"], versioned: true },
  supplement_paper_days: { key: ["item_id", "date"], versioned: false },
  habit_items: { key: ["id"], versioned: true },
  habit_logs: { key: ["id"], versioned: true },
  workout_items: { key: ["id"], versioned: true, columns: true },
  workout_logs: { key: ["id"], versioned: true, columns: true },
  food_items: { key: ["id"], versioned: true },
  food_logs: { key: ["id"], versioned: true },
  meals: { key: ["date", "meal_tag"], versioned: true },
  stool_logs: { key: ["id"], versioned: true },
  stool_options: { key: ["id"], versioned: true },
  period_logs: { key: ["date"], versioned: true },
  checkins: { key: ["date"], versioned: true, columns: true },
  blood_pressure: { key: ["id"], versioned: true },
  journal_entries: { key: ["id"], versioned: true },
  home_tasks: { key: ["id"], versioned: true, shared: true, columns: true },
  home_task_entries: { key: ["id"], versioned: false, shared: true },
  home_sheet_pages: { key: ["id"], versioned: true, shared: true, columns: true },
  home_settings: { key: ["owner_id"], versioned: true, shared: true, settings: "prefs" },
  partner_links: { key: ["id"], versioned: false, shared: true },
  notes: { key: ["id"], versioned: false, shared: true, quiet: ["sender_read_at", "recipient_read_at", "sender_favourited", "recipient_favourited", "sender_tapback", "recipient_tapback"] },
  user_preferences: { key: [], versioned: true, settings: "prefs" },
} as const satisfies Record<string, Table>;

export type TableName = keyof typeof TABLES;
export const TABLE_NAMES = Object.keys(TABLES) as TableName[];

/** The column that points to a record of another table, by its id. */
export const LINKS: Partial<Record<TableName, readonly [string, TableName]>> = {
  symptom_logs: ["item_id", "symptom_items"],
  symptom_diary: ["item_id", "symptom_items"],
  symptom_items: ["category_id", "categories"],
  workout_logs: ["item_id", "workout_items"],
  workout_items: ["category_id", "categories"],
  food_logs: ["item_id", "food_items"],
  food_items: ["category_id", "categories"],
  home_task_entries: ["task_id", "home_tasks"],
  notes: ["thread_root_id", "notes"],
};

/** Two of these are the same thing if these columns are the same, and their name if they have one. A symptom has the same group too, which says whether it is a tap, a slider or a one-off. */
const SAME_BY: Partial<Record<TableName, readonly string[]>> = { categories: ["item_type"], workout_items: ["unit"], stool_options: ["kind", "label"], home_sheet_pages: ["owner_id", "kind"], food_items: [], symptom_items: ["category_id"] };

/** The same name to the database, which looks at neither capitals nor the spaces around it. */
export const sameName = (a: Row, b: Row) => String(a.name).trim().toLowerCase() === String(b.name).trim().toLowerCase();

/** Whether two records that were added apart are one thing, so that joining them mixes up nothing. */
export function sameThing(table: TableName, a: Row, b: Row): boolean {
  const by = SAME_BY[table];
  return by !== undefined && by.every((column) => a[column] === b[column]) && sameName(a, b);
}

/** Filled in by the database or by the emails, so never sent. */
const GENERATED = new Set(["name_key", "reminded_on"]);
/** Also filled in by the database, in one table only. A message has the hour it reached the database, so the order is the same on both phones. */
const GENERATED_IN: Partial<Record<TableName, readonly string[]>> = { notes: ["created_at", "last_message_at"] };

export function keyOf(table: TableName, row: Row): string {
  return JSON.stringify(
    TABLES[table].key.map((column) => {
      const value = row[column];
      if (typeof value !== "string" || !value) throw new Error(`A ${table} record needs its ${column}`);
      return value;
    }),
  );
}

export function sendable(table: TableName, row: Row): Row {
  return Object.fromEntries(Object.entries(row).filter(([column]) => !GENERATED.has(column) && !GENERATED_IN[table]?.includes(column)));
}

const TIME = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/;

function sameValue(a: unknown, b: unknown): boolean {
  if (typeof a === "string" && typeof b === "string" && TIME.test(a) && TIME.test(b)) return Date.parse(a) === Date.parse(b);
  return equal(a, b);
}

/** Whether the server's record holds every value of this one. The time of
 * saving doesn't count. */
export function sameContent(table: TableName, mine: Row, theirs: Row): boolean {
  return Object.keys(sendable(table, mine)).every((column) => column === "updated_at" || sameValue(mine[column], theirs[column]));
}

export const hasSettings = (table: TableName) => "settings" in TABLES[table];
export const isShared = (table: TableName) => "shared" in TABLES[table];
/** The columns that tell two versions of a quiet record apart. */
export const quietColumns = (table: TableName) => (TABLES[table] as Table).quiet;
/** Whether changes from two devices can go together in one record. */
export const canMerge = (table: TableName) => hasSettings(table) || "columns" in TABLES[table] || quietColumns(table) !== undefined;

/** The place in a list isn't worth a question: the latest one counts. */
const PLACE = "sort_order";
const compared = (table: TableName, row: Row | null): Row => Object.fromEntries(Object.entries(sendable(table, row ?? {})).filter(([column]) => column !== "updated_at" && column !== PLACE));

/** My record with their changes to other settings, or other columns, taken in. Null when there
 * are none to take in this way, or both changed the same one. */
export function together(table: TableName, base: Row | null, mine: Row, theirs: Row): Row | null {
  const { settings, columns, quiet }: Table = TABLES[table];
  if (quiet) return { ...theirs, ...Object.fromEntries(quiet.filter((column) => column in mine && !sameValue(mine[column], base?.[column])).map((column) => [column, mine[column]])) };
  if (columns) {
    const both = merge(compared(table, base), compared(table, mine), compared(table, theirs));
    return both && { ...theirs, ...(both.value as Row), [PLACE]: mine[PLACE] === base?.[PLACE] ? theirs[PLACE] : mine[PLACE], updated_at: mine.updated_at };
  }
  if (!settings) return null;
  const both = merge(base?.[settings], mine[settings], theirs[settings]);
  return both && { ...mine, [settings]: both.value };
}
