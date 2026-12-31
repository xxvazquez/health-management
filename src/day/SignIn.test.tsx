// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { leaveScreen } from "@/testing/leaveScreen";

vi.mock("@/lib/supabase/client", async () => (await import("./testAccount")).client);
const { savedSession } = vi.hoisted(() => ({ savedSession: vi.fn() }));
vi.mock("@/lib/supabase/savedSession", () => ({ savedSession }));
const { auth, session } = await import("./testAccount");
const { DayScreen } = await import("./DayScreen");
const { DemoScreen } = await import("./DemoScreen");

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= () => undefined;
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  savedSession.mockReturnValue(null);
});
afterEach(leaveScreen);

it("asks to sign in, says when it is wrong, and opens Day without sample data", async () => {
  render(<DayScreen />);
  fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "me@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
  auth.signInWithPassword.mockResolvedValueOnce({ error: { code: "invalid_credentials" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("don’t match");
  auth.signInWithPassword.mockResolvedValueOnce({ error: { status: 0 } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("No connection"));
  expect(auth.signInWithPassword).toHaveBeenLastCalledWith({ email: "me@example.com", password: "secret" });

  auth.signInWithPassword.mockImplementationOnce(async () => {
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    auth.tell("SIGNED_IN", session);
    return { error: null };
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("heading", { name: "Stool" });
  expect(screen.getByRole("button", { name: "Settings" })).toHaveTextContent("M");
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  expect(screen.getByText("me@example.com")).toBeInTheDocument();
  expect(screen.queryByText(/sample data/i)).toBeNull();
  expect(screen.queryByRole("button", { name: /^Type/ })).toBeNull();

  localStorage.setItem("lauva-drafts me", JSON.stringify({ t: { text: "Half a thought" } }));
  localStorage.setItem("lauva-drafts you", "{}");
  localStorage.setItem("lauva-unsaved me", JSON.stringify({ form: "home", words: {} }));
  auth.signOut.mockImplementationOnce(async () => auth.tell("SIGNED_OUT", null));
  fireEvent.click(screen.getByText("Sign out"));
  const question = screen.getByRole("alertdialog", { hidden: true });
  expect(question).toHaveTextContent("didn’t send or save is lost");
  fireEvent.click(within(question).getByText("Sign out"));
  expect(await screen.findByLabelText("Password")).toBeInTheDocument();
  await waitFor(() => expect(["lauva-drafts me", "lauva-unsaved me", "lauva-drafts you"].map((key) => localStorage.getItem(key))).toEqual([null, null, "{}"]));
});

it("stays signed in when it opens without a connection", async () => {
  auth.getSession.mockResolvedValue({ data: { session }, error: null });
  render(<DayScreen />);
  await screen.findByRole("heading", { name: "Stool" });
  auth.tell("INITIAL_SESSION", null);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Stool" })).toBeInTheDocument());
});

it("opens at once while an old sign-in is still being renewed", async () => {
  savedSession.mockReturnValue(session);
  let renewed: (answer: unknown) => void = () => undefined;
  auth.getSession.mockReturnValue(new Promise((answer) => (renewed = answer)));
  render(<DayScreen />);
  expect(await screen.findByRole("button", { name: "Settings" })).toBeInTheDocument();
  expect(screen.queryByLabelText("Password")).toBeNull();
  renewed({ data: { session }, error: null });
  expect(await screen.findByRole("heading", { name: "Stool" })).toBeInTheDocument();
});

it("asks to sign in when the saved sign-in turns out to be over", async () => {
  savedSession.mockReturnValue(session);
  render(<DayScreen />);
  expect(await screen.findByLabelText("Password")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();
});

it("emails a link for a forgotten password and fills in the end of the email", async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  render(<DayScreen />);
  fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "me@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Forgot password?" }));
  expect(screen.getByLabelText("Email")).toHaveValue("me@example.com");
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "me" } });
  auth.resetPasswordForEmail.mockResolvedValueOnce({ error: { code: "over_email_send_rate_limit" } });
  fireEvent.click(screen.getByRole("button", { name: "Send link" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many emails");
  auth.resetPasswordForEmail.mockResolvedValueOnce({ error: null });
  fireEvent.click(screen.getByRole("button", { name: "Send link" }));
  expect(await screen.findByRole("status")).toHaveTextContent("on its way");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(auth.resetPasswordForEmail).toHaveBeenLastCalledWith("me@gmail.com", { redirectTo: `${window.location.origin}/` });
  fireEvent.click(screen.getByRole("button", { name: "Back to sign in" }));
  expect(screen.getByLabelText("Password")).toBeInTheDocument();
});

it("leads to the demo, which says it shows sample data and leads back", async () => {
  const { unmount } = render(<DayScreen />);
  expect(await screen.findByRole("link", { name: "Try the demo" })).toHaveAttribute("href", "/demo");
  unmount();
  render(<DemoScreen />);
  expect(await screen.findByText(/Sample data/)).toBeInTheDocument();
  expect(await screen.findAllByRole("button", { name: /^Type/ })).not.toHaveLength(0);
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/day");
});
