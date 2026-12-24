// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  tell: (() => undefined) as (event: string, session: unknown) => void,
}));
vi.mock("@/lib/supabase/client", () => ({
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
}));
const { DayScreen } = await import("./DayScreen");

const session = { user: { id: "me", email: "me@example.com" } };
beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= () => undefined;
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
});
afterEach(cleanup);

it("asks to sign in, says when it is wrong, and opens Day without invented records", async () => {
  render(<DayScreen />);
  fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "me@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
  auth.signInWithPassword.mockResolvedValueOnce({ error: { code: "invalid_credentials" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("don’t match");

  auth.signInWithPassword.mockImplementationOnce(async () => (auth.tell("SIGNED_IN", session), { error: null }));
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("heading", { name: "Stool" });
  expect(screen.getByText(/me@example.com/)).toBeInTheDocument();
  expect(screen.queryByText(/invented/)).toBeNull();
  expect(screen.queryByRole("button", { name: /^Type/ })).toBeNull();

  auth.signOut.mockImplementationOnce(async () => auth.tell("SIGNED_OUT", null));
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByLabelText("Password")).toBeInTheDocument();
});

it("stays signed in when it opens without a connection", async () => {
  auth.getSession.mockResolvedValue({ data: { session }, error: null });
  render(<DayScreen />);
  await screen.findByRole("heading", { name: "Stool" });
  auth.tell("INITIAL_SESSION", null);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Stool" })).toBeInTheDocument());
});
