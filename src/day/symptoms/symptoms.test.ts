import { expect, it } from "vitest";
import type { Row } from "@/data/tables";
import { addSymptom, groupsFrom, lastDay, nameTaken, oftenOf, orderWithin, placeGroup, recordedByDay, strengthOf, symptomsFrom, tap, type Symptom } from "./symptoms";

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

it("puts the five of most days first, without today, and only when there are many", () => {
  const all = ["a", "b", "c", "d", "e", "f", "g", "h"].map((id) => symptom(id));
  const logs = [...all.flatMap(({ id }, i) => Array.from({ length: i }, (_, n) => log(`${id}${n}`, id, `2026-12-${String(n + 1).padStart(2, "0")}`))), ...Array.from({ length: 9 }, (_, n) => log(`t${n}`, "a"))];
  expect(oftenOf(all, logs, DAY)).toEqual([]);
  const names = oftenOf([...all, symptom("i"), symptom("old", false)], [...logs, log("o", "old", "2026-12-01")], DAY).map(({ id }) => id);
  expect(names).toEqual(["h", "g", "f", "e", "d"]);
});

it("keeps the order of the groups, and that of a symptom within its own", () => {
  const groups = [{ id: "1", item_type: "symptom", name: "Skin", sort_order: null }, { id: "2", item_type: "symptom", name: "Pain", sort_order: 1 }, { id: "3", item_type: "symptom", name: "Head", sort_order: 0 }, { id: "4", item_type: "workout", name: "Legs", sort_order: 0 }];
  expect(groupsFrom(groups).map(({ name }) => name)).toEqual(["Head", "Pain", "Skin"]);
  const placed = (id: string, after: string) => placeGroup(groupsFrom(groups), id, after).map((change) => "edit" in change && change.edit.id);
  expect(placed("3", "2")).toEqual(["2", "3", "1"]);
  expect(placed("1", "")).toEqual(["1", "3", "2"]);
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
  expect(group).toMatchObject({ table: "categories", row: { item_type: "symptom", name: "Skin", sort_order: 1 } });
  expect(item).toMatchObject({ row: { name: "Itching", category_id: "row" in group && group.row.id } });
});
