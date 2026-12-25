import { expect, it } from "vitest";
import { dueNow, emailOf, localNow, type EntryRow, type TaskRow } from "../../../supabase/functions/home-reminders/due";

const task = (more: Partial<TaskRow> = {}): TaskRow => ({ id: "m", owner_id: "me", name: "Rotate the mattress", repeat: "quarterly", every: 1, remind_from: "2027-01-05", remind_at: "18:00", reminded_on: null, ...more });
const done = (date: string): EntryRow => ({ task_id: "m", date, covers: "day" });
const names = (tasks: TaskRow[], entries: EntryRow[], day: string, clock = "18:00") => dueNow(tasks, entries, { day, clock }).map((one) => one.task.id);

it("sends from the chosen hour on, once a day, every week until it is done", () => {
  expect(names([task()], [done("2027-01-10")], "2027-04-10", "17:45")).toEqual([]);
  // A run that comes late still sends.
  expect(names([task()], [done("2027-01-10")], "2027-04-10", "21:15")).toEqual(["m"]);
  expect(names([task({ reminded_on: "2027-04-10" })], [done("2027-01-10")], "2027-04-10")).toEqual([]);
  expect(names([task({ reminded_on: "2027-04-10" })], [done("2027-01-10")], "2027-04-16")).toEqual([]);
  expect(names([task({ reminded_on: "2027-04-10" })], [done("2027-01-10")], "2027-04-17")).toEqual(["m"]);
  expect(names([task()], [done("2027-01-10"), done("2027-04-16")], "2027-04-17")).toEqual([]);
  expect(names([task({ remind_from: null }), task({ repeat: "daily" })], [], "2027-01-05")).toEqual([]);
});

it("knows the day and hour where they live, in summer and winter", () => {
  expect(localNow("Europe/Warsaw", new Date("2026-12-31T23:30:00Z"))).toEqual({ day: "2027-01-01", clock: "00:30" });
  expect(localNow("Europe/Warsaw", new Date("2026-07-01T07:00:00Z"))).toEqual({ day: "2026-07-01", clock: "09:00" });
});

it("puts everything due in one email, with names as they were typed", () => {
  const { text, html } = emailOf([{ task: task(), last: { date: "2027-01-10", covers: "day" } }, { task: task({ name: "Clean <b>\"the\" & car" }) }], "2027-04-10");
  expect(text).toBe('Rotate the mattress\nLast done Sun 10 Jan\n\nClean <b>"the" & car');
  expect(html).toContain("Clean &#60;b&#62;&#34;the&#34; &#38; car");
});
