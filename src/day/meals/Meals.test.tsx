// @vitest-environment jsdom
import "fake-indexeddb/auto";
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import { leaveScreen } from "@/testing/leaveScreen";
import { DayScreen } from "../DayScreen";
import { addDays, dayOf } from "../time";

const today = dayOf(new Date());
let far: ReturnType<typeof imitateServer>;
let source: Source;
let n = 0;

beforeEach(async () => {
  far = imitateServer();
  far.put("categories", { id: "g", user_id: "me", item_type: "food", name: "Fruit" });
  for (const name of ["Apple", "Pear"]) far.put("food_items", { id: name, user_id: "me", name, category_id: "g", is_archived: false });
  source = { store: await openStore(`meals-${++n}`), server: far.server, owner: "me" };
});
afterEach(async () => {
  await leaveScreen();
  source.store.close();
});

const card = async () => {
  render(<DayScreen open={async () => source} />);
  return within(await screen.findByRole("region", { name: "Meals" }));
};
const click = (name: string | RegExp, inside: Pick<typeof screen, "getByRole"> = screen) => fireEvent.click(inside.getByRole("button", { name }));
const logs = () => far.rows("food_logs").map(({ item_id, meal_tag }) => `${String(item_id)}, ${String(meal_tag)}`);
const pressed = (name: string, on: boolean) => waitFor(() => expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", String(on)));

it("keeps the two snacks apart, takes back a second tap, and deletes both with what was said of them", async () => {
  const shown = await card();
  click(/^Snack/, shown);
  click("Morning");
  click("Apple");
  await pressed("Apple", true);
  click("Pear");
  click("Pear");
  await waitFor(() => expect(logs()).toEqual(["Apple, Morning snack"]));
  click("Afternoon");
  await pressed("Apple", false);
  click("Pear");
  click(/Rating and note/);
  click("Liked 4");
  await waitFor(() => expect(far.rows("meals")).toMatchObject([{ date: today, meal_tag: "Afternoon snack", rating: 4 }]));
  click("Done");
  expect(await shown.findByText("Morning: apple")).toBeInTheDocument();
  expect(shown.getByText("Afternoon: pear")).toBeInTheDocument();

  // The box of the day opens it too.
  click("Snack: Morning: apple, Afternoon: pear", shown);
  // A saved one is only read, so nothing in it can be tapped by accident.
  expect(screen.queryByRole("button", { name: "Apple" })).toBeNull();
  click("Delete");
  fireEvent.click(screen.getAllByRole("button", { name: "Delete" }).at(-1)!);
  await waitFor(() => expect([...far.rows("food_logs"), ...far.rows("meals")]).toEqual([]));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("adds what the search doesn't find, to the meal as well", async () => {
  const shown = await card();
  click(/^Lunch/, shown);
  const search = () => screen.getByRole("searchbox");
  fireEvent.change(search(), { target: { value: "pea" } });
  expect(screen.queryByRole("button", { name: "Apple" })).toBeNull();
  click("Pear");
  await pressed("Pear", true);
  expect(search()).toHaveValue("");
  expect(search()).toHaveFocus();
  fireEvent.change(search(), { target: { value: "lentils" } });
  click("Add “lentils”");
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  fireEvent.change(screen.getByRole("combobox", { name: "Group" }), { target: { value: "Fruit" } });
  click("Save");
  await waitFor(() => expect(logs()).toHaveLength(2));
  expect(far.rows("food_items").map(({ name }) => name)).toContain("Lentils");
  expect(await shown.findByText("Lentils, pear")).toBeInTheDocument();
});

it("asks before it records on an earlier day, and shows what has no meal without guessing one", async () => {
  const date = addDays(today, -1);
  far.put("food_logs", { id: "l", user_id: "me", item_id: "Apple", date, meal_tag: null, value: 1 });
  const shown = await card();
  click("Meals calendar", shown);
  const day = await screen.findAllByRole("button", { name: new RegExp(`^${Number(date.slice(8))} `) });
  fireEvent.click(day[0]);
  expect(await shown.findByText("Not by meal")).toBeInTheDocument();
  click(/^Lunch/, shown);
  expect(screen.queryByRole("searchbox")).toBeNull();
  click("Record");
  expect(await screen.findByRole("searchbox")).toBeInTheDocument();
});

it("keeps an open meal on its day when the next one begins", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${today}T20:00`) });
  try {
    const shown = await card();
    click("Dinner", shown);
    click("Apple");
    await waitFor(() => expect(logs()).toHaveLength(1));
    vi.setSystemTime(new Date(`${addDays(today, 1)}T08:00`));
    fireEvent(document, new Event("visibilitychange"));
    click("Pear");
    await waitFor(() => expect(far.rows("food_logs").map(({ date }) => date)).toEqual([today, today]));
  } finally {
    vi.useRealTimers();
  }
});
