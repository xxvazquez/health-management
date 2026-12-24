// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", async () => (await import("./testAccount")).client);
const { auth, session } = await import("./testAccount");
// The link is read when the app loads.
window.location.hash = "#access_token=x&type=recovery";
const { DayScreen } = await import("./DayScreen");
HTMLDialogElement.prototype.showModal ??= () => undefined;

it("sets a new password before it opens Day", async () => {
  auth.getSession.mockResolvedValue({ data: { session }, error: null });
  render(<DayScreen />);
  const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  await screen.findByRole("heading", { name: "New password" });
  fill("New", "one");
  fill("Repeat", "other");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("aren’t the same");
  expect(auth.updateUser).not.toHaveBeenCalled();
  fill("Repeat", "one");
  auth.updateUser.mockResolvedValueOnce({ error: { code: "weak_password" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("too easy"));
  auth.updateUser.mockResolvedValueOnce({ error: null });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByRole("heading", { name: "Stool" });
  expect(auth.updateUser).toHaveBeenLastCalledWith({ password: "one" });
});
