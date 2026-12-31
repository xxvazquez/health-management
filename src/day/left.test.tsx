// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import { leaveScreen } from "@/testing/leaveScreen";
import { DayScreen } from "./DayScreen";
import { addDays, dayOf, wholeDay } from "./time";

const ME = "me";
const today = dayOf(new Date());
let source: Source;
let n = 0;

beforeAll(() => {
  window.scrollTo = ((_: number, y: number) => void (window.scrollY = y)) as typeof window.scrollTo;
});
beforeEach(async () => {
  const far = imitateServer();
  source = { store: await openStore(`left-${++n}`), server: far.server, owner: ME };
  for (let i = 1; i < 300; i += 3) far.put("stool_logs", { id: `s${i}`, user_id: ME, date: addDays(today, -i), time: "08:00", bristol_scores: [4], updated_at: "2026-12-01T08:00:00Z" });
  window.scrollY = 0;
});
afterEach(async () => {
  await leaveScreen();
  vi.restoreAllMocks();
  source.store.close();
});

const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole("button", { name }));
const open = () => render(<DayScreen open={async () => source} />);
const goTo = async (place: string) => fireEvent.click(within(await screen.findByRole("navigation", { name: "Places" })).getByRole("button", { name: place }));
const period = () => screen.findByRole("combobox", { name: /period/i });
const hide = () => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  fireEvent(document, new Event("visibilitychange"));
  vi.restoreAllMocks();
};

it("finds each place as far down and as it was left, and a second tap on it goes to the top", async () => {
  open();
  await goTo("Trends");
  await press(/^Stool/);
  expect(screen.getByRole("button", { name: /^Stool/ })).toHaveAttribute("aria-expanded", "false");
  window.scrollY = 640;
  await goTo("Diary");
  expect(window.scrollY).toBe(0);
  window.scrollY = 120;
  await goTo("Trends");
  expect(window.scrollY).toBe(640);
  expect(screen.getByRole("button", { name: /^Stool/ })).toHaveAttribute("aria-expanded", "false");
  await goTo("Diary");
  expect(window.scrollY).toBe(120);
  await goTo("Diary");
  expect(window.scrollY).toBe(0);
});

it("opens as it was left after the phone closed the app, and afresh on another day", async () => {
  open();
  fireEvent.click(within(await screen.findByRole("region", { name: "Workout: This week" })).getByRole("button", { name: new RegExp(`^${wholeDay(addDays(today, -2))}`) }));
  await goTo("Trends");
  fireEvent.change(await period(), { target: { value: "Everything" } });
  window.scrollY = 300;
  hide();
  cleanup();
  window.scrollY = 0;
  open();
  expect(await period()).toHaveValue("Everything");
  expect(window.scrollY).toBe(300);
  await goTo("Diary");
  expect(await screen.findByRole("button", { name: "Workout: back to today" })).toBeInTheDocument();
  cleanup();
  const left = JSON.parse(window.localStorage.getItem("lauva-left")!) as object;
  window.localStorage.setItem("lauva-left", JSON.stringify({ ...left, on: addDays(today, -1) }));
  open();
  await screen.findByRole("button", { name: "Workout calendar" });
  expect(screen.queryByRole("button", { name: "Workout: back to today" })).not.toBeInTheDocument();
});
