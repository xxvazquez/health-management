import { supabase } from "./client";
import { fetchPaged } from "./paged";

/** A supplement's days entered from the paper sheet (Paper log). The doses
 * themselves are ordinary `supplement_logs` rows; a row here means that
 * supplement, with no record that day, was not taken. Other supplements
 * aren't affected. */
export const PAPER_DAYS_TABLE = "supplement_paper_days";

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export interface PaperDay {
  itemIdentity: string;
  date: string;
}

export async function fetchSupplementPaperDays(): Promise<PaperDay[]> {
  if (!supabase) return [];
  const client = supabase;
  const userId = await currentUserId();
  if (!userId) return [];
  const rows = await fetchPaged<Record<string, unknown>>((from, to) =>
    client.from(PAPER_DAYS_TABLE).select("item_id, date").eq("user_id", userId).order("date").order("item_id").range(from, to),
  );
  return rows.flatMap((r) =>
    typeof r.item_id === "string" && r.item_id !== "" && typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? [{ itemIdentity: r.item_id, date: r.date }] : [],
  );
}

/** Paper days by supplement id. */
export function paperDaysByItem(days: readonly PaperDay[]): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>();
  for (const d of days) {
    const set = m.get(d.itemIdentity) ?? new Set<string>();
    set.add(d.date);
    m.set(d.itemIdentity, set);
  }
  return m;
}
