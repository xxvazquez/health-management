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

/** Any way of asking for a list, answered with an empty one. */
const nothing = () => {
  const query = { eq: () => query, order: () => query, range: () => query, abortSignal: async () => ({ data: [], error: null, status: 200, count: 0 }) };
  return query;
};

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
    /** An account without records, where nothing can be saved. */
    from: () => ({ select: nothing }),
  },
};
