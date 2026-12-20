import { supabase } from "./client";
import { fetchPaged } from "./paged";

/** Days whose supplements were entered from the paper sheet (Paper log).
 * The doses themselves are ordinary `supplement_logs` rows; a day here
 * means a supplement with no record that day was not taken. */
export const PAPER_DAYS_TABLE = "supplement_paper_days";

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export async function fetchSupplementPaperDays(): Promise<string[]> {
  if (!supabase) return [];
  const client = supabase;
  const userId = await currentUserId();
  if (!userId) return [];
  const rows = await fetchPaged<Record<string, unknown>>((from, to) =>
    client.from(PAPER_DAYS_TABLE).select("date").eq("user_id", userId).order("date").range(from, to),
  );
  return rows.flatMap((r) => (typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? [r.date] : []));
}
