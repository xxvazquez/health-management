import JSZip from "jszip";
import { supabase } from "@/lib/supabase/client";
import { fetchPaged } from "@/lib/supabase/paged";


/** Every table the export reads, with the column that scopes a row to the
 * signed-in user. The filter is applied explicitly rather than trusting
 * row-level security alone — same defence as sync.ts's `fetchAllRows`: RLS
 * is the real boundary, but a table whose policy is ever missing or
 * mis-scoped on the live project would otherwise hand this export another
 * account's rows. Tables with no single owner column are in
 * `RELATED_TABLES`; `NOT_EXPORTED` in the test lists every table that's
 * deliberately skipped. */
const TABLES: { table: string; owner: string }[] = [
  { table: "categories", owner: "user_id" },
  { table: "food_items", owner: "user_id" },
  { table: "supplement_items", owner: "user_id" },
  { table: "symptom_items", owner: "user_id" },
  { table: "habit_items", owner: "user_id" },
  { table: "workout_items", owner: "user_id" },
  { table: "food_products", owner: "user_id" },
  { table: "food_product_ingredients", owner: "user_id" },
  { table: "food_logs", owner: "user_id" },
  { table: "meals", owner: "user_id" },
  { table: "checkins", owner: "user_id" },
  { table: "recipes", owner: "user_id" },
  { table: "recipe_ingredients", owner: "user_id" },
  { table: "food_nutrition_groups", owner: "user_id" },
  { table: "coffee_items", owner: "user_id" },
  { table: "coffee_logs", owner: "user_id" },
  { table: "coffee_options", owner: "user_id" },
  { table: "coffee_settings", owner: "user_id" },
  { table: "habit_reminders", owner: "user_id" },
  { table: "supplement_logs", owner: "user_id" },
  { table: "symptom_logs", owner: "user_id" },
  { table: "habit_logs", owner: "user_id" },
  { table: "workout_logs", owner: "user_id" },
  { table: "workout_plans", owner: "user_id" },
  { table: "food_diary", owner: "user_id" },
  { table: "supplement_diary", owner: "user_id" },
  { table: "supplement_month_totals", owner: "user_id" },
  { table: "symptom_diary", owner: "user_id" },
  { table: "habit_diary", owner: "user_id" },
  { table: "workout_diary", owner: "user_id" },
  { table: "stool_logs", owner: "user_id" },
  { table: "stool_options", owner: "user_id" },
  { table: "period_logs", owner: "user_id" },
  { table: "journal_entries", owner: "user_id" },
  { table: "personal_notes", owner: "user_id" },
  { table: "personal_items", owner: "user_id" },
  { table: "reminder_lists", owner: "user_id" },
  { table: "personal_tasks", owner: "user_id" },
  { table: "personal_task_completions", owner: "user_id" },
  { table: "personal_task_subitems", owner: "user_id" },
  { table: "doctor_specialties", owner: "user_id" },
  { table: "doctors", owner: "user_id" },
  { table: "doctor_appointments", owner: "user_id" },
  { table: "doctor_appointment_tasks", owner: "user_id" },
  { table: "care_entries", owner: "user_id" },
  { table: "care_entry_specialties", owner: "user_id" },
  { table: "care_entry_files", owner: "user_id" },
  { table: "lab_panels", owner: "user_id" },
  { table: "lab_markers", owner: "user_id" },
  { table: "lab_results", owner: "user_id" },
  { table: "blood_pressure", owner: "user_id" },
  { table: "weight_logs", owner: "user_id" },
  { table: "weight_target", owner: "user_id" },
  { table: "color_palette", owner: "user_id" },
  { table: "user_preferences", owner: "user_id" },
  { table: "wishlist_categories", owner: "owner_id" },
  { table: "wishlist_items", owner: "owner_id" },
  { table: "household_notes", owner: "owner_id" },
  { table: "household_tasks", owner: "owner_id" },
  { table: "household_task_completions", owner: "completed_by" },
  { table: "household_items", owner: "owner_id" },
  { table: "household_codes", owner: "owner_id" },
  { table: "home_tasks", owner: "owner_id" },
  { table: "home_sheet_pages", owner: "owner_id" },
];

/** Tables scoped some other way: messages you sent or received, the
 * checklist lines of your own household reminders, and every entry on your
 * own Home tasks (yours, your partner's and ones done together). */
const RELATED_TABLES = ["notes", "household_task_subitems", "home_task_entries"] as const;

/** Every exported table in an order where a row's foreign keys point only
 * at tables earlier in the list, so a restore can insert front to back. */
export const RESTORE_ORDER: string[] = [...TABLES.map((t) => t.table), ...RELATED_TABLES];

/** The column that marks a row as the signed-in user's, for tables that
 * have one. */
export const OWNER_COLUMN: Record<string, string> = Object.fromEntries(TABLES.map((t) => [t.table, t.owner]));

/** The same tables grouped into the sections the app presents, for the
 * per-section CSV picker. Every table in `TABLES` appears exactly once
 * here (guarded by a test). */
export const EXPORT_SECTIONS: { label: string; tables: string[] }[] = [
  { label: "Everything", tables: [...TABLES.map((t) => t.table), ...RELATED_TABLES] },
  { label: "Food", tables: ["food_items", "food_logs", "food_diary", "meals", "food_products", "food_product_ingredients", "recipes", "recipe_ingredients", "food_nutrition_groups"] },
  { label: "Symptoms", tables: ["symptom_items", "symptom_logs", "symptom_diary"] },
  { label: "Supplements", tables: ["supplement_items", "supplement_logs", "supplement_diary", "supplement_month_totals"] },
  { label: "Habits", tables: ["habit_items", "habit_logs", "habit_diary"] },
  { label: "Workout", tables: ["workout_items", "workout_logs", "workout_diary", "workout_plans"] },
  { label: "Stool", tables: ["stool_logs", "stool_options"] },
  { label: "Cycle", tables: ["period_logs"] },
  { label: "Coffee", tables: ["coffee_items", "coffee_logs", "coffee_options", "coffee_settings"] },
  { label: "Categories, colours and reminders", tables: ["categories", "color_palette", "user_preferences", "habit_reminders"] },
  { label: "Journal", tables: ["journal_entries"] },
  { label: "Daily check-in", tables: ["checkins"] },
  {
    label: "Personal notes & reminders",
    tables: ["personal_notes", "reminder_lists", "personal_tasks", "personal_task_completions", "personal_task_subitems", "personal_items"],
  },
  {
    label: "Medical",
    tables: ["doctor_specialties", "doctors", "doctor_appointments", "doctor_appointment_tasks", "care_entries", "care_entry_specialties", "care_entry_files"],
  },
  { label: "Labs", tables: ["lab_panels", "lab_markers", "lab_results"] },
  { label: "Vitals", tables: ["blood_pressure", "weight_logs", "weight_target"] },
  { label: "Messages", tables: ["notes"] },
  { label: "Wishlist", tables: ["wishlist_categories", "wishlist_items"] },
  { label: "Home tasks", tables: ["home_tasks", "home_task_entries", "home_sheet_pages"] },
  {
    label: "Household",
    tables: ["household_notes", "household_tasks", "household_task_completions", "household_task_subitems", "household_items", "household_codes"],
  },
];

/** Primary keys of the tables that have no `id` column, so paging can
 * order by something unique. */
const KEY_COLUMNS: Record<string, string[]> = {
  food_product_ingredients: ["product_id", "item_id"],
  recipe_ingredients: ["recipe_id", "item_id"],
  meals: ["date", "meal_tag"],
  checkins: ["date"],
  coffee_settings: ["user_id"],
  color_palette: ["user_id"],
  user_preferences: ["user_id"],
  habit_reminders: ["domain"],
  care_entry_specialties: ["entry_id", "specialty_id"],
  care_entry_files: ["entry_id", "drive_file_id"],
  weight_target: ["user_id"],
  food_nutrition_groups: ["item"],
};

async function fetchAll(table: string, column: string, values: string | string[]): Promise<unknown[]> {
  const client = supabase;
  if (!client) return [];
  if (Array.isArray(values) && values.length === 0) return [];
  return fetchPaged((from, to) => {
    const query = client.from(table).select("*");
    let scoped = Array.isArray(values) ? query.in(column, values) : query.eq(column, values);
    for (const key of KEY_COLUMNS[table] ?? ["id"]) scoped = scoped.order(key);
    return scoped.range(from, to);
  });
}

export interface ExportBundle {
  exportedAt: string;
  userId: string;
  tables: Record<string, unknown[]>;
  totalRows: number;
}

/** Pulls every owned row across the schema into one bundle. Tables are
 * read one after another to keep the request rate gentle. */
export async function buildExport(userId: string): Promise<ExportBundle> {
  const tables: Record<string, unknown[]> = {};
  let totalRows = 0;
  for (const { table, owner } of TABLES) {
    const rows = await fetchAll(table, owner, userId);
    tables[table] = rows;
    totalRows += rows.length;
  }

  const sent = (await fetchAll("notes", "sender_id", userId)) as { id: string }[];
  const received = (await fetchAll("notes", "recipient_id", userId)) as { id: string }[];
  const sentIds = new Set(sent.map((n) => n.id));
  tables.notes = [...sent, ...received.filter((n) => !sentIds.has(n.id))];

  const taskIds = (tables.household_tasks as { id: string }[]).map((t) => t.id);
  tables.household_task_subitems = [];
  for (let i = 0; i < taskIds.length; i += 200) {
    tables.household_task_subitems.push(...(await fetchAll("household_task_subitems", "task_id", taskIds.slice(i, i + 200))));
  }
  const homeTaskIds = (tables.home_tasks as { id: string }[]).map((t) => t.id);
  tables.home_task_entries = [];
  for (let i = 0; i < homeTaskIds.length; i += 200) {
    tables.home_task_entries.push(...(await fetchAll("home_task_entries", "task_id", homeTaskIds.slice(i, i + 200))));
  }
  totalRows += tables.notes.length + tables.household_task_subitems.length + tables.home_task_entries.length;
  return { exportedAt: new Date().toISOString(), userId, tables, totalRows };
}

function triggerDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Hands the whole bundle to the browser as a downloaded .json file. */
export function downloadExport(bundle: ExportBundle): void {
  triggerDownload(
    `lauva-export-${bundle.exportedAt.slice(0, 10)}.json`,
    new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }),
  );
}

function csvCell(value: unknown): string {
  if (value == null) return "";
  const s = typeof value === "object" ? JSON.stringify(value) : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Flattens a table's rows to CSV — header is the union of every row's
 * keys, so a nullable column that's set on only some rows still gets a
 * column. */
export function rowsToCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const lines = [cols.map(csvCell).join(",")];
  for (const row of rows) lines.push(cols.map((c) => csvCell(row[c])).join(","));
  return lines.join("\n") + "\n";
}

function slugify(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Downloads a section's tables as CSV, always as one file: a single-table
 * section is a plain `.csv`, a multi-table one is a `.zip` of them. Returns
 * the number of tables written (0 = nothing logged there yet). */
export async function downloadSectionCsv(bundle: ExportBundle, section: { label: string; tables: string[] }): Promise<number> {
  const date = bundle.exportedAt.slice(0, 10);
  const present = section.tables
    .map((table) => ({ table, rows: (bundle.tables[table] ?? []) as Record<string, unknown>[] }))
    .filter(({ rows }) => rows.length > 0);
  if (present.length === 0) return 0;

  const slug = slugify(section.label);
  if (present.length === 1) {
    triggerDownload(`lauva-${slug}-${date}.csv`, new Blob([rowsToCsv(present[0].rows)], { type: "text/csv;charset=utf-8" }));
    return 1;
  }

  const zip = new JSZip();
  for (const { table, rows } of present) zip.file(`${table}.csv`, rowsToCsv(rows));
  triggerDownload(`lauva-${slug}-${date}.zip`, await zip.generateAsync({ type: "blob" }));
  return present.length;
}
