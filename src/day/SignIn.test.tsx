// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { leaveScreen } from "@/lib/leaveScreen";

vi.mock("@/lib/supabase/client", async () => (await import("./testAccount")).client);
const { auth, session } = await import("./testAccount");
const { DayScreen } = await import("./DayScreen");

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= () => undefined;
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
});
afterEach(leaveScreen);

it("asks to sign in, says when it is wrong, and opens Day without invented records", async () => {
  render(<DayScreen />);
  fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "me@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
  auth.signInWithPassword.mockResolvedValueOnce({ error: { code: "invalid_credentials" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("don’t match");
  expect(auth.signInWithPassword).toHaveBeenLastCalledWith({ email: "me@example.com", password: "secret" });

  auth.signInWithPassword.mockImplementationOnce(async () => (auth.tell("SIGNED_IN", session), { error: null }));
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("heading", { name: "Stool" });
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  expect(screen.getByText("me@example.com")).toBeInTheDocument();
  expect(screen.queryByText(/invented/)).toBeNull();
  expect(screen.queryByRole("button", { name: /^Type/ })).toBeNull();

  auth.signOut.mockImplementationOnce(async () => auth.tell("SIGNED_OUT", null));
  fireEvent.click(screen.getByText("Sign out"));
  fireEvent.click(within(screen.getByRole("alertdialog", { hidden: true })).getByText("Sign out"));
  expect(await screen.findByLabelText("Password")).toBeInTheDocument();
});

it("stays signed in when it opens without a connection", async () => {
  auth.getSession.mockResolvedValue({ data: { session }, error: null });
  render(<DayScreen />);
  await screen.findByRole("heading", { name: "Stool" });
  auth.tell("INITIAL_SESSION", null);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Stool" })).toBeInTheDocument());
});

it("emails a link for a forgotten password and fills in the end of the email", async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  render(<DayScreen />);
  fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "me@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Forgot password?" }));
  expect(screen.getByLabelText("Email")).toHaveValue("me@example.com");
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "me" } });
  auth.resetPasswordForEmail.mockResolvedValueOnce({ error: { code: "over_email_send_rate_limit" } });
  fireEvent.click(screen.getByRole("button", { name: "Email me a link" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many emails");
  auth.resetPasswordForEmail.mockResolvedValueOnce({ error: null });
  fireEvent.click(screen.getByRole("button", { name: "Email me a link" }));
  expect(await screen.findByRole("status")).toHaveTextContent("on its way");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(auth.resetPasswordForEmail).toHaveBeenLastCalledWith("me@gmail.com", { redirectTo: window.location.origin + window.location.pathname });
  fireEvent.click(screen.getByRole("button", { name: "Back to sign in" }));
  expect(screen.getByLabelText("Password")).toBeInTheDocument();
});
