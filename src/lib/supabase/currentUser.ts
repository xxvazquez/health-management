import { supabase } from "./client";
import { savedSession } from "./savedSession";

/** The signed-in person's id. Read from the sign-in saved on this device, so
 * a change is stored at once: getSession() first tries to renew an expired
 * sign-in, which without a connection takes up to half a minute. */
export async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const saved = savedSession();
  if (saved) return saved.user.id;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user.id ?? null;
}
