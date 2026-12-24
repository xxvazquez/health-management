// @vitest-environment jsdom
import { AuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
});
const { keepSignedIn, supabase } = await import("./client");
const { currentUserId } = await import("./currentUser");
const { AUTH_STORAGE_KEY } = await import("./savedSession");

const saved = { access_token: "a", refresh_token: "r", expires_at: 1, user: { id: "me" } };
const answering = (error: unknown) => keepSignedIn({ auth: { getSession: async () => ({ data: { session: null }, error }) } } as unknown as SupabaseClient);

beforeEach(() => window.localStorage.setItem(AUTH_STORAGE_KEY as string, JSON.stringify(saved)));

describe("an expired sign-in", () => {
  it("stays signed in when it can't be renewed for lack of a connection", async () => {
    const { data } = await answering(new AuthRetryableFetchError("Failed to fetch", 0)).auth.getSession();
    expect(data.session?.user.id).toBe("me");
  });

  it("is signed out when the server refuses it", async () => {
    const { data } = await answering(new Error("Invalid Refresh Token")).auth.getSession();
    expect(data.session).toBeNull();
  });

  it("is signed out when nothing is saved on this device", async () => {
    window.localStorage.clear();
    const { data } = await answering(new AuthRetryableFetchError("Failed to fetch", 0)).auth.getSession();
    expect(data.session).toBeNull();
  });

  it("names its owner at once, without renewing first", async () => {
    const getSession = vi.spyOn(supabase!.auth, "getSession").mockReturnValue(new Promise(() => {}));
    expect(await currentUserId()).toBe("me");
    expect(getSession).not.toHaveBeenCalled();
  });
});
