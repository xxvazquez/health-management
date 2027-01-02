import { expect, it, vi } from "vitest";
import { patientFetch } from "../../../supabase/functions/_shared/patient";
import { dueNow, emailOf, localNow, type EntryRow, type TaskRow } from "../../../supabase/functions/home-reminders/due";
import { feelingsWeek, homeWeek, isWeekly, mealsWeek, routinesWeek, shownTo, stoolWeek, supplementsWeek, symptomsWeek, weeklyEmail, workoutWeek, type DoneRow } from "../../../supabase/functions/home-reminders/weekly";

const task = (more: Partial<TaskRow> = {}): TaskRow => ({ id: "m", owner_id: "me", name: "Rotate the mattress", repeat: "quarterly", every: 1, remind_from: "2027-01-05", remind_at: "18:00", reminded_on: null, ...more });
const done = (date: string): EntryRow => ({ task_id: "m", date, covers: "day" });
const names = (tasks: TaskRow[], entries: EntryRow[], day: string, clock = "18:00") => dueNow(tasks, entries, { day, clock }).map((one) => one.task.id);

it("sends from the chosen hour on, once a day, every week until it is done", () => {
  expect(names([task()], [done("2027-01-10")], "2027-04-11", "17:45")).toEqual([]);
  // A run that comes late still sends.
  expect(names([task()], [done("2027-01-10")], "2027-04-11", "21:15")).toEqual(["m"]);
  expect(names([task({ reminded_on: "2027-04-11" })], [done("2027-01-10")], "2027-04-11")).toEqual([]);
  expect(names([task({ reminded_on: "2027-04-11" })], [done("2027-01-10")], "2027-04-17")).toEqual([]);
  expect(names([task({ reminded_on: "2027-04-11" })], [done("2027-01-10")], "2027-04-18")).toEqual(["m"]);
  expect(names([task()], [done("2027-01-10"), done("2027-04-16")], "2027-04-18")).toEqual([]);
  expect(names([task({ remind_from: null }), task({ repeat: "daily" })], [], "2027-01-05")).toEqual([]);
});

it("knows the day and hour where they live, in summer and winter", () => {
  expect(localNow("Europe/Warsaw", new Date("2026-12-31T23:30:00Z"))).toEqual({ day: "2027-01-01", clock: "00:30" });
  expect(localNow("Europe/Warsaw", new Date("2026-07-01T07:00:00Z"))).toEqual({ day: "2026-07-01", clock: "09:00" });
});

it("puts everything due in one email, what is known to be overdue first, with names as they were typed", () => {
  const { subject, text, html } = emailOf([{ task: task({ name: "Clean <b>\"the\" & car", repeat: "monthly", every: 2, remind_from: "2027-04-03" }) }, { task: task(), last: { date: "2027-01-10", covers: "day" } }], "2027-04-11");
  expect(subject).toBe("Rotate the mattress and 1 more");
  expect(text).toContain('Rotate the mattress\nOverdue since Sun 11 Apr\nEvery 3 months · Last done Sun 10 Jan\n\nClean <b>"the" & car\nEvery 2 months\n');
  expect(text).toMatch(/^Today at home\nSun 11 Apr\n/);
  expect(html).toContain('href="https://lauva.pl/#shared"');
  expect(html).toContain("Clean &#60;b&#62;&#34;the&#34; &#38; car");
});

it("tells of a new week on Mondays only, within the hour after the one chosen", () => {
  const at = (day: string, clock: string) => isWeekly("09:00", { day, clock });
  expect([at("2026-12-28", "08:45"), at("2026-12-28", "09:00"), at("2026-12-28", "09:59"), at("2026-12-28", "10:00"), at("2026-12-27", "09:00"), at("2026-12-29", "09:00")]).toEqual([false, true, true, false, false, false]);
  expect(isWeekly("23:00", { day: "2026-12-28", clock: "23:45" })).toBe(true);
});

it("looks only at what isn't hidden in Settings, and was chosen for the email", () => {
  expect(shownTo(null, null, true)).toEqual(["stool", "symptoms", "feelings", "workout", "meals", "supplements", "routines", "home"]);
  expect(shownTo(null, { stool: true, feelings: true, workout: true, home: true }, true)).toEqual(["symptoms", "meals", "supplements", "routines"]);
  expect(shownTo({ symptoms: true, feelings: true, meals: true, supplements: true, routines: true }, { stool: true, workout: true }, true)).toEqual(["home"]);
  expect(shownTo({ workout: true, stool: false }, null, false)).toEqual(["stool", "symptoms", "feelings", "meals", "supplements", "routines"]);
  expect(shownTo({ stool: true, symptoms: true, feelings: true, workout: true, meals: true, supplements: true, routines: true }, null, false)).toEqual([]);
});

it("writes the results of the week in a card for each area, and names as they were typed", () => {
  const { subject, text, html } = weeklyEmail("2026-12-28", [stoolWeek([{ bristol_scores: [2] }, { bristol_scores: [2, 5] }, { bristol_scores: [4] }])!, routinesWeek([{ id: "r", name: "Read <b>", repeat: "daily" }], [entry("r", "2026-12-21")])!]);
  expect(subject).toBe("Your week is ready");
  expect(text).toBe("Your week is ready\n21–27 Dec\n\nStool: 3 stools\nHard: 1.5\nNormal: 1\nLoose: 0.5\n\nRoutines\nRead <b>: 1 day\n\nOpen Trends: https://lauva.pl/trends/\n\nYou get this on Mondays. Change it in Settings.");
  expect(html).toContain('href="https://lauva.pl/trends/"');
  expect(html).toContain("Read &#60;b&#62;");
  expect(html).not.toMatch(/Workout|Our home|undefined|NaN/);
});

const entry = (task_id: string, date: string, more: Partial<DoneRow> = {}): DoneRow => ({ task_id, date, covers: "day", amount: 1, person_id: "me", ...more });

it("compares the last weight of the week with that of an earlier day, in the person's order", () => {
  const lift = (item_id: string, date: string, weight_kg: number, updated_at = `${date}T10:00:00Z`, extras: Record<string, number> | null = null) => ({ item_id, date, weight_kg, extras, updated_at });
  const exercises = [{ id: "s", name: "Squat", unit: "kg" }, { id: "b", name: "Bench", unit: "kg" }, { id: "r", name: "Row", unit: "minutes" }, { id: "x", name: "Not done", unit: "kg" }].map((exercise) => ({ ...exercise, extra_units: exercise.id === "r" ? ["km"] : null }));
  const week = [lift("b", "2026-12-23", 41, "2026-12-23T11:00:00Z"), lift("b", "2026-12-23", 50, "2026-12-23T09:00:00Z"), lift("s", "2026-12-21", 60), lift("r", "2026-12-23", 15, undefined, { kcal: 90, km: 3 }), lift("archived", "2026-12-24", 9)];
  const { end, lines } = workoutWeek(exercises, week, [lift("b", "2026-12-16", 42.5), lift("r", "2026-12-16", 15)], ["r", "s"])!;
  expect(end).toBe("2 days");
  expect(lines!.map(({ name, value, change }) => [name, value, change?.by])).toEqual([["Row", "15 min", 0], ["Squat", "60 kg", undefined], ["Bench", "41 kg", -1.5]]);
  // What else was recorded, in the order of the exercise, and only where there is any.
  expect(lines!.map(({ also }) => also)).toEqual(["3 km, 90 kcal", undefined, undefined]);
  expect(workoutWeek(exercises, [lift("archived", "2026-12-24", 9)], [], null)).toBeNull();
});

it("counts the days of a routine once each, and leaves out one that wasn't marked", () => {
  const routines = [{ id: "a", name: "Walk", repeat: "daily" as const }, { id: "b", name: "Mask", repeat: "weekly" as const }, { id: "c", name: "Read", repeat: "daily" as const }];
  const done = [entry("a", "2026-12-21"), entry("a", "2026-12-21"), entry("a", "2026-12-22"), entry("b", "2026-12-21", { covers: "week", amount: 2 })];
  expect(routinesWeek(routines, done)!.lines).toEqual([{ name: "Walk", value: "2 days" }, { name: "Mask", value: "2 times" }]);
  expect(routinesWeek(routines, [])).toBeNull();
});

it("counts the days of a supplement, however many doses, the most first, and how often one from a sheet by the week", () => {
  const supplements = [{ id: "b", name: "Zinc" }, { id: "a", name: "Iron" }, { id: "c", name: "Magnesium" }];
  const done = [entry("a", "2026-12-21", { amount: 2 }), entry("a", "2026-12-21"), entry("a", "2026-12-23"), entry("b", "2026-12-21", { covers: "week", amount: 2 })];
  expect(supplementsWeek(supplements, done)!.lines).toEqual([{ name: "Iron", value: "2 days" }, { name: "Zinc", value: "2 times on paper" }]);
  expect(supplementsWeek(supplements, [])).toBeNull();
});

const items = [{ id: "h", name: "Headache", category_id: "body" }, { id: "b", name: "Bloating", category_id: "body" }, { id: "c", name: "Calm", category_id: "felt" }, { id: "s", name: "Stress", category_id: "own" }];
const groups = { felt: true, own: "scale" } as const;
const log = (item_id: string, date: string, value: number | null = null, updated_at = `${date}T10:00:00Z`) => ({ item_id, date, value, updated_at });

it("counts the days of each symptom once, the most first, without how strong it was", () => {
  const logs = [log("h", "2026-12-21", 3), log("h", "2026-12-21"), log("b", "2026-12-21"), log("b", "2026-12-22"), log("c", "2026-12-25"), log("s", "2026-12-26", 4), log("archived", "2026-12-27")];
  expect(symptomsWeek(items, logs, groups, ["h", "b"])).toEqual({ area: "symptoms", end: "2 of 7 days", lines: [{ name: "Bloating", value: "2 of 7 days" }, { name: "Headache", value: "1 of 7 days" }] });
  expect(symptomsWeek(items, [log("c", "2026-12-25")], groups, null)).toBeNull();
});

it("counts only answered days as low, in the middle and high, and the last of two answers on a day", () => {
  const checkin = (date: string, mood: number | null, energy: number | null) => ({ date, mood, energy, overwhelm: null });
  const logs = [log("s", "2026-12-21", 5, "2026-12-21T12:00:00Z"), log("s", "2026-12-21", 1, "2026-12-21T09:00:00Z"), log("s", "2026-12-22"), log("c", "2026-12-25"), log("h", "2026-12-25", 2)];
  const week = feelingsWeek([checkin("2026-12-21", 2, null), checkin("2026-12-22", 3, null), checkin("2026-12-23", 4, 1)], items, logs, groups, null)!;
  const text = weeklyEmail("2026-12-28", [week]).text;
  expect(text).toContain("How you feel\nFrom 1 to 5\nMood: 3 days, 1 low, 1 middle, 1 high\nEnergy: 1 day, 1 low, 0 middle, 0 high\nStress: 1 day, 0 low, 0 middle, 1 high\nDays with feelings: 1 of 7 days\nCalm: 1 of 7 days\n\n");
  expect(feelingsWeek([checkin("2026-12-21", null, null)], items, [log("h", "2026-12-21")], groups, null)).toBeNull();
});

it("counts what two people did together for both, once in all, with the same colours on both phones", () => {
  const done = [entry("t", "2026-12-21"), entry("t", "2026-12-22", { person_id: "you" }), entry("t", "2026-12-23", { person_id: null })];
  expect(homeWeek(done, "me", "Sam", "me")).toEqual({ area: "home", end: "3 times, 1 together", parts: [{ name: "You", n: 2, tone: "me" }, { name: "Sam", n: 2, tone: "partner" }] });
  expect(homeWeek(done, "you", "Alex", "me")!.parts!.map(({ tone }) => tone)).toEqual(["partner", "me"]);
  expect(homeWeek([], "me", "Sam", null)).toBeNull();
});

it("asks the database again when its clock is behind, and only then", async () => {
  const refused = () => new Response('{"message":"JWT issued at future"}', { status: 401 });
  const send = vi.fn<typeof fetch>().mockResolvedValueOnce(refused()).mockResolvedValueOnce(new Response("rows"));
  expect(await (await patientFetch(send, [0, 0])("https://db.invalid")).text()).toBe("rows");
  expect(send).toHaveBeenCalledTimes(2);

  const never = vi.fn<typeof fetch>(async () => refused());
  expect((await patientFetch(never, [0, 0])("https://db.invalid")).status).toBe(401);
  expect(never).toHaveBeenCalledTimes(3);

  const other = vi.fn<typeof fetch>(async () => new Response('{"message":"JWT expired"}', { status: 401 }));
  expect(await (await patientFetch(other, [0, 0])("https://db.invalid")).text()).toContain("expired");
  expect(other).toHaveBeenCalledTimes(1);
});

it("says of meals what Trends does: the days of an ingredient, at which meal it was, and what was liked", () => {
  const foods = ["Oats", "Milk", "Old"].map((name) => ({ id: name, name, is_archived: name === "Old" }));
  const log = (item_id: string, date: string, meal_tag: string | null) => ({ item_id, date, meal_tag });
  const logs = [log("Oats", "2026-12-21", "Breakfast"), log("Milk", "2026-12-21", "Breakfast"), log("Oats", "2026-12-21", "Afternoon snack"), log("Oats", "2026-12-22", null), log("Old", "2026-12-23", "Lunch")];
  const week = mealsWeek({ foods, logs, about: [{ date: "2026-12-21", meal_tag: "Breakfast", rating: 5 }, { date: "2026-12-21", meal_tag: "Afternoon snack", rating: 3 }] })!;
  expect(weeklyEmail("2026-12-28", [week]).text).toContain("Meals\nDays recorded\nOats: 2 days\nMilk: 1 day\nAt which meal\nOats: breakfast 1 time, snack 1 time\nMilk: breakfast 1 time\nLiked most\nMilk, oats: 5 of 5, Breakfast, 1 time\n");
  expect(mealsWeek({ foods, logs: [], about: [] })).toBeNull();
});
