"use client";

import { useEffect, useState } from "react";
import type { Source } from "@/data/DataProvider";
import { supabaseServer } from "@/data/server";
import { openStore } from "@/data/store";
import { supabase, supabaseUrl } from "@/lib/supabase/client";

/** Without a real project Day shows invented records. */
export const connected = Boolean(supabase && supabaseUrl && !new URL(supabaseUrl).hostname.endsWith(".invalid"));

export interface Account {
  id: string;
  email: string;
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

/** What went wrong in words, or null once signed in. */
export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase!.auth.signInWithPassword({ email, password });
  if (!error) return null;
  return error.code === "invalid_credentials" ? "That email and password don’t match." : "Couldn’t sign in. Try again in a moment.";
}

/** Only on this device. What wasn't sent yet stays here for the next time. */
export const signOut = () => supabase!.auth.signOut({ scope: "local" });

/** The records of one person, on this device and in the database. */
export const openAccount = async (owner: string): Promise<Source> => ({ store: await openStore(), server: supabaseServer(supabase!), owner });
