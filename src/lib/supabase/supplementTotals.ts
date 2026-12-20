import { supabase } from "./client";
import { fetchPaged } from "./paged";
import { deleteDirect, upsertDirect } from "./directWrite";
import { createTimeOrderedId } from "@/lib/sortableId";

/** One month's doses of a supplement, counted off the printed sheet (Paper
 * log). A monthly record beside the daily `supplement_logs`, never split
 * into days. */
export interface SupplementMonthTotal {
  id: string;
  itemId: string;
  /** `YYYY-MM`. */
  month: string;
  doses: number;
  updatedAt: string;
}

const TABLE = "supplement_month_totals";

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

function toTotal(r: Record<string, unknown>): SupplementMonthTotal | null {
  const doses = typeof r.doses === "number" ? r.doses : Number(r.doses);
  if (typeof r.id !== "string" || typeof r.item_id !== "string" || typeof r.month !== "string" || typeof r.updated_at !== "string" || !Number.isInteger(doses) || doses < 0)
    return null;
  return { id: r.id, itemId: r.item_id, month: r.month.slice(0, 7), doses, updatedAt: r.updated_at };
}

export async function fetchSupplementMonthTotals(): Promise<SupplementMonthTotal[]> {
  if (!supabase) return [];
  const client = supabase;
  const userId = await currentUserId();
  if (!userId) return [];
  const rows = await fetchPaged<Record<string, unknown>>((from, to) =>
    client.from(TABLE).select("id, item_id, month, doses, updated_at").eq("user_id", userId).order("month").order("id").range(from, to),
  );
  return rows.map(toTotal).filter((t): t is SupplementMonthTotal => t !== null);
}

/** A new or changed total, keyed by its own id so a repeat save updates it. */
export function monthTotal(existing: SupplementMonthTotal | undefined, itemId: string, month: string, doses: number): SupplementMonthTotal {
  return { id: existing?.id ?? createTimeOrderedId(), itemId, month, doses, updatedAt: new Date().toISOString() };
}

export async function saveSupplementMonthTotal(total: SupplementMonthTotal): Promise<void> {
  const userId = await currentUserId();
  if (!userId) throw new Error("Sign in first.");
  await upsertDirect(userId, TABLE, total.id, { id: total.id, user_id: userId, item_id: total.itemId, month: `${total.month}-01`, doses: total.doses, updated_at: total.updatedAt });
}

export async function deleteSupplementMonthTotal(id: string): Promise<void> {
  const userId = await currentUserId();
  if (!userId) throw new Error("Sign in first.");
  await deleteDirect(userId, TABLE, id);
}
