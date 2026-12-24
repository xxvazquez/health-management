export type Row = Record<string, unknown>;

interface Table {
  /** The columns that say which record it is, next to its owner. */
  key: readonly string[];
  /** False when the table has no updated_at to tell two versions apart. */
  versioned: boolean;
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
  food_items: { key: ["id"], versioned: true },
  food_logs: { key: ["id"], versioned: true },
  meals: { key: ["date", "meal_tag"], versioned: true },
  stool_logs: { key: ["id"], versioned: true },
  stool_options: { key: ["id"], versioned: true },
  period_logs: { key: ["date"], versioned: true },
  checkins: { key: ["date"], versioned: true },
  blood_pressure: { key: ["id"], versioned: true },
  journal_entries: { key: ["id"], versioned: true },
  user_preferences: { key: [], versioned: true },
} as const satisfies Record<string, Table>;

export type TableName = keyof typeof TABLES;
export const TABLE_NAMES = Object.keys(TABLES) as TableName[];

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
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/** Whether the server's record holds every value of this one. The time of
 * saving doesn't count. */
export function sameContent(mine: Row, theirs: Row): boolean {
  return Object.keys(sendable(mine)).every((column) => column === "updated_at" || sameValue(mine[column], theirs[column]));
}
