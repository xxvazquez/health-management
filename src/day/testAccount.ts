import { vi } from "vitest";

/** Signing in without a database, for tests. */
export const auth = {
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  tell: (() => undefined) as (event: string, session: unknown) => void,
};

export const session = { user: { id: "me", email: "me@example.com" } };

export const client = {
  supabaseUrl: "https://project.example",
  supabase: {
    auth: {
      ...auth,
      onAuthStateChange: (tell: typeof auth.tell) => {
        auth.tell = tell;
        return { data: { subscription: { unsubscribe: () => undefined } } };
      },
    },
    from: () => {
      throw new Error("No connection");
    },
  },
};
