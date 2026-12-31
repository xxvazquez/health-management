import { supabase } from "@/lib/supabase/client";
import { fetchPaged } from "@/lib/supabase/paged";

/** Every table the export reads, with the column that scopes a row to the
 * signed-in user. The database only gives a person their own rows; asking for
 * them by owner too keeps others' out even if one of its rules were wrong.
 * Tables without such a column are in `RELATED_TABLES`, and the test lists
 * those left out on purpose. */
export const TABLES: { table: string; owner: string }[] = [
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
  { table: "supplement_paper_days", owner: "user_id" },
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
];

/** What two linked people share at home, whoever of them added it. */
const HOME_TABLES = ["home_tasks", "home_sheet_pages", "home_settings"] as const;

/** Tables scoped some other way: messages you sent or received, the
 * checklist lines of your own household reminders, your routines, and the
 * home of both people: its tasks and every entry on them (yours, your
 * partner's and ones done together). The routines of a partner are left out. */
export const RELATED_TABLES = ["notes", "household_task_subitems", ...HOME_TABLES, "home_task_entries"] as const;

/** Primary keys of the tables that have no `id` column, so paging can
 * order by something unique. */
export const KEY_COLUMNS: Record<string, string[]> = {
  food_product_ingredients: ["product_id", "item_id"],
  recipe_ingredients: ["recipe_id", "item_id"],
  meals: ["date", "meal_tag"],
  supplement_paper_days: ["item_id", "date"],
  checkins: ["date"],
  coffee_settings: ["user_id"],
  color_palette: ["user_id"],
  user_preferences: ["user_id"],
  habit_reminders: ["domain"],
  care_entry_specialties: ["entry_id", "specialty_id"],
  care_entry_files: ["entry_id", "drive_file_id"],
  weight_target: ["user_id"],
  home_settings: ["owner_id"],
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

/** Whoever is linked with this person. */
async function partnersOf(userId: string): Promise<string[]> {
  const links = [...(await fetchAll("partner_links", "user_a_id", userId)), ...(await fetchAll("partner_links", "user_b_id", userId))] as { user_a_id: string; user_b_id: string }[];
  return links.map(({ user_a_id, user_b_id }) => (user_a_id === userId ? user_b_id : user_a_id));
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
  const partners = await partnersOf(userId);
  for (const table of HOME_TABLES) {
    const theirs = (await fetchAll(table, "owner_id", partners)) as { is_shared?: boolean }[];
    tables[table] = [...(await fetchAll(table, "owner_id", userId)), ...(table === "home_tasks" ? theirs.filter((task) => task.is_shared === true) : theirs)];
  }
  const homeTaskIds = (tables.home_tasks as { id: string }[]).map((t) => t.id);
  tables.home_task_entries = [];
  for (let i = 0; i < homeTaskIds.length; i += 200) {
    tables.home_task_entries.push(...(await fetchAll("home_task_entries", "task_id", homeTaskIds.slice(i, i + 200))));
  }
  for (const table of RELATED_TABLES) totalRows += tables[table].length;
  return { exportedAt: new Date().toISOString(), userId, tables, totalRows };
}

export function downloadFile(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
