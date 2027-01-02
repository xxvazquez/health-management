// @vitest-environment jsdom
import "fake-indexeddb/auto";
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import { leaveScreen } from "@/testing/leaveScreen";
import { dayOf, momentOf } from "../time";

const { isOwner } = vi.hoisted(() => ({ isOwner: vi.fn() }));
vi.mock("@/lib/deviceLock", () => ({ isOwner, forgetDeviceLock: vi.fn() }));
const { DayScreen } = await import("../DayScreen");

let far: ReturnType<typeof imitateServer>;
let source: Source;
let n = 0;
const today = dayOf(new Date());

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
beforeEach(async () => {
  isOwner.mockReset().mockResolvedValue(false);
  far = imitateServer();
  source = { store: await openStore(`journal-${++n}`), server: far.server, owner: "me" };
});
afterEach(async () => {
  await leaveScreen();
  source.store.close();
});

const card = async () => {
  render(<DayScreen open={async () => source} />);
  return within(await screen.findByRole("region", { name: "Journal" }));
};
const click = (name: string | RegExp, inside: Pick<typeof screen, "getByRole"> = screen) => fireEvent.click(inside.getByRole("button", { name }));
const write = (text: string) => fireEvent.change(screen.getByRole("textbox", { name: "Entry" }), { target: { value: text } });
const stored = () => far.rows("journal_entries").map(({ body }) => body);
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
const entry = (id: string, body: string, title: string | null = null) => {
  const at = momentOf(today, "03:01");
  return { id, user_id: "me", date: today, title, body, created_at: at, updated_at: at };
};

it("keeps what is written when it is left, and nothing without a word", async () => {
  const shown = await card();
  click("Write in the journal", shown);
  write("  ");
  click("Done");
  await closed();
  expect(stored()).toEqual([]);

  click("Write in the journal", shown);
  write("Made soup");
  click("Done");
  await closed();
  await waitFor(() => expect(stored()).toEqual(["Made soup"]));
  expect(far.rows("journal_entries")[0]).toMatchObject({ date: today, title: null });
  expect(shown.queryByText(/soup/)).toBeNull();

  click(/^Entry at/, shown);
  expect(screen.getByText("Made soup")).toBeVisible();
  click("Edit");
  write("Made soup and bread");
  click("Done");
  await closed();
  await waitFor(() => expect(stored()).toEqual(["Made soup and bread"]));
});

it("asks before an entry is deleted, also when all its words are", async () => {
  far.put("journal_entries", entry("a", "Made soup"));
  const shown = await card();
  click(/^Entry at/, shown);
  click("Edit");
  write("");
  click("Done");
  click("Keep writing", within(screen.getByRole("alertdialog")));
  expect(stored()).toEqual(["Made soup"]);
  click("Delete");
  click("Delete", within(screen.getByRole("alertdialog")));
  await closed();
  await waitFor(() => expect(stored()).toEqual([]));
});

it("finds an entry by any of its words, also in an old title", async () => {
  far.put("journal_entries", entry("a", "Made soup\nand read by the window"));
  far.put("journal_entries", entry("b", "It rained", "Window seat"));
  far.put("journal_entries", entry("c", "Nothing else"));
  const shown = await card();
  click("All entries", shown);
  const list = within(screen.getByRole("dialog", { name: "Journal" }));
  expect(list.getByText("Nothing else")).toBeVisible();
  fireEvent.change(list.getByRole("searchbox"), { target: { value: "window" } });
  await waitFor(() => expect(list.queryByText("Nothing else")).toBeNull());
  expect(list.getAllByText(/^window$/i).map(({ tagName }) => tagName)).toEqual(["MARK", "MARK"]);
  expect(list.getByText("Made soup")).toBeVisible();
});

it("shows nothing while it is locked and the phone doesn't know who is there", async () => {
  far.put("journal_entries", entry("a", "Made soup"));
  far.put("user_preferences", { user_id: "me", prefs: { journalLock: true }, updated_at: momentOf(today, "03:01") });
  const shown = await card();
  for (const name of [/^Entry at/, "All entries", "Write in the journal"]) {
    click(name, shown);
    expect(await screen.findByRole("dialog", { name: "Journal is locked" })).toBeVisible();
    expect(screen.queryByText("Made soup")).toBeNull();
    click("Cancel");
    await closed();
  }
  click(/^Entry at/, shown);
  isOwner.mockResolvedValue(true);
  fireEvent.click(await screen.findByRole("button", { name: /^Unlock with this phone/ }));
  expect(await screen.findByText("Made soup")).toBeVisible();

  const away = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  fireEvent(document, new Event("visibilitychange"));
  const later = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 61_000);
  away.mockReturnValue("visible");
  fireEvent(document, new Event("visibilitychange"));
  await closed();
  away.mockRestore();
  later.mockRestore();
});
