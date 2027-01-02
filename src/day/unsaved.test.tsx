// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import { leaveScreen } from "@/testing/leaveScreen";
import { DayScreen } from "./DayScreen";

const ME = "me";
let far: ReturnType<typeof imitateServer>;
let source: Source;
let n = 0;

beforeAll(() => {
  window.scrollTo = () => undefined;
});
beforeEach(async () => {
  window.localStorage.clear();
  far = imitateServer();
  source = { store: await openStore(`unsaved-${++n}`), server: far.server, owner: ME };
  far.put("home_tasks", { id: "di", user_id: ME, name: "Dishes", category: "Kitchen", is_shared: true, repeat: "daily", per_period: 1, sort_order: 0, is_archived: false, print_only: false, updated_at: "2026-12-01T08:00:00Z" });
});
afterEach(async () => {
  await leaveScreen();
  source.store.close();
});

const press = async (name: string, inside?: HTMLElement) => fireEvent.click(await (inside ? within(inside) : screen).findByRole("button", { name }));
const open = () => render(<DayScreen open={async () => source} />);
/** The phone closes the app without a word, and it is opened again. */
const again = () => (cleanup(), open());
const sheet = (name: string) => screen.findByRole("dialog", { name });
const editHome = async () => {
  open();
  await press("Home");
  await screen.findByText("Dishes");
  await press("Edit our home");
};

it("opens a new task again as it was left, on Home, and only once after it is saved", async () => {
  await editHome();
  await press("Add a home task");
  let form = await sheet("New task");
  fireEvent.change(within(form).getByLabelText("Name"), { target: { value: "Water the ferns" } });
  fireEvent.change(within(form).getByLabelText("Times"), { target: { value: "2" } });
  again();
  form = await sheet("New task");
  expect(within(form).getByLabelText("Name")).toHaveValue("Water the ferns");
  expect(within(form).getByLabelText("Times")).toHaveValue("2");
  expect(await screen.findByRole("heading", { name: "Our home" })).toBeInTheDocument();
  await press("Save", form);
  await waitFor(() => expect(far.rows("home_tasks").map((row) => [row.name, row.per_period])).toEqual([["Dishes", 1], ["Water the ferns", 2]]));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "New task" })).not.toBeInTheDocument());
  again();
  await press("Home");
  await screen.findByText("Water the ferns");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("keeps only what was changed of a task, so a change from the other phone stays", async () => {
  await editHome();
  await press("Edit Dishes");
  fireEvent.change(within(await sheet("Edit task")).getByLabelText("Name"), { target: { value: "Wash up" } });
  cleanup();
  await source.store.save(ME, [{ table: "home_tasks", edit: { id: "di", per_period: 3 } }]);
  open();
  const form = await sheet("Edit task");
  expect(within(form).getByLabelText("Times")).toHaveValue("3");
  await press("Save", form);
  await waitFor(() => expect(far.rows("home_tasks")[0]).toMatchObject({ name: "Wash up", per_period: 3 }));
});

it("never puts what was typed for a task that is gone into a new one", async () => {
  await editHome();
  await press("Edit Dishes");
  fireEvent.change(within(await sheet("Edit task")).getByLabelText("Name"), { target: { value: "Wash up" } });
  cleanup();
  await source.store.save(ME, [{ table: "home_tasks", remove: { id: "di" } }]);
  open();
  await press("Home");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await press("Edit our home");
  await press("Add a home task");
  expect(within(await sheet("New task")).getByLabelText("Name")).toHaveValue("");
});

it("forgets what was discarded, and shows it to nobody else", async () => {
  await editHome();
  await press("Add a home task");
  fireEvent.change(within(await sheet("New task")).getByLabelText("Name"), { target: { value: "Ferns" } });
  cleanup();
  const other = { ...source, owner: "other" };
  render(<DayScreen open={async () => other} />);
  await screen.findByRole("button", { name: "Home" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  again();
  await press("Cancel", await sheet("New task"));
  await press("Discard");
  again();
  await screen.findByRole("button", { name: "Home" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("opens a new exercise again with its own unit, and a stool choice in its section", async () => {
  open();
  await press("Edit workout");
  await press("Add an exercise");
  let form = await sheet("New exercise");
  fireEvent.change(within(form).getByLabelText("Name"), { target: { value: "Rope" } });
  fireEvent.change(within(form).getByLabelText("Unit"), { target: { value: "Other…" } });
  fireEvent.change(within(form).getByLabelText("Your unit"), { target: { value: "jumps" } });
  again();
  form = await sheet("New exercise");
  expect(within(form).getByLabelText("Name")).toHaveValue("Rope");
  expect(within(form).getByLabelText("Your unit")).toHaveValue("jumps");
  await press("Save", form);
  await waitFor(() => expect(far.rows("workout_items").map((row) => row.name)).toEqual(["Rope"]));
  again();
  await press("Edit stool");
  await press("Edit Paper");
  await press("Add to Paper");
  fireEvent.change(within(await sheet("New choice")).getByLabelText("Name"), { target: { value: "Two sheets" } });
  again();
  await press("Save", await sheet("New choice"));
  await within(await sheet("Paper")).findByText("Two sheets");
  await press("Edit Two sheets");
  fireEvent.change(within(await sheet("Edit choice")).getByLabelText("Name"), { target: { value: "Three sheets" } });
  again();
  form = await sheet("Edit choice");
  expect(within(form).getByLabelText("Name")).toHaveValue("Three sheets");
  await press("Back", form);
  await press("Discard");
  again();
  await screen.findByRole("button", { name: "Edit stool" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("opens the group of a list again with the name that was typed", async () => {
  far.put("home_tasks", { ...far.rows("home_tasks")[0], id: "wi", name: "Windows", category: "Bedroom" });
  await editHome();
  await press("Edit group Kitchen");
  fireEvent.change(within(await sheet("Edit group")).getByLabelText("Name"), { target: { value: "Cooking" } });
  again();
  expect(within(await sheet("Edit group")).getByLabelText("Name")).toHaveValue("Cooking");
});
