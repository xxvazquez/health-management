// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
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
/** The two cards have the same parts, so what both have is looked for in one. */
const card = (name: string) => within(screen.getByRole("button", { name: `Edit ${name === "Symptoms" ? "symptoms" : "how you feel"}` }).closest("article, section, div.card") as HTMLElement);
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
  const note = card("Symptoms").getByRole("textbox", { name: "Note" });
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
  fireEvent.change(card("Symptoms").getByRole("textbox", { name: "Note" }), { target: { value: "Today" } });
  tap("Symptoms calendar");
  const calendar = await screen.findByRole("dialog");
  fireEvent.change(within(calendar).getByRole("combobox", { name: "Month" }), { target: { value: before.slice(0, 7) } });
  fireEvent.click(within(calendar).getByRole("button", { name: new RegExp(`^${dayAndMonth(before)}`) }));
  await waitFor(() => expect(far.rows("checkins")).toMatchObject([{ date: today, symptoms_note: "Today" }]));
  const note = card("Symptoms").getByRole("textbox", { name: "Note" });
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

it("moves a symptom by its grip into another group, with its records, and keeps it in the order it was put", async () => {
  far.put("categories", { id: "skin", user_id: ME, item_type: "symptom", name: "Skin", sort_order: 1 });
  far.put("symptom_items", { id: "i", user_id: ME, name: "Itching", category_id: "skin", is_archived: false, updated_at: SAVED });
  far.put("symptom_items", { id: "d", user_id: ME, name: "Dizziness", category_id: "head", is_archived: false, updated_at: SAVED });
  far.put("symptom_logs", { id: "l", user_id: ME, item_id: "h", date: today, value: null, updated_at: SAVED });
  await open();
  tap("Edit symptoms");
  const edit = await sheet("Edit symptoms");
  const names = () => within(edit).getAllByRole("button", { name: /^Move / }).map((grip) => grip.getAttribute("aria-label")!.slice(5));
  await waitFor(() => expect(names()).toEqual(["Dizziness", "Headache", "Itching"]));
  // Above the first heading there is nowhere to go.
  fireEvent.keyDown(within(edit).getByRole("button", { name: "Move Dizziness" }), { key: "ArrowUp" });
  // Down, past the heading of the next group.
  fireEvent.keyDown(within(edit).getByRole("button", { name: "Move Headache" }), { key: "ArrowDown" });
  await waitFor(() => expect(far.rows("symptom_items").find((row) => row.id === "h")).toMatchObject({ category_id: "skin", name: "Headache" }));
  expect(far.rows("symptom_items").find((row) => row.id === "d")).toMatchObject({ category_id: "head" });
  await waitFor(() => expect(far.rows("user_preferences")[0]).toMatchObject({ prefs: { orders: { symptoms: ["d", "h", "i"] } } }));
  expect(logs()).toEqual([["h", today, null]]);
});

it("records how the day felt from 1 to 5, with its own note, and takes a number away with a second tap", async () => {
  far.put("checkins", { user_id: ME, date: today, symptoms_note: "Long drive", updated_at: SAVED });
  await open();
  tap("Mood 4", screen.getByRole("group", { name: "Mood" }));
  await waitFor(() => expect(far.rows("checkins")).toMatchObject([{ mood: 4, symptoms_note: "Long drive" }]));
  tap("Mood 2", screen.getByRole("group", { name: "Mood" }));
  await waitFor(() => expect(far.rows("checkins")).toMatchObject([{ mood: 2 }]));
  expect(within(screen.getByRole("group", { name: "Mood" })).getByRole("button", { name: "Mood 2" })).toHaveAttribute("aria-pressed", "true");
  tap("Mood 2", screen.getByRole("group", { name: "Mood" }));
  await waitFor(() => expect(far.rows("checkins")).toMatchObject([{ mood: null }]));
  const note = card("How you feel").getByRole("textbox", { name: "Note" });
  fireEvent.change(note, { target: { value: "Calm" } });
  fireEvent.blur(note);
  await waitFor(() => expect(far.rows("checkins")).toMatchObject([{ note: "Calm", symptoms_note: "Long drive" }]));
});

it("adds a slider of one's own, answers it from 1 to 5 as the others, and never turns it into something to tap", async () => {
  await open();
  tap("Edit how you feel");
  const edit = await sheet("Edit how you feel");
  const add = async (name: string, answer: string) => {
    tap("Add a feeling", edit);
    const form = await sheet("New feeling");
    fireEvent.change(within(form).getByRole("textbox", { name: "Name" }), { target: { value: name } });
    fireEvent.change(within(form).getByRole("combobox", { name: "Answer" }), { target: { value: answer } });
    return form;
  };
  tap("Save", await add("Focus", "scale"));
  const slider = within(await screen.findByRole("group", { name: "Focus" }));
  const [{ id, category_id }] = await waitFor(() => {
    const found = far.rows("symptom_items").filter(({ name }) => name === "Focus");
    expect(found).toHaveLength(1);
    return found;
  });
  await waitFor(() => expect(far.rows("user_preferences")[0]).toMatchObject({ prefs: { feelingGroups: { [String(category_id)]: "scale" } } }));
  // Its group is nowhere to be seen, and it isn't something to tap.
  expect(screen.queryByText(/^Sliders \(/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Focus" })).toBeNull();

  fireEvent.click(slider.getByRole("button", { name: "Focus 4" }));
  await waitFor(() => expect(logs()).toEqual([[id, today, 4]]));
  fireEvent.click(slider.getByRole("button", { name: "Focus 2" }));
  await waitFor(() => expect(logs()).toEqual([[id, today, 2]]));
  expect(within(screen.getByRole("region", { name: /^How you feel: / })).getByRole("button", { name: "Focus 2" })).toBeVisible();
  fireEvent.click(slider.getByRole("button", { name: "Focus 2" }));
  await waitFor(() => expect(logs()).toEqual([]));

  // Archived, it comes back only as a slider.
  tap("Archive Focus", edit);
  fireEvent.click((await screen.findAllByRole("button", { name: "Archive" })).at(-1)!);
  await waitFor(() => expect(far.rows("symptom_items").find((row) => row.id === id)).toMatchObject({ is_archived: true }));
  const form = await add("focus", "tap");
  fireEvent.change(within(form).getByRole("combobox", { name: "Group" }), { target: { value: "\n" } });
  fireEvent.change(within(form).getByRole("textbox", { name: "New group" }), { target: { value: "Mind" } });
  tap("Save", form);
  expect(await within(form).findByText(/Archived/)).toBeVisible();
  fireEvent.change(within(form).getByRole("combobox", { name: "Answer" }), { target: { value: "scale" } });
  tap("Save", form);
  await waitFor(() => expect(far.rows("symptom_items").find((row) => row.id === id)).toMatchObject({ is_archived: false, category_id }));
  expect(far.rows("categories").filter(({ name }) => name === "Sliders (1–5)")).toHaveLength(1);
});

it("keeps what happened now and then by its day with a note, and apart from the rows to tap", async () => {
  far.put("symptom_diary", { id: "old", user_id: ME, item_id: "h", date: "2026-08-01", content: "Came with the heat", title: null, updated_at: SAVED });
  await open();
  const add = async (name: string, note = "") => {
    tap("Add a one-off");
    const form = await sheet("New one-off");
    fireEvent.change(within(form).getByRole("textbox", { name: "Name" }), { target: { value: name } });
    fireEvent.change(within(form).getByRole("textbox", { name: "Note" }), { target: { value: note } });
    tap("Save", form);
    return form;
  };
  const taken = await add("headache");
  expect(await within(taken).findByText(/already in/)).toBeVisible();
  tap("Cancel", taken);
  tap("Discard", await screen.findByRole("alertdialog"));
  await add("Nosebleed", "Ten minutes");
  await waitFor(() => expect(far.rows("symptom_diary").find(({ id }) => id !== "old")).toMatchObject({ date: today, content: "Ten minutes" }));
  const [[item]] = logs();
  expect(logs()).toEqual([[item, today, null]]);
  await waitFor(() => expect(far.rows("user_preferences")[0]).toMatchObject({ prefs: { oneOffs: far.rows("symptom_items").find(({ id }) => id === item)!.category_id } }));
  expect(screen.queryByText("One-offs (by date)")).toBeNull();

  // The older note is there to read, and not to change.
  fireEvent.click(await screen.findByRole("button", { name: /^All by date/ }));
  const list = await sheet("One-off symptoms");
  expect(within(list).getByText("Came with the heat")).toBeVisible();
  expect(within(list).queryByRole("button", { name: /^Headache/ })).toBeNull();

  fireEvent.click(within(list).getByRole("button", { name: /^Nosebleed/ }));
  tap("Delete", await sheet("Edit one-off"));
  tap("Delete", await screen.findByRole("alertdialog"));
  await waitFor(() => expect(far.rows("symptom_items").map(({ id }) => id)).toEqual(["h"]));
  expect(logs()).toEqual([]);
  expect(far.rows("symptom_diary").map(({ id }) => id)).toEqual(["old"]);
});

it("moves a group to How you feel with its records, and adds a feeling in a new group there", async () => {
  far.put("symptom_logs", { id: "l", user_id: ME, item_id: "h", date: today, value: null, updated_at: SAVED });
  await open();
  tap("Edit symptoms");
  tap("Edit group Head", await sheet("Edit symptoms"));
  const group = await sheet("Edit group");
  fireEvent.change(within(group).getByRole("combobox", { name: "Card" }), { target: { value: "feelings" } });
  tap("Save", group);
  await waitFor(() => expect(far.rows("user_preferences")[0]).toMatchObject({ prefs: { feelingGroups: { head: true } } }));
  await waitFor(() => expect(card("How you feel").getByRole("button", { name: "Headache", pressed: true })).toBeVisible());
  // The week has only what is on a slider.
  expect(within(screen.getByRole("region", { name: /^How you feel: / })).queryByRole("button", { name: /Headache/ })).toBeNull();
  expect(card("Symptoms").queryByRole("button", { name: "Headache" })).toBeNull();
  tap("Edit how you feel");
  const edit = await sheet("Edit how you feel");
  tap("Add a feeling", edit);
  const form = await sheet("New feeling");
  fireEvent.change(within(form).getByRole("textbox", { name: "Name" }), { target: { value: "Sadness" } });
  fireEvent.change(within(form).getByRole("combobox", { name: "Group" }), { target: { value: "\n" } });
  fireEvent.change(within(form).getByRole("textbox", { name: "New group" }), { target: { value: "Mind" } });
  tap("Save", form);
  await waitFor(() => expect(card("How you feel").getByRole("button", { name: "Sadness" })).toBeVisible());
  expect(logs()).toEqual([["h", today, null]]);
});

it("lets a group have the name of one on the other card that nothing is in", async () => {
  far.put("categories", { id: "mind", user_id: ME, item_type: "symptom", name: "Mind" });
  far.put("user_preferences", { user_id: ME, prefs: { feelingGroups: { mind: true } }, updated_at: SAVED });
  await open();
  tap("Edit symptoms");
  const edit = await sheet("Edit symptoms");
  tap("Edit group Head", edit);
  const group = await sheet("Edit group");
  fireEvent.change(within(group).getByRole("textbox", { name: "Name" }), { target: { value: "mind" } });
  expect(within(group).queryByText(/is there already/)).toBeNull();
  tap("Save", group);
  await waitFor(() => expect(within(edit).getByRole("region", { name: "Mind" })).toBeVisible());
  await waitFor(() => expect(far.rows("user_preferences")[0]).toMatchObject({ prefs: { feelingGroups: {} } }));
  await waitFor(() => expect(far.rows("symptom_items")[0]).toMatchObject({ id: "h", category_id: "mind" }));
});

it("shows the week of How you feel, and a tap on a box goes to its day", async () => {
  far.put("checkins", { user_id: ME, date: before, mood: 2, updated_at: SAVED });
  await open();
  const strip = await screen.findByRole("region", { name: /^How you feel: / });
  fireEvent.click(await within(strip).findByRole("button", { name: "Mood 2" }));
  await waitFor(() => expect(within(screen.getByRole("group", { name: "Mood" })).getByRole("button", { name: "Mood 2" })).toHaveAttribute("aria-pressed", "true"));
  tap("How you feel: back to today");
  await waitFor(() => expect(screen.getByRole("group", { name: "Mood" }).querySelector(".full")).toBeNull());
  tap("How you feel week");
  expect(screen.queryByRole("region", { name: /^How you feel: / })).toBeNull();
});

it("closes the question to delete a one-off that was deleted elsewhere", async () => {
  far.put("user_preferences", { user_id: ME, prefs: { oneOffs: "once" }, updated_at: SAVED });
  far.put("categories", { id: "once", user_id: ME, item_type: "symptom", name: "One-offs" });
  far.put("symptom_items", { id: "nose", user_id: ME, name: "Nosebleed", category_id: "once", is_archived: false });
  const log = { id: "nl", user_id: ME, item_id: "nose", date: today, value: null, updated_at: SAVED };
  far.put("symptom_logs", log);
  await open();
  fireEvent.click(await screen.findByRole("button", { name: /^Nosebleed/ }));
  tap("Delete", await sheet("Edit one-off"));
  await screen.findByRole("alertdialog");
  far.drop("symptom_logs", log);
  fireEvent(window, new Event("online"));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("button", { name: "Add a one-off" })).toBeVisible();
});
