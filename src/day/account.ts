"use client";

import { useEffect, useState } from "react";
import type { Source } from "@/data/DataProvider";
import { supabaseServer } from "@/data/server";
import { openStore } from "@/data/store";
import { supabase, supabaseUrl } from "@/lib/supabase/client";
import { forgetDevice, tellOfMessage } from "@/lib/push";
import { forgetDrafts, hasDrafts } from "./messages/useDrafts";
import { forgetUnsaved, hasUnsaved } from "./parts/unsaved";
import { savedSession } from "@/lib/supabase/savedSession";
import { NO_CONNECTION } from "./parts/words";

/** Without a real project Day shows sample data. */
export const connected = Boolean(supabase && supabaseUrl && !new URL(supabaseUrl).hostname.endsWith(".invalid"));

export interface Account {
  id: string;
  email: string;
}
/** Whose records these are: the first letter of their email, or D for the demo. */
export const initialOf = (account?: Account) => (account?.email ?? "Demo").charAt(0).toUpperCase();

/** What the link in a password email brought: a new password to set, a link too old to use, or nothing. */
export type Link = "new password" | "expired" | null;

/** Read as soon as the app loads, because signing in with the link clears it from the address. */
const arrived: Link = (() => {
  if (typeof window === "undefined") return null;
  const given = new URLSearchParams(window.location.hash.slice(1));
  if (given.get("type") === "recovery") return "new password";
  return given.has("error_code") ? "expired" : null;
})();
export function useLink(): [Link, () => void] {
  const [link, setLink] = useState(arrived);
  return [link, () => setLink(null)];
}

/** Who is signed in: undefined until known, null when nobody is. */
export function useAccount(): Account | null | undefined {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  useEffect(() => {
    if (!supabase) return;
    let left = false;
    const show = (user: { id: string; email?: string } | null | undefined) => {
      if (!left) setAccount((now) => (user ? (now?.id === user.id ? now : { id: user.id, email: user.email ?? "" }) : null));
    };
    // Renewing an old sign-in takes long without a connection. Until that is
    // settled, whoever is saved on this device sees their records.
    void Promise.resolve(savedSession()).then((saved) => saved && show(saved.user));
    void supabase.auth.getSession().then(({ data }) => show(data.session?.user));
    // Without a connection the first event can say that nobody is signed in,
    // so only an actual signing out counts as that.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || session) show(session?.user);
    });
    return () => {
      left = true;
      data.subscription.unsubscribe();
    };
  }, []);
  return account;
}

const WRONG: Record<string, string> = {
  invalid_credentials: "That email and password don’t match.",
  over_email_send_rate_limit: "Too many emails. Try again later.",
  over_request_rate_limit: "Too many tries. Try again later.",
  weak_password: "That password is too easy to guess. Try a longer one.",
  same_password: "That’s the password you already have.",
};
/** What went wrong in words, or null when nothing did. A status of 0 means that no answer came at all. */
const inWords = (error: { code?: string; status?: number } | null, otherwise: string) => {
  if (!error) return null;
  return error.status === 0 ? NO_CONNECTION : (WRONG[error.code ?? ""] ?? `${otherwise} Try again in a moment.`);
};

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase!.auth.signInWithPassword({ email, password });
  return inWords(error, "Couldn’t sign in.");
}

/** Emails a link that comes back to this page. Doesn't say whether the email has an account. */
export async function askForLink(email: string): Promise<string | null> {
  const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` });
  return inWords(error, "Couldn’t send the link.");
}

export async function setPassword(password: string): Promise<string | null> {
  const { error } = await supabase!.auth.updateUser({ password });
  return inWords(error, "Couldn’t save the password.");
}

/** Whether something was typed that signing out takes away. */
export const hasTyped = (owner: string) => hasDrafts(owner) || hasUnsaved(owner);

/** Only on this device, and the records leave it too. With a change that wasn't sent yet all of them stay for the next time.
 * What was typed and not sent or saved goes in any case.
 * They also stay while the sign-in does, as when it is too old to end without a connection. */
export async function signOut(owner: string) {
  await forgetDevice(owner);
  await supabase!.auth.signOut({ scope: "local" });
  if (await savedSession()) return;
  forgetDrafts(owner);
  forgetUnsaved(owner);
  const store = await openStore();
  await store.forget(owner).finally(store.close);
}

/** The records of one person, on this device and in the database. */
export const openAccount = async (owner: string): Promise<Source> => ({ store: await openStore(), server: supabaseServer(supabase!, (table, { id }) => table === "notes" && tellOfMessage(id)), owner });
