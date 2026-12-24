// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", async () => (await import("./testAccount")).client);
const { auth } = await import("./testAccount");
// The link is read when the app loads.
window.location.hash = "#error=access_denied&error_code=otp_expired";
const { DayScreen } = await import("./DayScreen");
HTMLDialogElement.prototype.showModal ??= () => undefined;

it("offers a new link when the old one no longer works", async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  render(<DayScreen />);
  expect(await screen.findByRole("alert")).toHaveTextContent("no longer works");
  expect(screen.getByRole("button", { name: "Email me a link" })).toBeInTheDocument();
});
