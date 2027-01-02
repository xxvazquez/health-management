// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import { leaveScreen } from "@/testing/leaveScreen";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import { DayScreen } from "../DayScreen";
import { addDays, dayAndMonth, dayOf } from "../time";

const ME = "me";
const today = dayOf(new Date());
const before = addDays(today, -1);
const SAVED = "2026-12-01T08:00:00Z";
let far: ReturnType<typeof imitateServer>;
let source: Source;
let n = 0;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
beforeEach(async () => {
  far = imitateServer();
  source = { store: await openStore(`symptoms-${++n}`), server: far.server, owner: ME };
  far.put("categories", { id: "head", user_id: ME, item_type: "symptom", name: "Head", sort_order: 0 });
  far.put("symptom_items", { id: "h", user_id: ME, name: "Headache", category_id: "head", is_archived: false, updated_at: SAVED });
});
afterEach(async () => {
  await leaveScreen();
  source.store.close();
});

const open = async () => {
  render(<DayScreen open={async () => source} />);
  return screen.findByRole("button", { name: "Headache" });
};
const tap = (name: string, inside: HTMLElement = document.body) => fireEvent.click(within(inside).getByRole("button", { name }));
const sheet = (name: string) => screen.findByRole("dialog", { name });
const logs = () => far.rows("symptom_logs").map(({ item_id, date, value }) => [item_id, date, value]);

it("records a symptom with one tap, and takes it away with the next", async () => {
  const row = await open();
  fireEvent.click(row);
  await waitFor(() => expect(logs()).toEqual([["h", today, null]]));
  expect(row).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(row);
  await waitFor(() => expect(logs()).toEqual([]));
  expect(row).toHaveAttribute("aria-pressed", "false");
});

it("says how strong an older one was, and brings that back after a mistaken tap", async () => {
  far.put("symptom_logs", { id: "l", user_id: ME, item_id: "h", date: today, value: 3, updated_at: SAVED });
  const row = await open();
  await waitFor(() => expect(row).toHaveTextContent("Strength 3"));
  fireEvent.click(row);
  await waitFor(() => expect(logs()).toEqual([]));
  fireEvent.click(row);
  await waitFor(() => expect(logs()).toEqual([["h", today, 3]]));
});

it("keeps one note for the day, beside what was recorded of it before", async () => {
  far.put("checkins", { user_id: ME, date: today, mood: 4, note: "From before", updated_at: SAVED });
  await open();
  const note = await screen.findByRole("textbox", { name: "Note" });
  expect(note).toHaveValue("");
  fireEvent.change(note, { target: { value: "After the drive " } });
  fireEvent.blur(note);
  await waitFor(() => expect(far.rows("checkins")).toMatchObject([{ date: today, mood: 4, note: "From before", symptoms_note: "After the drive" }]));
  fireEvent.change(note, { target: { value: "" } });
  fireEvent.blur(note);
  await waitFor(() => expect(far.rows("checkins")).toMatchObject([{ symptoms_note: null, mood: 4 }]));
});

it("asks before it records or takes a note on an earlier day, and keeps what was typed on the day before it", async () => {
  await open();
  fireEvent.change(screen.getByRole("textbox", { name: "Note" }), { target: { value: "Today" } });
  tap("Symptoms calendar");
  const calendar = await screen.findByRole("dialog");
  fireEvent.change(within(calendar).getByRole("combobox", { name: "Month" }), { target: { value: before.slice(0, 7) } });
  fireEvent.click(within(calendar).getByRole("button", { name: new RegExp(`^${dayAndMonth(before)}`) }));
  await waitFor(() => expect(far.rows("checkins")).toMatchObject([{ date: today, symptoms_note: "Today" }]));
  const note = screen.getByRole("textbox", { name: "Note" });
  expect(note).toHaveValue("");
  act(() => note.focus());
  tap("Record", await screen.findByRole("alertdialog"));
  tap("Headache");
  await waitFor(() => expect(logs()).toEqual([["h", before, null]]));
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

it("adds a symptom in a new group, and archives one without losing its days", async () => {
  far.put("symptom_logs", { id: "l", user_id: ME, item_id: "h", date: today, value: null, updated_at: SAVED });
  await open();
  tap("Edit symptoms");
  const edit = await sheet("Edit symptoms");
  tap("Add a symptom", edit);
  const form = await sheet("New symptom");
  fireEvent.change(within(form).getByRole("textbox", { name: "Name" }), { target: { value: "Itching" } });
  fireEvent.change(within(form).getByRole("combobox", { name: "Group" }), { target: { value: "\n" } });
  fireEvent.change(within(form).getByRole("textbox", { name: "New group" }), { target: { value: "Skin" } });
  tap("Save", form);
  await waitFor(() => expect(far.rows("symptom_items")).toHaveLength(2));
  const skin = far.rows("categories").find((row) => row.name === "Skin");
  expect(skin).toMatchObject({ item_type: "symptom" });
  expect(far.rows("symptom_items").find((row) => row.name === "Itching")).toMatchObject({ category_id: skin!.id });
  tap("Edit group Skin", edit);
  const group = await sheet("Edit group");
  fireEvent.change(within(group).getByRole("textbox", { name: "Name" }), { target: { value: "Skin and hair" } });
  tap("Save", group);
  await waitFor(() => expect(far.rows("categories").find((row) => row.id === skin!.id)).toMatchObject({ name: "Skin and hair" }));
  tap("Order the groups", edit);
  const order = await sheet("Order");
  fireEvent.keyDown(within(order).getByRole("button", { name: "Move Skin and hair" }), { key: "ArrowUp" });
  await waitFor(() => expect(far.rows("user_preferences")[0]).toMatchObject({ prefs: { orders: { "symptoms groups": [skin!.id, "head"] } } }));
  tap("Done", order);
  await waitFor(() => expect(within(edit).getAllByRole("region").map((group) => group.getAttribute("aria-label"))).toEqual(["Skin and hair", "Head"]));
  tap("Archive Headache", edit);
  fireEvent.click((await screen.findAllByRole("button", { name: "Archive" })).at(-1)!);
  await waitFor(() => expect(far.rows("symptom_items").find((row) => row.id === "h")).toMatchObject({ is_archived: true }));
  expect(logs()).toHaveLength(1);
});
