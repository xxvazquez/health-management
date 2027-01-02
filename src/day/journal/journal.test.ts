import { expect, it } from "vitest";
import { momentOf } from "../time";
import { byDayFrom, byMonth, clockIn, search, type Entry } from "./journal";

const entry = (id: string, date: string, created_at: string, body = id): Entry => ({ id, date, title: null, body, created_at });

it("says no hour for what was written down on another day", () => {
  expect(clockIn(entry("a", "2026-12-24", momentOf("2026-12-24", "21:40")))).toBe("21:40");
  expect(clockIn(entry("a", "2026-12-24", momentOf("2026-12-25", "09:00")))).toBe("");
});

it("orders a day by its hours, one in the morning last, and months from the newest", () => {
  const all = [entry("night", "2026-12-24", momentOf("2026-12-24", "01:00")), entry("morning", "2026-12-24", momentOf("2026-12-24", "08:00")), entry("november", "2026-11-02", momentOf("2026-11-02", "08:00"))];
  expect(byDayFrom(all).get("2026-12-24")!.map(({ id }) => id)).toEqual(["morning", "night"]);
  expect(byMonth(all).map(([month, those]) => [month, those.map(({ id }) => id)])).toEqual([["2026-12", ["night", "morning"]], ["2026-11", ["november"]]]);
});

it("shows a word that was looked for where it can be seen", () => {
  const at = momentOf("2026-12-24", "21:40");
  expect(search(entry("a", "2026-12-24", at, "A walk\nby the river"), "WALK")).toEqual({ in: "first", found: { before: "A ", word: "walk", after: "" } });
  expect(search(entry("a", "2026-12-24", at, "First frost on the balcony.\nA short walk to the roofs"), "walk")).toEqual({ in: "rest", found: { before: "… balcony. A short ", word: "walk", after: " to the roofs" } });
  expect(search(entry("a", "2026-12-24", at, "A walk"), "swim")).toBeNull();
});
