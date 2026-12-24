import type { Session } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;

/** Where the sign-in is kept in localStorage: the key supabase-js derives by
 * default, set explicitly so it can be read without waiting on the client. */
export const AUTH_STORAGE_KEY = url ? `sb-${new URL(url).hostname.split(".")[0]}-auth-token` : null;

/** The sign-in saved on this device, expired or not, or null. Signing out
 * removes it. */
export function savedSession(): Session | null {
  if (!AUTH_STORAGE_KEY || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session> | null;
    return parsed?.refresh_token && parsed.user?.id ? (parsed as Session) : null;
  } catch {
    return null;
  }
}
