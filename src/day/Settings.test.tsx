// @vitest-environment jsdom
import "fake-indexeddb/auto";
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { leaveScreen } from "@/testing/leaveScreen";

const { buildExport, downloadFile, keys } = vi.hoisted(() => ({ buildExport: vi.fn(), downloadFile: vi.fn(), keys: { healthKeyOf: vi.fn(), makeHealthKey: vi.fn(), deleteHealthKey: vi.fn() } }));
vi.mock("@/lib/healthKey", () => keys);
vi.mock("@/lib/exportData", () => ({ buildExport, downloadFile }));
vi.mock("@/lib/supabase/client", async () => (await import("./testAccount")).client);
const { auth, session } = await import("./testAccount");
const { DayScreen } = await import("./DayScreen");
const { DemoScreen } = await import("./DemoScreen");

const everything = { exportedAt: "2026-12-24T10:00:00Z", userId: "me", tables: { journal_entries: [{ id: "j1" }], stool_logs: [] }, totalRows: 1 };

beforeEach(() => {
  auth.getSession.mockResolvedValue({ data: { session }, error: null });
  buildExport.mockReset().mockResolvedValue(everything);
  downloadFile.mockReset();
});
afterEach(async () => {
  await leaveScreen();
  vi.unstubAllGlobals();
});

const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const openSettings = async () => {
  render(<DayScreen />);
  await screen.findByRole("heading", { name: "Stool" });
  tap("Settings");
};
const saved = async () => JSON.parse(await (downloadFile.mock.calls[0][1] as File).text()) as Record<string, unknown>;

it("puts everything in one file, with a change that isn't sent yet", async () => {
  render(<DayScreen />);
  await screen.findByRole("heading", { name: "Stool" });
  tap("Add stool type 3");
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Done" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  tap("Settings");
  tap(/^Save a copy/);
  expect(await screen.findByText("Ready. Records in it: 1")).toBeInTheDocument();
  tap(/Save the file$/);
  await screen.findByText("Your copy is made");
  expect(buildExport).toHaveBeenCalledWith("me");
  expect(downloadFile.mock.calls[0][0]).toMatch(/^lauva-\d{4}-\d\d-\d\d\.json$/);
  expect(await saved()).toMatchObject({ ...everything, notSent: [{ table: "stool_logs", row: { bristol_scores: [3] }, base: null }] });
});

it("makes no copy when something couldn't be read, and lets you try again", async () => {
  buildExport.mockRejectedValueOnce(new Error("lost"));
  await openSettings();
  tap(/^Save a copy/);
  expect(await screen.findByText(/no copy was made/)).toBeInTheDocument();
  tap(/^Save a copy/);
  await screen.findByRole("button", { name: /Save the file$/ });
  expect(downloadFile).not.toHaveBeenCalled();
});

it("makes no copy when the sign-in ended meanwhile, as the database then answers with nothing", async () => {
  await openSettings();
  buildExport.mockImplementationOnce(async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    return { ...everything, totalRows: 0 };
  });
  tap(/^Save a copy/);
  expect(await screen.findByText(/no copy was made/)).toBeInTheDocument();
});

it("keeps the file ready when the share sheet is closed without choosing", async () => {
  const share = vi.fn().mockRejectedValueOnce(Object.assign(new Error(), { name: "AbortError" })).mockResolvedValueOnce(undefined);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  Object.assign(navigator, { share, canShare: () => true });
  await openSettings();
  tap(/^Save a copy/);
  fireEvent.click(await screen.findByRole("button", { name: /Save the file$/ }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  tap(/Save the file$/);
  await screen.findByText("Your copy is made");
  expect(downloadFile).not.toHaveBeenCalled();
  Object.assign(navigator, { share: undefined, canShare: undefined });
});

it("hides Workout from Day with its exercises, and brings both back", async () => {
  render(<DemoScreen />);
  await screen.findByRole("heading", { name: "Workout" });
  const lifts = () => screen.queryAllByText(/ kg$/).length;
  const before = lifts();
  expect(before).toBeGreaterThan(0);
  tap("Settings");
  tap(/^Areas/);
  const turn = () => fireEvent.click(screen.getByRole("switch", { name: "Workout" }));
  turn();
  await waitFor(() => expect(screen.queryByRole("heading", { name: "Workout" })).toBeNull());
  expect(lifts()).toBe(0);
  expect(screen.getByRole("heading", { name: "Stool" })).toBeInTheDocument();
  turn();
  await screen.findByRole("heading", { name: "Workout" });
  expect(lifts()).toBe(before);
});

it("goes back to Settings from Help", async () => {
  await openSettings();
  tap("Help");
  tap("Back");
  expect(screen.getByText("me@example.com")).toBeInTheDocument();
});

it("shows the tips in Help, with the one about a password only for who has an account", async () => {
  const { unmount } = render(<DayScreen />);
  await screen.findByRole("heading", { name: "Stool" });
  tap("Settings");
  tap("Help");
  expect(screen.getByText("The day ends at 3 AM")).toBeInTheDocument();
  expect(screen.getByText("New password")).toBeInTheDocument();
  expect(screen.getByText("Both of you did it")).toBeInTheDocument();
  unmount();
  render(<DemoScreen />);
  await screen.findByRole("heading", { name: "Stool" });
  tap("Settings");
  expect(screen.queryByRole("button", { name: /^Save a copy/ })).toBeNull();
  tap("Help");
  expect(screen.queryByText("New password")).toBeNull();
});

it("turns the dates of one list off in Last done, and its row says which are left", async () => {
  await openSettings();
  tap(/^Last done/);
  fireEvent.click(screen.getByRole("switch", { name: "Routines" }));
  await waitFor(() => expect(screen.getByRole("switch", { name: "Routines" })).not.toBeChecked());
  tap("Back");
  expect(screen.getByRole("button", { name: /^Last done/ })).toHaveTextContent("Supplements, Our home");
});

it("turns the weekly email on at an hour of one's own, and off again", async () => {
  await openSettings();
  tap(/^Weekly email/);
  const choice = () => screen.getByRole("switch", { name: "Email on Mondays" });
  expect(choice()).not.toBeChecked();
  fireEvent.click(choice());
  fireEvent.change(await screen.findByRole("combobox", { name: "Time" }), { target: { value: "18:00" } });
  await waitFor(() => expect(screen.getByRole("combobox", { name: "Time" })).toHaveValue("18:00"));
  // Without a partner that is no home.
  const names = ["Stool", "Symptoms", "Feelings", "Workout", "Meals", "Supplements", "Routines"];
  const areas = () => names.map((name) => screen.getByRole<HTMLInputElement>("switch", { name }));
  expect(areas().every((area) => area.checked)).toBe(true);
  expect(screen.queryByRole("switch", { name: "Our home" })).toBeNull();
  for (const n of names.keys()) {
    expect(screen.queryByText(/no email comes/)).toBeNull();
    fireEvent.click(areas()[n]);
    await waitFor(() => expect(areas()[n]).not.toBeChecked());
  }
  expect(screen.getByText(/no email comes/)).toBeInTheDocument();
  fireEvent.click(areas()[5]);
  await waitFor(() => expect(areas().map((area) => area.checked)).toEqual([false, false, false, false, false, true, false]));
  tap("Back");
  expect(screen.getByText("Mondays at 18:00")).toBeInTheDocument();
  tap(/^Weekly email/);
  fireEvent.click(choice());
  await waitFor(() => expect(screen.queryByRole("combobox", { name: "Time" })).toBeNull());
});

it("shows fewer days once chosen, and the chosen day stays among them", async () => {
  await openSettings();
  const strip = () => document.querySelectorAll(".c-stool .week .stretch:not([inert], .beside) .date");
  expect(strip()).toHaveLength(7);
  fireEvent.change(screen.getByRole("combobox", { name: "Days shown" }), { target: { value: "3" } });
  await waitFor(() => expect(strip()).toHaveLength(3));
  expect(strip()[2]).toHaveAttribute("aria-pressed", "true");
});

it("makes the key for the Shortcut, copies it and takes it back only after asking", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  keys.healthKeyOf.mockResolvedValue(null);
  keys.makeHealthKey.mockResolvedValue({ token: "abc", last_used_at: null });
  keys.deleteHealthKey.mockResolvedValue(undefined);
  await openSettings();
  tap("Apple Health");
  fireEvent.click(await screen.findByRole("switch", { name: "Blood pressure from Health" }));
  expect(await screen.findByText("Never")).toBeInTheDocument();
  tap("Copy");
  await screen.findByText(/^Copied/);
  expect(writeText).toHaveBeenCalledWith("abc");
  fireEvent.click(screen.getByRole("switch"));
  expect(keys.deleteHealthKey).not.toHaveBeenCalled();
  tap("Turn off");
  await waitFor(() => expect(screen.queryByText("Your key")).toBeNull());
  expect(keys.deleteHealthKey).toHaveBeenCalledWith("me");
});
