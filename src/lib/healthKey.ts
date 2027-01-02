import { supabase } from "./supabase/client";

/** The key with which a Shortcut may send blood pressure from Apple Health, and when it last did. */
export interface HealthKey {
  token: string;
  last_used_at: string | null;
}

const keys = () => supabase!.from("health_import_tokens");
const WHAT = "token, last_used_at";

export async function healthKeyOf(owner: string): Promise<HealthKey | null> {
  const { data, error } = await keys().select(WHAT).eq("owner_id", owner).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function makeHealthKey(owner: string): Promise<HealthKey> {
  const token = [...crypto.getRandomValues(new Uint8Array(24))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const { data, error } = await keys().insert({ token, owner_id: owner }).select(WHAT).single();
  if (error) throw new Error(error.message);
  return data;
}

/** From then on nothing can be sent with it. */
export async function deleteHealthKey(owner: string): Promise<void> {
  const { error } = await keys().delete().eq("owner_id", owner);
  if (error) throw new Error(error.message);
}
