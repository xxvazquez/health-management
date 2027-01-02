// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { leaveScreen } from "@/testing/leaveScreen";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import type { Row } from "@/data/tables";
import { DayScreen } from "../DayScreen";
import { addDays, dayOf } from "../time";

const ME = "me";
const today = dayOf(new Date());
const before = addDays(today, -2);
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
  source = { store: await openStore(`workout-${++n}`), server: far.server, owner: ME };
});
afterEach(async () => {
  await leaveScreen();
  source.store.close();
});

/** A weight saved so many minutes ago, whatever the time is now. */
const log = (id: string, date: string, weight_kg: number, ago: number): Row => ({ id, user_id: ME, item_id: "sq", date, weight_kg, updated_at: new Date(Date.now() - ago * 60_000).toISOString().replace("Z", "456+00:00") });
const known = () => {
  far.put("categories", { id: "c", user_id: ME, item_type: "workout", name: "Strength Training" });
  far.put("workout_items", { id: "sq", user_id: ME, name: "Squat", category_id: "c", unit: "kg", is_archived: false, updated_at: "2026-12-01T08:00:00Z" });
};
const open = async () => {
  const opened = async () => source;
  render(<DayScreen open={opened} />);
  await screen.findByRole("heading", { name: "Workout" });
  await waitFor(async () => expect(await source.store.rows(ME, "workout_logs")).toHaveLength(far.rows("workout_logs").length));
};
const tap = (name: string | RegExp, inside: HTMLElement = document.body) => fireEvent.click(within(inside).getByRole("button", { name }));
const sheet = () => screen.findByRole("dialog");
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
const rowOf = (name = "Squat") => screen.getByRole("button", { name, hidden: true });
const wheelIn = (panel: HTMLElement) => within(panel).getByRole("spinbutton");
const weights = () => far.rows("workout_logs").map((row) => [row.date, row.weight_kg]);

it("starts from the last weight, takes another and shows it in its row", async () => {
  known();
  far.put("workout_logs", log("a", before, 60, 60));
  await open();
  fireEvent.click(await screen.findByRole("button", { name: "Squat" }));
  const panel = await sheet();
  expect(wheelIn(panel)).toHaveAttribute("aria-valuetext", "60 kg");
  tap("1.25 kg more", panel);
  tap("1.25 kg more", panel);
  expect(wheelIn(panel)).toHaveAttribute("aria-valuetext", "62.5 kg");
  tap("Done", panel);
  await closed();
  await waitFor(() => expect(weights()).toEqual([[before, 60], [today, 62.5]]));
  expect(rowOf()).toHaveTextContent("62.5 kg");
});

it("saves the last weight unchanged with Done, and nothing with Cancel", async () => {
  known();
  far.put("workout_logs", log("a", before, 60, 60));
  await open();
  fireEvent.click(await screen.findByRole("button", { name: "Squat" }));
  const panel = await sheet();
  tap("1.25 kg more", panel);
  await waitFor(() => expect(weights()).toHaveLength(2));
  tap("Cancel", panel);
  await closed();
  await waitFor(() => expect(weights()).toEqual([[before, 60]]));
  tap("Squat");
  tap("Done", await sheet());
  await closed();
  await waitFor(() => expect(weights()).toEqual([[before, 60], [today, 60]]));
});

it("rolls to a number far away, and records nothing when the wheel is only seen", async () => {
  known();
  far.put("workout_logs", log("a", before, 60, 60));
  await open();
  const roll = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Squat" }));
    const panel = await sheet();
    return { panel, wheel: wheelIn(panel) };
  };
  const looked = await roll();
  expect(looked.wheel).toHaveAttribute("aria-valuetext", "60 kg");
  fireEvent.scroll(looked.wheel);
  await new Promise((done) => setTimeout(done, 200));
  fireEvent.click(looked.panel);
  await closed();
  expect(weights()).toEqual([[before, 60]]);
  const { panel, wheel } = await roll();
  const rows = [...wheel.children].map((row) => row.textContent);
  wheel.scrollTop = (wheel.scrollTop / rows.indexOf("60 kg")) * rows.indexOf("100 kg");
  fireEvent.scroll(wheel);
  await waitFor(() => expect(wheel).toHaveAttribute("aria-valuetext", "100 kg"));
  tap("Done", panel);
  await closed();
  await waitFor(() => expect(weights()).toEqual([[before, 60], [today, 100]]));
});

it("opens the wheel with a tap on the weight, follows it, and closes it with another tap", async () => {
  known();
  far.put("workout_logs", log("a", before, 60, 60));
  await open();
  fireEvent.click(await screen.findByRole("button", { name: "Squat" }));
  const panel = await sheet();
  const weight = wheelIn(panel);
  fireEvent.click(weight);
  const opened = within(panel).getAllByRole("spinbutton")[1];
  expect(panel.querySelector("input")).toBeNull();
  const rows = [...opened.children].map((row) => row.textContent);
  opened.scrollTop = (opened.scrollTop / rows.indexOf("60 kg")) * rows.indexOf("75 kg");
  fireEvent.scroll(opened);
  await waitFor(() => expect(weight).toHaveAttribute("aria-valuetext", "75 kg"));
  fireEvent.click(weight);
  expect(within(panel).getAllByRole("spinbutton")).toHaveLength(1);
  tap("Done", panel);
  await closed();
  await waitFor(() => expect(weights()).toEqual([[before, 60], [today, 75]]));
});

it("keeps the weight seen when Done is tapped while the wheel still turns", async () => {
  known();
  far.put("workout_logs", log("a", before, 60, 60));
  await open();
  fireEvent.click(await screen.findByRole("button", { name: "Squat" }));
  const panel = await sheet();
  const wheel = wheelIn(panel);
  const rows = [...wheel.children].map((row) => row.textContent);
  wheel.scrollTop = (wheel.scrollTop / rows.indexOf("60 kg")) * rows.indexOf("100 kg");
  fireEvent.scroll(wheel);
  fireEvent.pointerDown(within(panel).getByRole("button", { name: "Done" }));
  tap("Done", panel);
  await closed();
  await waitFor(() => expect(weights()).toEqual([[before, 60], [today, 100]]));
});

it("records nothing when an exercise is only looked at", async () => {
  known();
  far.put("workout_logs", log("a", before, 60, 60));
  await open();
  const look = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Squat" }));
    return sheet();
  };
  fireEvent.click(await look());
  await closed();
  const panel = await look();
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  fireEvent(document, new Event("visibilitychange"));
  Reflect.deleteProperty(document, "visibilityState");
  fireEvent(panel, new Event("cancel", { cancelable: true }));
  await closed();
  expect(await source.store.rows(ME, "workout_logs")).toHaveLength(1);
  const changed = await look();
  tap("1.25 kg more", changed);
  tap("1.25 kg more", changed);
  fireEvent.click(changed);
  await closed();
  await waitFor(() => expect(weights()).toEqual([[before, 60], [today, 62.5]]));
});

it("brings an archived exercise back in the unit asked for, unless it has numbers in another", async () => {
  known();
  for (const [id, name] of [["pl", "Plank"], ["ro", "Row"]]) far.put("workout_items", { id, user_id: ME, name, category_id: "c", unit: "kg", is_archived: true, updated_at: "2026-12-01T08:00:00Z" });
  far.put("workout_logs", { ...log("a", before, 60, 60), item_id: "ro" });
  await open();
  tap("Edit workout");
  const panel = await sheet();
  tap("Add an exercise", panel);
  const asked = within(screen.getByRole("dialog", { name: "New exercise" }));
  fireEvent.change(asked.getByLabelText("Unit"), { target: { value: "minutes" } });
  fireEvent.change(asked.getByLabelText("Name"), { target: { value: "Row" } });
  fireEvent.click(asked.getByRole("button", { name: "Save" }));
  expect(asked.getByRole("alert")).toHaveTextContent("It’s already in Archived, in kg.");
  fireEvent.change(asked.getByLabelText("Name"), { target: { value: "Plank" } });
  fireEvent.click(asked.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(far.rows("workout_items").find((row) => row.id === "pl")).toMatchObject({ unit: "minutes", is_archived: false }));
  expect(far.rows("workout_items").find((row) => row.id === "ro")).toMatchObject({ unit: "kg", is_archived: true });
});

it("makes up no weight for an exercise without one", async () => {
  known();
  await open();
  fireEvent.click(await screen.findByRole("button", { name: "Squat" }));
  let panel = await sheet();
  expect(wheelIn(panel)).toHaveAttribute("aria-valuetext", "0 kg");
  tap("Done", panel);
  await closed();
  expect(weights()).toEqual([]);
  tap("Squat");
  panel = await sheet();
  expect(within(panel).getByRole("button", { name: "1.25 kg less" })).toBeDisabled();
  tap("1.25 kg more", panel);
  tap("1.25 kg more", panel);
  tap("Done", panel);
  await closed();
  await waitFor(() => expect(weights()).toEqual([[today, 2.5]]));
});

it("opens what is already done instead of adding it again, and takes another weight", async () => {
  known();
  far.put("workout_logs", log("a", today, 60, 60));
  await open();
  const box = await screen.findByRole("button", { name: "Squat" });
  await waitFor(() => expect(box).toHaveAttribute("aria-pressed", "true"));
  fireEvent.click(box);
  const panel = await sheet();
  expect(within(panel).queryByRole("spinbutton")).toBeNull();
  tap("Add another weight", panel);
  fireEvent.click(await within(panel).findByRole("button", { name: "1.25 kg more" }));
  tap("Done", panel);
  await closed();
  await waitFor(() => expect(weights()).toEqual([[today, 60], [today, 61.25]]));
  expect(rowOf()).toHaveTextContent("61.25 kg");
  expect(rowOf()).not.toHaveTextContent("60 kg");
});

it("deletes only the weight that is chosen, after asking", async () => {
  known();
  far.put("workout_logs", log("a", today, 60, 60));
  far.put("workout_logs", log("b", today, 65, 50));
  await open();
  await waitFor(() => expect(rowOf()).toHaveTextContent("65 kg"));
  fireEvent.click(rowOf());
  const panel = await sheet();
  tap("60 kg", panel);
  await waitFor(() => expect(within(panel).getAllByRole("spinbutton").map((wheel) => wheel.getAttribute("aria-valuetext"))).toEqual(["60 kg", "60 kg"]));
  tap("Delete", panel);
  const question = await screen.findByRole("alertdialog");
  expect(question).toHaveTextContent("Delete 60 kg?");
  tap("Delete", question);
  await closed();
  await waitFor(() => expect(weights()).toEqual([[today, 65]]));
});

it("changes nothing when it is only opened and closed", async () => {
  known();
  far.put("workout_logs", log("a", today, 60, 60));
  await open();
  await waitFor(() => expect(rowOf()).toHaveAttribute("aria-pressed", "true"));
  fireEvent.click(rowOf());
  tap("Done", await sheet());
  await closed();
  expect(far.calls).toEqual([]);
});

it("adds the first exercise, with the category the database wants", async () => {
  await open();
  tap("Add your exercises");
  const panel = await sheet();
  tap("Add an exercise", panel);
  const asked = within(screen.getByRole("dialog", { name: "New exercise" }));
  expect(asked.getByRole("button", { name: "Save" })).toBeDisabled();
  fireEvent.change(asked.getByLabelText("Name"), { target: { value: "Running" } });
  fireEvent.change(asked.getByLabelText("Unit"), { target: { value: "minutes" } });
  fireEvent.click(asked.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(far.rows("workout_items")).toMatchObject([{ name: "Running", unit: "minutes", category_id: far.rows("categories")[0]?.id }]));
  fireEvent.click(within(panel).getByRole("button", { name: "Archive Running" }));
  tap("Cancel", await screen.findByRole("alertdialog"));
  expect(far.rows("workout_items")[0].is_archived).toBe(false);
  tap("Archive Running", panel);
  tap("Archive", await screen.findByRole("alertdialog"));
  await waitFor(() => expect(far.rows("workout_items")[0].is_archived).toBe(true));
  tap("Delete Running", panel);
  tap("Delete", await screen.findByRole("alertdialog"));
  await waitFor(() => expect(far.rows("workout_items")).toEqual([]));
});

it("counts a new exercise in a unit of one's own, and offers it again", async () => {
  known();
  await open();
  tap("Edit workout");
  const panel = await sheet();
  const ask = () => {
    tap("Add an exercise", panel);
    return within(screen.getByRole("dialog", { name: "New exercise" }));
  };
  let asked = ask();
  const fill = (label: string, value: string) => fireEvent.change(asked.getByLabelText(label), { target: { value } });
  const add = () => fireEvent.click(asked.getByRole("button", { name: "Save" }));
  fill("Name", "squat");
  add();
  expect(asked.getByRole("alert")).toHaveTextContent("It’s already in the list.");
  fill("Name", "Running");
  fill("Unit", "");
  fill("Your unit", "steps");
  add();
  expect(asked.getByRole("alert")).toHaveTextContent("It’s already in Apple Health.");
  fill("Your unit", "km");
  add();
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "New exercise" })).toBeNull());
  await waitFor(() => expect(far.rows("workout_items")).toMatchObject([{ name: "Squat" }, { name: "Running", unit: "km" }]));
  asked = ask();
  expect(asked.getByRole("option", { name: "km" })).toBeInTheDocument();
  fireEvent.click(asked.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog", { name: "New exercise" })).toBeNull();
  expect(far.rows("workout_items")).toHaveLength(2);
});

it("keeps a new exercise on screen until it is stored", async () => {
  known();
  await open();
  tap("Edit workout");
  tap("Add an exercise", await sheet());
  const asked = within(screen.getByRole("dialog", { name: "New exercise" }));
  fireEvent.change(asked.getByLabelText("Name"), { target: { value: "Running" } });
  const full = vi.spyOn(source.store, "save").mockRejectedValue(new Error("Full"));
  fireEvent.click(asked.getByRole("button", { name: "Save" }));
  expect(await asked.findByRole("alert")).toHaveTextContent("Not saved.");
  expect(asked.getByLabelText("Name")).toHaveValue("Running");
  full.mockRestore();
  fireEvent.click(asked.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "New exercise" })).toBeNull());
  await waitFor(() => expect(far.rows("workout_items")).toHaveLength(2));
});

it("sorts the exercises both ways, and brings back the order from before", async () => {
  known();
  for (const [id, name] of [["be", "Bench Press"], ["de", "Deadlift"]])
    far.put("workout_items", { id, user_id: ME, name, category_id: "c", unit: "kg", is_archived: false, updated_at: "2026-12-01T08:00:00Z" });
  far.put("user_preferences", { user_id: ME, prefs: { orders: { workout: ["sq", "be", "de"] } } });
  await open();
  tap("Edit workout");
  const panel = within(await sheet());
  const press = async (name: string) => fireEvent.click(await panel.findByRole("button", { name }));
  const kept = (...ids: string[]) => waitFor(() => expect(far.rows("user_preferences")).toMatchObject([{ prefs: { orders: { workout: ids } } }]));
  await panel.findByText("Deadlift");
  expect(panel.queryByRole("button", { name: "Undo" })).toBeNull();
  await press("Sort A–Z");
  await kept("be", "de", "sq");
  await press("Sort Z–A");
  await kept("sq", "de", "be");
  await press("Undo");
  await kept("sq", "be", "de");
  await waitFor(() => expect(panel.queryByRole("button", { name: "Undo" })).toBeNull());
});

it("opens an exercise to rename it, and changes its unit or deletes it only while nothing is recorded", async () => {
  known();
  far.put("workout_items", { id: "ro", user_id: ME, name: "Row", category_id: "c", unit: "kg", is_archived: false, updated_at: "2026-12-01T08:00:00Z" });
  far.put("workout_items", { id: "be", user_id: ME, name: "Bench Press", category_id: "c", unit: "kg", is_archived: true, updated_at: "2026-12-01T08:00:00Z" });
  far.put("workout_logs", log("a", before, 60, 60));
  await open();
  tap("Edit workout");
  const panel = await sheet();
  const item = (id: string) => far.rows("workout_items").find((row) => row.id === id);
  const opened = (name: string) => {
    tap(`Edit ${name}`, panel);
    return within(screen.getByRole("dialog", { name: "Edit exercise" }));
  };
  const type = (inside: ReturnType<typeof opened>, value: string) => fireEvent.change(inside.getByLabelText("Name"), { target: { value } });
  const save = (inside: ReturnType<typeof opened>) => fireEvent.click(inside.getByRole("button", { name: "Save" }));

  const squat = opened("Squat");
  expect(squat.getByLabelText("Unit")).toBeDisabled();
  expect(squat.queryByRole("button", { name: "Delete" })).toBeNull();
  type(squat, "bench press");
  save(squat);
  expect(squat.getByRole("alert")).toHaveTextContent("It’s already in Archived.");
  type(squat, "Back squat");
  save(squat);
  await waitFor(() => expect(item("sq")).toMatchObject({ name: "Back squat", unit: "kg" }));
  expect(rowOf("Back squat")).toHaveTextContent("60 kg");

  const row = opened("Row");
  fireEvent.change(row.getByLabelText("Unit"), { target: { value: "minutes" } });
  save(row);
  await waitFor(() => expect(item("ro")).toMatchObject({ name: "Row", unit: "minutes" }));
  fireEvent.click(opened("Row").getByRole("button", { name: "Delete" }));
  tap("Delete", await screen.findByRole("alertdialog"));
  await waitFor(() => expect(item("ro")).toBeUndefined());
});

it("says what is different when two devices arranged the exercises differently", async () => {
  known();
  far.put("workout_items", { id: "be", user_id: ME, name: "Bench Press", category_id: "c", unit: "kg", is_archived: false, updated_at: "2026-12-01T08:00:00Z" });
  const mine = { user_id: ME, prefs: { orders: { workout: ["sq", "be"] } }, updated_at: "2026-12-24T08:00:00Z" };
  const theirs = { ...mine, prefs: { orders: { workout: ["be", "sq"] } }, updated_at: "2026-12-24T09:00:00Z" };
  far.put("user_preferences", theirs);
  await source.store.save(ME, [{ table: "user_preferences", row: { prefs: mine.prefs } }]);
  await open();
  fireEvent.click(await screen.findByRole("button", { name: /1 change needs your answer/ }));
  const panel = within(await sheet());
  expect(await panel.findByRole("row", { name: "Exercises: Bench Press, Squat Exercises: Squat, Bench Press" })).toBeVisible();
});

it("keeps every exercise on its own line in the week, and opens what was done on another day", async () => {
  known();
  for (const [id, name] of [["be", "Bench Press"], ["de", "Deadlift"]]) far.put("workout_items", { id, user_id: ME, name, category_id: "c", unit: "kg", is_archived: false, updated_at: "2026-12-01T08:00:00Z" });
  far.put("workout_logs", log("a", before, 60, 60));
  far.put("workout_logs", { ...log("b", before, 40, 60), item_id: "be" });
  far.put("workout_logs", log("c", addDays(today, -1), 62.5, 50));
  await open();
  const week = within(await screen.findByRole("region", { name: "Workout: This week" }));
  const box = await week.findByRole("button", { name: "Squat, 62.5 kg" });
  const line = (one: Element) => [...one.parentElement!.children].indexOf(one);
  expect(line(week.getByRole("button", { name: "Bench Press, 40 kg" }))).toBe(0);
  expect([line(week.getByRole("button", { name: "Squat, 60 kg" })), line(box)]).toEqual([1, 1]);
  fireEvent.click(box);
  const panel = await sheet();
  expect(panel).toHaveTextContent("62.5 kg");
  expect(within(panel).queryByRole("spinbutton")).toBeNull();
  fireEvent.click(within(panel).getByRole("button", { name: "Done" }));
  await closed();
  expect(far.calls).toEqual([]);
});

it("shows only what was done on the day chosen, and today the last weight", async () => {
  known();
  far.put("workout_logs", log("a", before, 60, 60));
  await open();
  const day = (date: string) => within(screen.getByRole("region", { name: "Workout: This week" })).getByRole("button", { name: new RegExp(` ${Number(date.slice(8))} `) });
  await waitFor(() => expect(rowOf()).toHaveTextContent("60 kg"));
  fireEvent.click(day(addDays(today, -1)));
  await waitFor(() => expect(rowOf()).not.toHaveTextContent("60 kg"));
  fireEvent.click(day(before));
  await waitFor(() => expect(rowOf()).toHaveTextContent("60 kg"));
  const week = screen.getByRole("region", { name: "Workout: This week" });
  expect([...week.querySelectorAll("[data-on]")]).toEqual([within(week).getByRole("button", { name: "Squat, 60 kg" }).closest("[role=group]")]);
});

it("shows in its calendar what was done, from A to Z in the legend, and the weight of the one chosen", async () => {
  known();
  far.put("workout_items", { id: "be", user_id: ME, name: "Bench Press", category_id: "c", unit: "kg", is_archived: false, updated_at: "2026-12-01T08:00:00Z" });
  far.put("workout_logs", log("a", today, 60, 60));
  far.put("workout_logs", { ...log("b", today, 40, 60), item_id: "be" });
  await open();
  tap("Workout calendar");
  const panel = await sheet();
  const done = await within(panel).findByRole("button", { name: /Bench Press 40 kg, Squat 60 kg$/ });
  expect(done).not.toHaveTextContent("60");
  expect(within(within(panel).getByRole("group", { name: "Show only" })).getAllByRole("button").map((one) => one.textContent)).toEqual(["Bench Press", "Squat"]);
  tap("Squat", panel);
  expect(done).toHaveAccessibleName(/, Squat 60 kg$/);
  expect(done).toHaveTextContent("60");
});

it("records a time beside the distance, for an exercise that has records already, and leaves it out when empty", async () => {
  known();
  far.put("workout_items", { id: "cy", user_id: ME, name: "Cycling", category_id: "c", unit: "km", is_archived: false, updated_at: "2026-12-01T08:00:00Z" });
  far.put("workout_logs", { ...log("a", before, 5, 60), item_id: "cy" });
  await open();
  tap("Edit workout");
  const list = await sheet();
  tap("Edit Cycling", list);
  const edit = within(screen.getByRole("dialog", { name: "Edit exercise" }));
  expect(edit.getByLabelText("Unit")).toBeDisabled();
  fireEvent.click(edit.getByRole("switch", { name: "minutes" }));
  fireEvent.click(edit.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(far.rows("workout_items")[1]).toMatchObject({ unit: "km", extra_units: ["minutes"] }));
  fireEvent.click(within(list).getByRole("button", { name: "Done" }));
  await closed();
  expect(far.rows("workout_logs")[0]).not.toHaveProperty("extras");

  const ridden = () => far.rows("workout_logs").filter((row) => row.date === today);
  tap("Cycling");
  let panel = await sheet();
  expect(within(panel).getByRole("spinbutton", { name: "Time" })).toHaveAttribute("aria-valuetext", "– min");
  tap("Done", panel);
  await closed();
  await waitFor(() => expect(ridden()).toMatchObject([{ weight_kg: 5 }]));
  expect(ridden()[0]).not.toHaveProperty("extras");

  tap("Cycling");
  panel = await sheet();
  tap("5 km", panel);
  tap("1 min more", panel);
  tap("1 min more", panel);
  tap("Done", panel);
  await closed();
  await waitFor(() => expect(ridden()).toMatchObject([{ weight_kg: 5, extras: { minutes: 2 } }]));
  expect(rowOf("Cycling")).toHaveTextContent("5 km2 min");

  tap("Cycling");
  panel = await sheet();
  tap("5 km, 2 min", panel);
  tap("1 min less", panel);
  tap("1 min less", panel);
  expect(within(panel).getByRole("button", { name: "1 min less" })).toBeDisabled();
  tap("Done", panel);
  await closed();
  await waitFor(() => expect(ridden()).toMatchObject([{ extras: {} }]));
  expect(ridden()).toHaveLength(1);
});

it("turns on a time in the window itself, for the next days too, and records nothing by that", async () => {
  known();
  far.put("workout_logs", log("a", before, 60, 60));
  await open();
  tap("Squat");
  const panel = await sheet();
  fireEvent.change(within(panel).getByRole("combobox", { name: "Also record" }), { target: { value: "minutes" } });
  await waitFor(() => expect(within(panel).getAllByRole("spinbutton", { name: "Time" })[0]).toHaveAttribute("aria-valuetext", "– min"));
  expect(within(panel).queryByRole("option", { name: "Time" })).toBeNull();
  await waitFor(() => expect(far.rows("workout_items")[0]).toMatchObject({ name: "Squat", unit: "kg", extra_units: ["minutes"] }));
  expect(weights()).toEqual([[before, 60]]);
  tap("1 min more", panel);
  tap("Done", panel);
  await closed();
  await waitFor(() => expect(far.rows("workout_logs")[1]).toMatchObject({ weight_kg: 60, extras: { minutes: 1 } }));
});
