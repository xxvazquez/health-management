// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import type { Row } from "@/data/tables";
import { leaveScreen } from "@/testing/leaveScreen";
import { DayScreen } from "../DayScreen";
import { isUnread, unreadTold } from "../../../supabase/functions/_shared/unread";
import { pieces, stateOf, talksFrom } from "./messages";

const [ME, HER] = ["me", "partner"];
let far: ReturnType<typeof imitateServer>;
let source: Source;
let n = 0;

const note = (id: string, from: string, at: string, body: string, more: Row = {}): Row => ({ id, user_id: ME, sender_id: from, recipient_id: from === ME ? HER : ME, thread_root_id: null, category: "note", subject: null, body, created_at: at, last_message_at: at, sender_read_at: null, recipient_read_at: null, sender_favourited: false, recipient_favourited: false, reply_to_id: null, sender_tapback: null, recipient_tapback: null, ...more });

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  window.scrollTo = () => undefined;
  Element.prototype.scrollTo = () => undefined;
});
beforeEach(async () => {
  window.localStorage.clear();
  far = imitateServer();
  source = { store: await openStore(`messages-${++n}`), server: far.server, owner: ME };
  far.put("partner_links", { id: "l", user_id: ME, user_a_id: ME, user_b_id: HER });
  far.put("notes", note("bins", HER, "2026-12-01T10:00:00Z", "They go out tonight", { subject: "Bins" }));
  far.put("notes", note("keys", ME, "2026-12-02T10:00:00Z", "In the blue bowl", { subject: "Keys", recipient_read_at: "2026-12-02T10:05:00Z" }));
});
afterEach(async () => {
  await leaveScreen();
  source.store.close();
});

const start = async () => {
  render(<DayScreen open={async () => source} />);
  fireEvent.click(within(await screen.findByRole("navigation", { name: "Places" })).getByRole("button", { name: /^Home/ }));
};
const press = async (name: string | RegExp, inside?: HTMLElement) => fireEvent.click(await (inside ? within(inside) : screen).findByRole("button", { name }));
const sheet = (name: string) => screen.findByRole("dialog", { name });
/** The window of a conversation, once it shows these words. */
const talkOf = async (words: string) => {
  const talk = await sheet("Messages");
  await within(talk).findByText(words);
  return talk;
};
const type = (box: HTMLElement, value: string) => fireEvent.change(box, { target: { value } });
const bodies = () => far.rows("notes").map((row) => row.body);

it("puts the latest first, and knows what is new, read and only on its way", () => {
  const rows = [note("a", HER, "2026-12-01T10:00:00Z", "One"), note("b", ME, "2026-12-03T10:00:00Z", "Two"), note("c", HER, "2026-12-02T10:00:00Z", "Three", { thread_root_id: "a" }), note("x", HER, "2026-12-09T10:00:00Z", "Lost", { thread_root_id: "gone" })];
  const talks = talksFrom(rows, ME, new Set());
  expect(talks.map(({ id, unread }) => [id, unread])).toEqual([["b", false], ["a", true]]);
  expect(talksFrom([{ ...rows[0], recipient_read_at: "2026-12-02T10:00:00.5Z" }, rows[2]], ME, new Set())[0].unread).toBe(false);
  const state = (more: Row, unsent: string[] = []) => stateOf(talksFrom([{ ...rows[1], ...more }], ME, new Set(unsent))[0], "2026-12-20");
  expect([state({}, ["b"]), state({}), state({ recipient_read_at: "2026-12-02T10:00:00Z" })]).toEqual(["Sending…", "Sent", "Sent"]);
  expect(state({ recipient_read_at: "2026-12-03T10:05:00Z" })).toMatch(/^Read \d\d:05$/);
  expect(state({ recipient_read_at: "2026-12-05T10:05:00Z" })).toMatch(/^Read Sat 5 Dec, \d\d:05$/);
});

it("reminds the phone of whoever hasn't seen the last message, without its words", () => {
  const thread = { sender_id: ME, recipient_id: HER, last_message_at: "2026-12-02T10:00:00+00:00", sender_read_at: null, recipient_read_at: "2026-12-02T10:00:00.5Z" };
  expect([ME, HER].map((person) => isUnread(thread, person))).toEqual([true, false]);
  expect(unreadTold("Sam", ["a"])).toEqual({ title: "Sam", body: "A message you haven’t read yet", tag: "unread", talk: "a", badge: 1 });
  expect(unreadTold("Sam", ["a", "b"])).toMatchObject({ body: "2 conversations you haven’t read yet", talk: undefined, badge: 2 });
});

it("reminds of a message only while it isn't read", async () => {
  far.put("notes", note("plan", ME, "2026-12-03T10:00:00Z", "Shall we go?", { subject: "Plan" }));
  await start();
  await press(/^Keys/);
  expect(within(await talkOf("In the blue bowl")).queryByRole("button", { name: "Remind" })).toBeNull();
  await press("Done", await sheet("Messages"));
  await press(/^Plan/);
  const talk = await talkOf("Shall we go?");
  await press("Remind", talk);
  expect(await within(talk).findByText(/Sent · Reminded/)).toBeInTheDocument();
});

it("makes only web addresses a link, without the full stop after them", () => {
  expect(pieces("See https://lauva.pl/day. Or javascript:x")).toEqual(["See ", "https://lauva.pl/day", ". Or javascript:x"]);
});

it("says how many are new until they are opened, and answers with Enter only once", async () => {
  await start();
  expect(await screen.findByText("1 new")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Home, 1 new" })).toBeInTheDocument();
  await press(/^Bins/);
  const talk = await talkOf("Bins");
  await waitFor(() => expect(screen.queryByText("1 new")).not.toBeInTheDocument());
  const box = within(talk).getByLabelText("Message");
  type(box, "Got it");
  fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
  fireEvent.keyDown(box, { key: "Enter" });
  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() => expect(box).toHaveValue(""));
  await waitFor(() => expect(bodies()).toEqual(["They go out tonight", "In the blue bowl", "Got it"]));
  expect(far.rows("notes")[2]).toMatchObject({ sender_id: ME, recipient_id: HER, thread_root_id: "bins" });
  expect(await within(talk).findByText(/^Sent/)).toBeInTheDocument();
});

it("keeps what was typed in a conversation, and a new message, when the phone closes the app", async () => {
  await start();
  await press(/^Keys/);
  type(within(await talkOf("Keys")).getByLabelText("Message"), "Half a thought");
  await press("Done");
  expect(await screen.findByText("Draft: Half a thought")).toBeInTheDocument();
  await press("New message");
  type(within(await sheet("New message")).getByLabelText("Message"), "Milk please");
  cleanup();
  render(<DayScreen open={async () => source} />);
  const form = await sheet("New message");
  expect(within(form).getByLabelText("Message")).toHaveValue("Milk please");
  await press("Send", form);
  await talkOf("Milk please");
  await waitFor(() => expect(bodies()).toContain("Milk please"));
  await press("Done");
  await press(/^Keys/);
  expect(within(await talkOf("Keys")).getByLabelText("Message")).toHaveValue("Half a thought");
});

it("opens the reactions with a double tap or by holding, and the same one again takes it away", async () => {
  await start();
  await press(/^Bins/);
  const talk = await talkOf("Bins");
  const bubble = await within(talk).findByText(/They go out tonight/);
  fireEvent.click(bubble);
  expect(within(talk).queryByRole("button", { name: "Like" })).not.toBeInTheDocument();
  fireEvent.click(bubble);
  await press("Like", talk);
  await waitFor(() => expect(far.rows("notes")[0].recipient_tapback).toBe("like"));
  expect(within(talk).queryByRole("button", { name: "Like" })).not.toBeInTheDocument();
  fireEvent.contextMenu(bubble);
  await press("Like", talk);
  await waitFor(() => expect(far.rows("notes")[0].recipient_tapback).toBeNull());
  // A screen reader has a button for it.
  fireEvent.click(within(talk).getAllByRole("button", { name: "React, copy or reply" })[0]);
  expect(within(talk).getByRole("button", { name: "Like" })).toBeInTheDocument();
});

it("deletes a conversation after asking, and closes one that the other person deleted", async () => {
  await start();
  await press(/^Bins/);
  await press("Delete", await talkOf("Bins"));
  await press("Delete", await screen.findByRole("alertdialog"));
  await waitFor(() => expect(bodies()).toEqual(["In the blue bowl"]));
  await press(/^Keys/);
  await talkOf("Keys");
  far.drop("notes", { id: "keys" });
  await act(async () => void window.dispatchEvent(new Event("online")));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(await screen.findByRole("button", { name: "Write the first message" })).toBeInTheDocument();
});

it("isn't there for someone without a partner", async () => {
  for (const row of far.rows("partner_links")) far.drop("partner_links", row);
  for (const row of far.rows("notes")) far.drop("notes", row);
  await start();
  await screen.findByRole("heading", { name: "Our home" });
  expect(screen.queryByRole("heading", { name: "Messages" })).not.toBeInTheDocument();
});
