import { createClient, isAuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";
import { AUTH_STORAGE_KEY, savedSession } from "./savedSession";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** False until the two public env vars are set — everything cloud-related
 * becomes a no-op rather than erroring, so the app works fully offline
 * before (or without) a Supabase project being set up. */
export const supabaseConfigured = Boolean(url && anonKey);

/** The project URL and anon key, exposed for the Wishlist "add from your
 * phone" panel, which shows the wishlist-share Edge Function endpoint and
 * the header a Share Sheet shortcut needs. Both are already public (the
 * anon key ships in the client bundle). */
export const supabaseUrl = url ?? null;
export const supabaseAnonKey = anonKey ?? null;

export const supabase: SupabaseClient | null = supabaseConfigured
  ? keepSignedIn(createClient(url as string, anonKey as string, { auth: { storageKey: AUTH_STORAGE_KEY as string } }))
  : null;

/** Without a connection an expired sign-in can't be renewed, and getSession()
 * then answers as if nobody were signed in, though the saved sign-in is still
 * good. This answers with the saved one, so the app doesn't treat a lost
 * connection as signing out. Requests sent with it are refused as expired and
 * tried again after it is renewed. */
export function keepSignedIn(client: SupabaseClient): SupabaseClient {
  const getSession = client.auth.getSession.bind(client.auth);
  client.auth.getSession = async () => {
    const result = await getSession();
    if (result.data.session || !isAuthRetryableFetchError(result.error)) return result;
    const saved = savedSession();
    return saved ? { data: { session: saved }, error: null } : result;
  };
  return client;
}
