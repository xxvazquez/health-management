import { expect, it } from "vitest";
import type { Row } from "@/data/tables";
import { saveGroupOrder } from "../parts/preferences";
import { feel, scalesFrom } from "./feelings";
import { addOneOff, oneOffsFrom, removeOneOff } from "./oneOffs";
import { addSymptom, groupsFrom, lastDay, nameTaken, orderWithin, putOn, recordedByDay, renameGroup, strengthOf, symptomsFrom, tap, type Symptom } from "./symptoms";

const DAY = "2026-12-20";
const log = (id: string, item_id: string, date = DAY, value: number | null = null): Row => ({ id, item_id, date, value });
const symptom = (id: string, on = true, group = "g"): Symptom => ({ id, name: id, group, on });

it("records with a tap, and takes away every copy of that day with the next", () => {
  expect(tap([], "a", DAY)).toMatchObject([{ table: "symptom_logs", row: { item_id: "a", date: DAY, value: null } }]);
  const logs = [log("1", "a"), log("2", "a"), log("3", "b"), log("4", "a", "2026-12-19")];
  expect(tap(logs, "a", DAY)).toEqual([
    { table: "symptom_logs", remove: { id: "1" } },
    { table: "symptom_logs", remove: { id: "2" } },
  ]);
});

it("brings back what a tap took away, with the strength it had", () => {
  const taken = [log("1", "a", DAY, 3), log("2", "a", "2026-12-19", 2)];
  expect(tap([], "a", DAY, taken)).toEqual([{ table: "symptom_logs", row: taken[0] }]);
});

it("knows a strength only where it was asked", () => {
  expect(strengthOf([log("1", "a", "2026-08-28", 1)], "a", "2026-08-28")).toBeNull();
  expect(strengthOf([log("1", "a", "2026-08-29", 1)], "a", "2026-08-29")).toBe(1);
  expect(strengthOf([log("1", "a", DAY, 2), log("2", "a", DAY, 3)], "a", DAY)).toBe(3);
  expect(strengthOf([log("1", "a")], "a", DAY)).toBeNull();
});

it("counts a symptom once a day, and leaves a day without one out", () => {
  const days = recordedByDay([log("1", "a"), log("2", "a"), log("3", "b")]);
  expect([...days]).toEqual([[DAY, new Set(["a", "b"])]]);
});

it("finds the last day up to the one looked at, and none for one never recorded", () => {
  const days = recordedByDay([log("1", "a", "2026-12-21"), log("2", "a", "2026-12-18"), log("3", "a", "2026-12-10"), log("4", "b")]);
  expect([lastDay(days, "a", DAY), lastDay(days, "a", "2026-12-21"), lastDay(days, "c", DAY)]).toEqual(["2026-12-18", "2026-12-21", undefined]);
});

it("shows the groups from A to Z until they are arranged, and a symptom keeps its place within its own", () => {
  const groups = [{ id: "1", item_type: "symptom", name: "Skin", sort_order: 0 }, { id: "2", item_type: "symptom", name: "Pain", sort_order: 1 }, { id: "3", item_type: "symptom", name: "Head" }, { id: "4", item_type: "workout", name: "Legs" }];
  const names = (preferences?: Row) => groupsFrom(groups, preferences, "symptoms").map(({ name }) => name);
  expect(names()).toEqual(["Head", "Pain", "Skin"]);
  const arrange = (...keys: string[]) => saveGroupOrder({ prefs: { orders: { workout: ["x"] } } }, "symptoms", keys.map((key) => ({ key, name: groups[Number(key) - 1].name })));
  const moved = arrange("2", "3");
  expect(names("row" in moved ? moved.row : undefined)).toEqual(["Pain", "Head", "Skin"]);
  // From A to Z nothing is kept, so a new group finds its place.
  expect(arrange("3", "2")).toMatchObject({ row: { prefs: { orders: { workout: ["x"] } } } });
  expect(arrange("3", "2")).not.toHaveProperty("row.prefs.orders.symptoms groups");
  const symptoms = symptomsFrom(["a", "b", "c"].map((id) => ({ id, name: id, category_id: id === "b" ? "2" : "1", is_archived: false })), undefined);
  expect(orderWithin(symptoms, ["c", "a"])).toEqual(["c", "b", "a"]);
});

it("brings back an archived symptom of that name, and makes a group only when it is new", () => {
  const all = [symptom("Nausea", false), symptom("Cramps")];
  const groups = [{ id: "g", name: "Digestion" }];
  expect(nameTaken(all, "cramps")).toBe("the list");
  expect(nameTaken(all, "nausea")).toBeNull();
  expect(nameTaken(all, "nausea", "Cramps")).toBe("Archived");
  expect(addSymptom(all, groups, "nausea", "digestion", DAY)).toEqual([{ table: "symptom_items", edit: { id: "Nausea", is_archived: false, category_id: "g" } }]);
  const [group, item] = addSymptom(all, groups, "Itching", "Skin", DAY);
  expect(group).toMatchObject({ table: "categories", row: { item_type: "symptom", name: "Skin" } });
  expect(item).toMatchObject({ row: { name: "Itching", category_id: "row" in group && group.row.id } });
});

it("stands a group on one card, and forgets that when it goes back", () => {
  const groups = ["Head", "Mind"].map((name) => ({ id: name, item_type: "symptom", name }));
  const names = (preferences: Row, card: "symptoms" | "feelings") => groupsFrom(groups, preferences, card).map(({ name }) => name);
  const moved = putOn({ prefs: { weeklyEmail: "08:00" } }, "Mind", "feelings");
  const row = ("row" in moved && moved.row) as Row;
  expect(row).toMatchObject({ prefs: { weeklyEmail: "08:00", feelingGroups: { Mind: true } } });
  expect([names(row, "symptoms"), names(row, "feelings")]).toEqual([["Head"], ["Mind"]]);
  expect(putOn(row, "Mind", "symptoms")).toMatchObject({ row: { prefs: { feelingGroups: {} } } });
});

it("gives a group another name, or puts it together with the one that has it", () => {
  const symptoms = [{ id: "a", name: "Rash", group: "1", on: true }, { id: "b", name: "Acne", group: "1", on: false }, { id: "c", name: "Itching", group: "2", on: true }];
  const groups = [{ id: "1", name: "Face" }, { id: "2", name: "Skin" }];
  expect(renameGroup(symptoms, groups, "1", "Head ")).toEqual([{ table: "categories", edit: { id: "1", name: "Head" } }]);
  expect(renameGroup(symptoms, groups, "1", "skin")).toEqual(["a", "b"].map((id) => ({ table: "symptom_items", edit: { id, category_id: "2" } })));
});

it("shows the last answer when two phones each gave one for a day, and leaves one behind when it is changed", () => {
  const slider = { id: "f", name: "Focus", group: "g", on: true, scale: true as const };
  const logs = [
    { id: "1", item_id: "f", date: "2026-12-01", value: 5, updated_at: "2026-12-01T10:00:00Z" },
    { id: "2", item_id: "f", date: "2026-12-01", value: 2, updated_at: "2026-12-01T09:00:00Z" },
    { id: "3", item_id: "f", date: "2026-12-02", value: null, updated_at: "2026-12-02T09:00:00Z" },
  ];
  const focus = scalesFrom([{ date: "2026-12-01", mood: 3, energy: null }], [slider], logs);
  expect(focus.map(({ name, byDay }) => [name, [...byDay]])).toEqual([["Mood", [["2026-12-01", 3]]], ["Energy", []], ["Overwhelm", []], ["Focus", [["2026-12-01", 5]]]]);
  expect(feel(focus[3], "2026-12-01", 4, logs)).toEqual([{ table: "symptom_logs", edit: { id: "1", value: 4 } }, { table: "symptom_logs", remove: { id: "2" } }]);
  expect(feel(focus[3], "2026-12-01", null, logs)).toEqual(["1", "2"].map((id) => ({ table: "symptom_logs", remove: { id } })));
});

it("lets a one-off come back on another day as the same symptom, and deletes only the day that was meant", () => {
  const nosebleed = { id: "n", name: "Nosebleed", group: "g", on: true, once: true as const };
  const added = addOneOff({ symptoms: [nosebleed], categories: [], preferences: undefined, notes: [] }, " nosebleed", "2026-12-20", "", "2026-12-20");
  expect(added).toEqual([{ table: "symptom_logs", row: expect.objectContaining({ item_id: "n", date: "2026-12-20", value: null }) }]);
  const logs = [log("1", "n", "2026-12-01"), log("2", "n", "2026-12-20")];
  const [last] = oneOffsFrom([nosebleed], logs, []);
  expect(removeOneOff(logs, [], last)).toEqual([{ table: "symptom_logs", remove: { id: "2" } }]);
});
