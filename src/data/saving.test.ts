import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { imitateServer } from "./imitation";
import { NotSavedError, openStore, type Store } from "./store";
import { RefusedError, send, settle, StuckError, sync, UnreachableError } from "./sync";
import { TABLE_NAMES, type Row, type TableName } from "./tables";

const ME = "me";
let store: Store;
let other: Store;
let far: ReturnType<typeof imitateServer>;
let n = 0;

beforeEach(async () => {
  n += 1;
  store = await openStore(`phone-${n}`);
  other = await openStore(`second-${n}`);
  far = imitateServer();
});
afterEach(() => {
  vi.restoreAllMocks();
  store.close();
  other.close();
});

const stool = (more: Row = {}): Row => ({ id: "s1", date: "2026-12-24", bristol_scores: [4], note: null, ...more });
const put = (row: Row, on = store, table: TableName = "stool_logs") => on.save(ME, [{ table, row }]);
const drop = (row: Row, on = store) => on.save(ME, [{ table: "stool_logs", remove: row }]);
const syncAll = (on = store) => sync(on, far.server, ME, TABLE_NAMES);
const notes = async (on: Store) => (await on.rows(ME, "stool_logs")).map((row) => row.note);

/** One valid record of every table, with what it depends on. */
const ONE: Record<TableName, Row> = {
  categories: { id: "c", item_type: "symptom", name: "Head" },
  symptom_items: { id: "i", category_id: "c", name: "Headache" },
  symptom_logs: { id: "l", item_id: "i", date: "2026-12-24", value: 2 },
  symptom_diary: { id: "d", item_id: "i", date: "2026-12-24", content: "After a short night" },
  supplement_items: { id: "i", category_id: "c", name: "Iron" },
  supplement_logs: { id: "l", item_id: "i", date: "2026-12-24", value: 1 },
  supplement_paper_days: { item_id: "i", date: "2026-12-24" },
  habit_items: { id: "i", category_id: "c", name: "Walk" },
  habit_logs: { id: "l", item_id: "i", date: "2026-12-24", value: 1 },
  workout_items: { id: "i", category_id: "c", name: "Squat" },
  workout_logs: { id: "l", item_id: "i", date: "2026-12-24", weight_kg: 62.5, extras: { minutes: 25 } },
  food_items: { id: "i", category_id: "c", name: "Rice" },
  food_logs: { id: "l", item_id: "i", date: "2026-12-24", meal_tag: "Lunch" },
  meals: { date: "2026-12-24", meal_tag: "Lunch", rating: 4 },
  stool_logs: stool(),
  stool_options: { id: "o", kind: "color", label: "Brown" },
  period_logs: { id: "p", date: "2026-12-24", intensity: "Light" },
  checkins: { date: "2026-12-24", mood: 3 },
  blood_pressure: { id: "b", systolic: 120, diastolic: 80 },
  journal_entries: { id: "j", date: "2026-12-24", body: "żółć 🙂" },
  home_tasks: { id: "h", name: "Vacuum", repeat: "weekly" },
  home_task_entries: { id: "e", task_id: "h", date: "2026-12-24", covers: "day", amount: 1 },
  home_sheet_pages: { id: "s", owner_id: ME, kind: "daily", name: "Kitchen", icon: "lucide:utensils", write_in: 2 },
  home_settings: { owner_id: ME, prefs: { tracking: "paper" } },
  partner_links: { id: "k", user_a_id: ME, user_b_id: "partner" },
  notes: { id: "n", sender_id: ME, recipient_id: "partner", thread_root_id: null, category: "note", body: "żółć 🙂" },
  user_preferences: { prefs: { sections: ["stool"] } },
};

it("tells another window with the same records what changed", async () => {
  const window = await openStore(`phone-${n}`);
  const told = vi.fn();
  window.onChange(told);
  await put(stool());
  await vi.waitFor(() => expect(told.mock.calls).toEqual([[["stool_logs"]]]));
  window.close();
});

it("tells in which tables another device changed something, and nothing when it didn't", async () => {
  far.put("categories", { ...ONE.categories, user_id: ME });
  await syncAll();
  const told = vi.fn();
  store.onChange(told);
  await syncAll();
  expect(told).not.toHaveBeenCalled();
  far.put("stool_logs", stool({ user_id: ME }));
  far.drop("categories", { ...ONE.categories, user_id: ME });
  await syncAll();
  expect(told.mock.calls).toEqual([[["categories", "stool_logs"]]]);
});

describe("every kind of record", () => {
  it.each(TABLE_NAMES)("%s is added offline, sent, changed and deleted", async (table) => {
    far.put("categories", { ...ONE.categories, user_id: ME });
    if (table === "symptom_logs" || table === "symptom_diary") far.put("symptom_items", { ...ONE.symptom_items, user_id: ME });
    if (table === "food_logs") far.put("food_items", { ...ONE.food_items, user_id: ME });
    if (table === "workout_logs") far.put("workout_items", { ...ONE.workout_items, user_id: ME });
    if (table === "home_task_entries") far.put("home_tasks", { ...ONE.home_tasks, user_id: ME });
    if (table === "categories") far.drop("categories", { ...ONE.categories, user_id: ME });
    far.state.down = true;
    await put(ONE[table], store, table);
    await expect(syncAll()).rejects.toThrow(UnreachableError);
    expect(await store.rows(ME, table)).toMatchObject([ONE[table]]);
    expect(await store.waiting(ME)).toHaveLength(1);
    far.state.down = false;
    await syncAll();
    expect(await store.waiting(ME)).toEqual([]);
    expect(far.rows(table)).toMatchObject([{ ...ONE[table], user_id: ME }]);
    if (table !== "supplement_paper_days") {
      await put({ ...ONE[table], note: "changed" }, store, table);
      await syncAll();
      expect(far.rows(table)).toMatchObject([{ ...ONE[table], note: "changed" }]);
    }
    await store.save(ME, [{ table, remove: ONE[table] }]);
    await syncAll();
    expect(far.rows(table)).toEqual([]);
    expect(await store.rows(ME, table)).toEqual([]);
  });
});

it("doesn't send a record that was taken away while the ones before it were on their way", async () => {
  await put(stool({ id: "s1" }));
  await put(stool({ id: "s2" }));
  far.state.meanwhile = () => drop({ id: "s2" });
  await syncAll();
  expect(far.rows("stool_logs")).toMatchObject([{ id: "s1" }]);
  expect(await store.rows(ME, "stool_logs")).toHaveLength(1);
});

describe("one record that can't get through", () => {
  /** The server fails on this one, every time. */
  const failOn = (id: string) => {
    const { insert } = far.server;
    far.server.insert = async (table, row) => {
      if (row.id === id) throw new StuckError("Internal error");
      return insert(table, row);
    };
  };

  it("doesn't hold up the others, or loading", async () => {
    failOn("s1");
    far.put("checkins", { ...ONE.checkins, user_id: ME });
    await put(stool());
    await put(stool({ id: "s2" }));
    await expect(syncAll()).rejects.toThrow(StuckError);
    expect(far.rows("stool_logs")).toMatchObject([{ id: "s2" }]);
    expect(await store.rows(ME, "checkins")).toHaveLength(1);
    const waiting = await store.waiting(ME);
    expect(waiting).toMatchObject([{ row: { id: "s1" } }]);
    expect(waiting[0].problem).toBeUndefined();
  });

  it("keeps what depends on it waiting, without a question", async () => {
    failOn("i");
    far.put("categories", { ...ONE.categories, user_id: ME });
    await put(ONE.workout_items, store, "workout_items");
    await put(ONE.workout_logs, store, "workout_logs");
    await put(stool());
    await expect(syncAll()).rejects.toThrow(StuckError);
    expect(far.rows("stool_logs")).toHaveLength(1);
    expect((await store.waiting(ME)).map((entry) => [entry.table, entry.problem])).toEqual([["workout_items", undefined], ["workout_logs", undefined]]);
  });
});

describe("loading", () => {
  it("asks only for the tables given, and knows which have been here", async () => {
    const asked: string[] = [];
    const { all } = far.server;
    far.server.all = (owner, table) => (asked.push(table), all(owner, table));
    expect(await store.arrived(ME, ["stool_logs"])).toBe(false);
    await sync(store, far.server, ME, ["stool_logs", "categories"]);
    expect(asked).toEqual(["stool_logs", "categories"]);
    expect(await store.arrived(ME, ["stool_logs", "categories"])).toBe(true);
    expect(await store.arrived(ME, ["stool_logs", "checkins"])).toBe(false);
    expect(await store.arrived("someone else", ["stool_logs"])).toBe(false);
  });

  it("takes in nothing when one list is refused", async () => {
    far.put("stool_logs", { ...stool(), user_id: ME });
    const { all } = far.server;
    far.server.all = async (owner, table) => {
      if (table === "categories") throw new RefusedError("42501", "permission denied");
      return all(owner, table);
    };
    await expect(syncAll()).rejects.toThrow(UnreachableError);
    expect(await store.arrived(ME, ["stool_logs"])).toBe(false);
    expect(await store.rows(ME, "stool_logs")).toEqual([]);
  });
});

describe("storing", () => {
  it("opens the storage again when the phone has cut the connection", async () => {
    await put(stool());
    const real = IDBDatabase.prototype.transaction;
    vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementationOnce(function (this: IDBDatabase, ...args) {
      this.close();
      return real.apply(this, args);
    });
    await put(stool({ id: "s2" }));
    expect(await store.rows(ME, "stool_logs")).toHaveLength(2);
    await put(stool({ id: "s3" }));
    expect(await store.waiting(ME)).toHaveLength(3);
  });

  it("keeps all of a save or none of it, wherever the storage fails", async () => {
    await put(stool({ id: "before" }));
    for (let failing = 1; ; failing++) {
      let writes = 0;
      const real = IDBObjectStore.prototype.put;
      vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, ...args) {
        if (++writes === failing) throw new DOMException("Full", "QuotaExceededError");
        return real.apply(this, args);
      });
      const saved = await store.save(ME, [{ table: "stool_logs", row: stool() }, { table: "checkins", row: { date: "2026-12-24", mood: 2 } }]).then(() => true, (error) => (expect(error).toBeInstanceOf(NotSavedError), false));
      vi.restoreAllMocks();
      if (saved) break;
      expect(await store.waiting(ME)).toHaveLength(1);
      expect(await store.rows(ME, "checkins")).toEqual([]);
    }
    expect(await store.waiting(ME)).toHaveLength(3);
  });

  it("refuses to save for nobody", async () => {
    await expect(store.save("", [{ table: "stool_logs", row: stool() }])).rejects.toThrow("Not saved");
  });

  it("changes only the given values", async () => {
    await put(stool({ note: "first" }));
    await put({ id: "s1", bristol_scores: [3] });
    expect(await store.rows(ME, "stool_logs")).toMatchObject([{ note: "first", bristol_scores: [3], date: "2026-12-24" }]);
  });

  it("keeps two people on one phone apart", async () => {
    await put(stool());
    await store.save("you", [{ table: "stool_logs", row: stool({ note: "yours" }) }]);
    await syncAll();
    expect(await notes(store)).toEqual([null]);
    expect(await store.rows("you", "stool_logs")).toMatchObject([{ note: "yours" }]);
    expect(await store.waiting("you")).toHaveLength(1);
  });

  it("leaves the phone when one signs out, but never with something unsent, and never the other's", async () => {
    await store.save("you", [{ table: "stool_logs", row: stool() }]);
    await put(stool());
    expect(await store.forget(ME)).toBe(false);
    expect(await store.rows(ME, "stool_logs")).toHaveLength(1);
    await syncAll();
    expect(await store.forget(ME)).toBe(true);
    expect(await store.rows(ME, "stool_logs")).toEqual([]);
    expect(await store.arrived(ME, ["stool_logs"])).toBe(false);
    expect(await store.rows("you", "stool_logs")).toHaveLength(1);
    await syncAll();
    expect(await store.rows(ME, "stool_logs")).toHaveLength(1);
  });

  it("sends nothing for a record added and deleted before it left", async () => {
    await put(stool());
    await drop(stool());
    await syncAll();
    expect(far.calls).toEqual([]);
  });
});

describe("a lost connection", () => {
  it.each(["before", "after"] as const)("%s the server saved it leaves one record", async (when) => {
    for (const act of [() => put(stool()), () => put(stool({ note: "two" })), () => drop(stool())]) {
      await act();
      far.state.lose = { when, times: 1 };
      await expect(syncAll()).rejects.toThrow(UnreachableError);
      expect(await store.waiting(ME)).toHaveLength(1);
      await syncAll();
      expect(await store.waiting(ME)).toEqual([]);
      expect(far.rows("stool_logs")).toHaveLength((await store.rows(ME, "stool_logs")).length);
    }
    expect(far.rows("stool_logs")).toEqual([]);
  });

  it("doesn't ask about its own earlier change when it was edited or deleted since", async () => {
    await put(stool({ note: "one" }));
    far.state.lose = { when: "after", times: 1 };
    await expect(syncAll()).rejects.toThrow();
    await put(stool({ note: "two" }));
    await syncAll();
    expect(far.rows("stool_logs")).toMatchObject([{ note: "two" }]);
    await put(stool({ note: "three" }));
    far.state.lose = { when: "after", times: 1 };
    await expect(syncAll()).rejects.toThrow();
    await drop(stool());
    await syncAll();
    expect(far.rows("stool_logs")).toEqual([]);
    expect(await store.waiting(ME)).toEqual([]);
  });

  it("deletes a record whose arrival was never confirmed", async () => {
    await put(stool());
    far.state.lose = { when: "after", times: 1 };
    await expect(syncAll()).rejects.toThrow();
    await drop(stool());
    await syncAll();
    expect(far.rows("stool_logs")).toEqual([]);
  });

  it("keeps an edit made while the previous one is on its way", async () => {
    await put(stool({ note: "one" }));
    far.state.meanwhile = () => put(stool({ note: "two" }));
    await syncAll();
    expect(await notes(store)).toEqual(["two"]);
    await syncAll();
    expect(far.rows("stool_logs")).toMatchObject([{ note: "two" }]);
    far.state.meanwhile = () => drop(stool());
    await put(stool({ note: "three" }));
    await syncAll();
    expect(await notes(store)).toEqual([]);
    await syncAll();
    expect(far.rows("stool_logs")).toEqual([]);
  });

  it("keeps a record that was never sent when everything is loaded again", async () => {
    await put(stool());
    far.state.lose = { when: "before", times: 9 };
    await expect(syncAll()).rejects.toThrow();
    await store.takeOver(ME, new Map(TABLE_NAMES.map((name) => [name, []])));
    expect(await store.rows(ME, "stool_logs")).toHaveLength(1);
  });
});

describe("two devices", () => {
  beforeEach(async () => {
    await put(stool({ note: "start" }));
    await syncAll();
    await syncAll(other);
  });

  it("shows on one what the other did", async () => {
    await put(stool({ note: "new" }), other);
    await syncAll(other);
    await syncAll();
    expect(await notes(store)).toEqual(["new"]);
    await drop(stool(), other);
    await syncAll(other);
    await syncAll();
    expect(await notes(store)).toEqual([]);
  });

  const mine = { edits: () => put(stool({ note: "mine" })), deletes: () => drop(stool()) };
  const theirs = { edits: () => put(stool({ note: "theirs" }), other), deletes: () => drop(stool(), other) };
  it.each([
    ["edits", "edits"],
    ["edits", "deletes"],
    ["deletes", "edits"],
  ] as const)("asks when this one %s and the other %s, and overwrites nothing until then", async (here, there) => {
    for (const answer of ["keep mine", "take theirs"] as const) {
      await mine[here]();
      await theirs[there]();
      await syncAll(other);
      const before = JSON.stringify(far.rows("stool_logs"));
      await syncAll();
      await syncAll();
      expect(JSON.stringify(far.rows("stool_logs"))).toBe(before);
      const [clash] = await store.waiting(ME);
      expect(clash.problem?.kind).toBe("clash");
      await settle(store, clash, answer);
      await syncAll();
      const wanted = answer === "keep mine" ? (here === "deletes" ? [] : ["mine"]) : there === "deletes" ? [] : ["theirs"];
      expect(far.rows("stool_logs").map((row) => row.note)).toEqual(wanted);
      expect(await notes(store)).toEqual(wanted);
      expect(await store.waiting(ME)).toEqual([]);
      // Back to the same start for the other answer.
      await put(stool({ note: "start" }));
      await syncAll();
      await syncAll(other);
    }
  });

  it("doesn't ask when both did the same", async () => {
    for (const act of [(on: Store) => put(stool({ note: "same" }), on), (on: Store) => drop(stool(), on)]) {
      await act(store);
      await act(other);
      await syncAll(other);
      await syncAll();
      expect(await store.waiting(ME)).toEqual([]);
    }
  });

  it("asks when both filled in the same day", async () => {
    await put({ date: "2026-12-24", mood: 2 }, store, "checkins");
    await put({ date: "2026-12-24", mood: 5 }, other, "checkins");
    await syncAll(other);
    await syncAll();
    expect((await store.waiting(ME))[0].problem).toMatchObject({ kind: "clash", theirs: { mood: 5 } });
    expect(far.rows("checkins")).toMatchObject([{ mood: 5 }]);
  });

  it("keeps what two phones added to one workout, and asks only about the same value", async () => {
    far.put("categories", { ...ONE.categories, user_id: ME });
    far.put("workout_items", { ...ONE.workout_items, user_id: ME });
    await put({ ...ONE.workout_logs, extras: {} }, store, "workout_logs");
    await syncAll();
    await syncAll(other);
    const change = (on: Store, columns: Row) => on.save(ME, [{ table: "workout_logs", edit: { id: "l", ...columns } }]);
    await change(store, { extras: { minutes: 25 } });
    await change(other, { weight_kg: 65, extras: { kcal: 210 } });
    await syncAll(other);
    await syncAll();
    expect(far.rows("workout_logs")).toMatchObject([{ weight_kg: 65, extras: { minutes: 25, kcal: 210 } }]);
    await change(other, { extras: { minutes: 30, kcal: 210 } });
    await syncAll(other);
    expect((await other.waiting(ME))[0].problem).toMatchObject({ kind: "clash", theirs: { extras: { minutes: 25 } } });
  });

  it("ignores an answer to a clash that was edited since", async () => {
    await mine.edits();
    await theirs.edits();
    await syncAll(other);
    await syncAll();
    const [shown] = await store.waiting(ME);
    await put(stool({ note: "mine again" }));
    await settle(store, shown, "take theirs");
    expect(await notes(store)).toEqual(["mine again"]);
    expect((await store.waiting(ME))[0].problem?.kind).toBe("clash");
  });
});

describe("the same exercise added on two phones", () => {
  const add = (on: Store, id: string, more: Row = {}) =>
    on.save(ME, [
      { table: "categories", row: { id: `c-${id}`, item_type: "workout", name: "Strength Training" } },
      { table: "workout_items", row: { id, category_id: `c-${id}`, name: "Squat", unit: "kg", is_archived: false, ...more } },
      { table: "workout_logs", row: { id: `l-${id}`, item_id: id, date: "2026-12-24", weight_kg: 40 } },
    ]);

  it("becomes one, with the weights of both", async () => {
    await add(other, "theirs", { is_archived: true });
    await syncAll(other);
    await add(store, "mine", { name: " SQUAT " });
    await syncAll();
    expect(await store.waiting(ME)).toEqual([]);
    for (const table of ["categories", "workout_items"] as const) expect(await store.rows(ME, table)).toHaveLength(1);
    // Adding an archived one brings it back, as it does on one phone.
    expect(far.rows("workout_items")).toMatchObject([{ id: "theirs", name: "Squat", is_archived: false }]);
    expect(far.rows("workout_logs").map((row) => [row.id, row.item_id])).toEqual([["l-theirs", "theirs"], ["l-mine", "theirs"]]);
    // From a sheet that was still open on the one that is gone.
    await put({ id: "late", item_id: "mine", date: "2026-12-24", weight_kg: 45 }, store, "workout_logs");
    await syncAll();
    expect(far.rows("workout_logs")).toContainEqual(expect.objectContaining({ id: "late", item_id: "theirs" }));
  });

  it("stays a question when they count in different units", async () => {
    await add(other, "theirs", { unit: "minutes" });
    await syncAll(other);
    await add(store, "mine");
    await syncAll();
    expect((await store.waiting(ME)).map((entry) => [entry.key, entry.problem?.kind])).toEqual([['["mine"]', "refused"], ['["l-mine"]', "refused"]]);
    // Nothing recorded with it is lost, and all of it goes once the name is another.
    await put({ id: "mine", name: "Squat, heavy" }, store, "workout_items");
    await settle(store, (await store.waiting(ME))[1], "try again");
    await syncAll();
    expect(far.rows("workout_logs")).toHaveLength(2);
  });
});

it("makes one of an ingredient or a symptom added on two phones, with the days of both, and asks when the groups of a symptom differ", async () => {
  const add = (on: Store, id: string) =>
    on.save(ME, [
      { table: "categories", row: { id: `f-${id}`, item_type: "food", name: id === "mine" ? "Nuts" : "Seeds" } },
      { table: "food_items", row: { id: `food-${id}`, category_id: `f-${id}`, name: id === "mine" ? "tahini " : "Tahini", is_archived: false } },
      { table: "food_logs", row: { id: `eaten-${id}`, item_id: `food-${id}`, date: id === "mine" ? "2026-12-25" : "2026-12-24", meal_tag: "Lunch" } },
      { table: "categories", row: { id: `s-${id}`, item_type: "symptom", name: "Digestion" } },
      { table: "symptom_items", row: { id: `bloating-${id}`, category_id: `s-${id}`, name: "Bloating", is_archived: false } },
      { table: "symptom_logs", row: { id: `felt-${id}`, item_id: `bloating-${id}`, date: "2026-12-24", value: null } },
      { table: "categories", row: { id: `o-${id}`, item_type: "symptom", name: id === "mine" ? "Head" : "Sliders" } },
      { table: "symptom_items", row: { id: `tired-${id}`, category_id: `o-${id}`, name: "Tired", is_archived: false } },
    ]);
  await add(other, "theirs");
  await syncAll(other);
  await add(store, "mine");
  await syncAll();
  // A tap and a slider with one name aren't the same thing.
  expect((await store.waiting(ME)).map((entry) => [entry.key, entry.problem?.kind])).toEqual([['["tired-mine"]', "refused"]]);
  // The one that was there first keeps its name and its group.
  expect(far.rows("food_items")).toMatchObject([{ id: "food-theirs", name: "Tahini", category_id: "f-theirs" }]);
  expect(far.rows("food_logs").map((row) => [row.id, row.item_id, row.date])).toEqual([["eaten-theirs", "food-theirs", "2026-12-24"], ["eaten-mine", "food-theirs", "2026-12-25"]]);
  expect(far.rows("symptom_logs").map((row) => [row.id, row.item_id])).toEqual([["felt-theirs", "bloating-theirs"], ["felt-mine", "bloating-theirs"]]);
});

it("joins a word added to a stool list on two phones, and the order that names it", async () => {
  const add = (on: Store, id: string, is_archived = false) =>
    on.save(ME, [
      { table: "user_preferences", row: { prefs: { orders: { "stool:how": [id] } } } },
      { table: "stool_options", row: { id, kind: "characteristic", label: "Greasy", is_archived } },
    ]);
  await add(other, "theirs", true);
  await syncAll(other);
  await add(store, "mine");
  await syncAll();
  expect(await store.waiting(ME)).toEqual([]);
  expect(far.rows("stool_options")).toMatchObject([{ id: "theirs", is_archived: false }]);
  expect(far.rows("user_preferences")).toMatchObject([{ prefs: { orders: { "stool:how": ["theirs"] } } }]);
});

describe("a refused change", () => {
  const reading = { id: "b", systolic: 900, diastolic: 80 };

  it("stays with its content until it is corrected or discarded", async () => {
    await put(reading, store, "blood_pressure");
    await put(stool());
    await syncAll();
    await syncAll();
    expect(far.rows("stool_logs")).toHaveLength(1);
    const [refused] = await store.waiting(ME);
    expect(refused).toMatchObject({ row: reading, problem: { kind: "refused", code: "23514" } });
    await put({ id: "b", systolic: 90 }, store, "blood_pressure");
    await syncAll();
    expect(far.rows("blood_pressure")).toMatchObject([{ systolic: 90 }]);
    await put({ ...reading, id: "b2" }, store, "blood_pressure");
    await syncAll();
    await settle(store, (await store.waiting(ME))[0], "discard");
    expect(await store.rows(ME, "blood_pressure")).toHaveLength(1);
  });

  it("keeps what depends on it, and sends both once a taken name is changed", async () => {
    far.put("categories", { ...ONE.categories, user_id: ME });
    // In another group, or the two would become one.
    far.put("categories", { ...ONE.categories, id: "other", name: "Energy", user_id: ME });
    far.put("symptom_items", { ...ONE.symptom_items, id: "theirs", category_id: "other", user_id: ME });
    await store.save(ME, [{ table: "symptom_items", row: ONE.symptom_items }, { table: "symptom_logs", row: ONE.symptom_logs }]);
    await syncAll();
    expect((await store.waiting(ME)).map((entry) => entry.problem?.kind)).toEqual(["refused", "refused"]);
    await put({ id: "i", name: "Migraine" }, store, "symptom_items");
    await settle(store, (await store.waiting(ME))[1], "try again");
    await syncAll();
    expect(await store.waiting(ME)).toEqual([]);
    expect(far.rows("symptom_logs")).toHaveLength(1);
  });

  it("sends a record after the one it needs, in whatever order they were made", async () => {
    far.put("categories", { ...ONE.categories, user_id: ME });
    await put(ONE.symptom_logs, store, "symptom_logs");
    await put(ONE.symptom_items, store, "symptom_items");
    await send(store, far.server, ME);
    expect(await store.waiting(ME)).toEqual([]);
  });
});

describe("a home task marked and taken back at once", () => {
  const entry: Row = { id: "e", task_id: "h", date: "2026-12-24", covers: "day", amount: 1 };
  const unmark = () => store.save(ME, [{ table: "home_task_entries", remove: { id: "e" } }]);
  beforeEach(async () => {
    await put(ONE.home_tasks, store, "home_tasks");
    await syncAll();
    await put(entry, store, "home_task_entries");
  });

  it("is gone when it was taken back while it was on its way", async () => {
    far.state.meanwhile = unmark;
    await syncAll();
    await syncAll();
    expect([far.rows("home_task_entries"), await store.rows(ME, "home_task_entries"), await store.waiting(ME)]).toEqual([[], [], []]);
  });

  it("is gone when nobody heard that it had arrived", async () => {
    far.state.lose = { when: "after", times: 1 };
    await syncAll().catch(() => undefined);
    await unmark();
    await syncAll();
    expect([far.rows("home_task_entries"), await store.rows(ME, "home_task_entries"), await store.waiting(ME)]).toEqual([[], [], []]);
  });
});

describe("settings, which are one record", () => {
  const set = (prefs: Row, on = store) => on.save(ME, [{ table: "user_preferences", row: { prefs } }]);
  const prefs = () => far.rows("user_preferences")[0]?.prefs;
  const START = { theme: "light", orders: { a: [1, 2], b: [3] } };
  beforeEach(async () => {
    await set(START);
    await syncAll();
    await syncAll(other);
  });

  it("take in different changes from two phones without asking", async () => {
    await set({ theme: "dark", orders: { a: [1, 2], b: [3], c: [4] } }, other);
    await set({ theme: "light", orders: { a: [2, 1], b: [3] }, own: true });
    await syncAll(other);
    await syncAll();
    await syncAll(other);
    const both = { theme: "dark", orders: { a: [2, 1], b: [3], c: [4] }, own: true };
    expect(prefs()).toEqual(both);
    for (const on of [store, other]) {
      expect(await on.waiting(ME)).toEqual([]);
      expect(await on.rows(ME, "user_preferences")).toMatchObject([{ prefs: both }]);
    }
  });

  it("ask when both changed the same one", async () => {
    await set({ ...START, theme: "dark" }, other);
    await set({ ...START, theme: "blue" });
    await syncAll(other);
    await syncAll();
    expect((await store.waiting(ME))[0].problem?.kind).toBe("clash");
    expect(prefs()).toEqual({ ...START, theme: "dark" });
  });

  it("keep one taken away, and one changed while the last was on its way", async () => {
    await set({ orders: START.orders }, other);
    await syncAll(other);
    await set({ ...START, own: 1 });
    far.state.meanwhile = () => set({ ...START, own: 2 });
    await syncAll();
    await syncAll();
    expect(prefs()).toEqual({ orders: START.orders, own: 2 });
    expect(await store.waiting(ME)).toEqual([]);
  });

  it("aren't a change when the database puts them in another order", async () => {
    await set({ x: 1, y: 2, ...START });
    far.state.lose = { when: "after", times: 1 };
    await syncAll().catch(() => undefined);
    const [row] = far.rows("user_preferences");
    far.put("user_preferences", { ...row, updated_at: "2026-12-24T09:00:00.000001+00:00", prefs: { ...START, y: 2, x: 1 } });
    await syncAll();
    expect(await store.waiting(ME)).toEqual([]);
  });
});

describe("what two people share", () => {
  const task = (more: Row = {}): Row => ({ id: "h", name: "Vacuum", repeat: "weekly", note: "", sort_order: 0, ...more });
  const both = async () => {
    await sync(store, far.server, ME, TABLE_NAMES);
    await sync(other, far.server, "partner", TABLE_NAMES);
  };
  const hers = async () => (await store.rows(ME, "home_tasks"))[0];
  const his = async () => (await other.rows("partner", "home_tasks"))[0];

  it("is seen, changed and deleted by both, and nothing else is", async () => {
    await store.save(ME, [{ table: "home_tasks", row: task() }, { table: "stool_logs", row: stool() }]);
    await both();
    expect(await his()).toMatchObject({ name: "Vacuum" });
    expect(await other.rows("partner", "stool_logs")).toEqual([]);
    await other.save("partner", [{ table: "home_tasks", edit: { id: "h", name: "Hoover" } }, { table: "home_task_entries", row: { id: "e", task_id: "h", date: "2026-12-24", covers: "day", amount: 1 } }]);
    await both();
    await both();
    expect(await hers()).toMatchObject({ name: "Hoover" });
    await store.save(ME, [{ table: "home_task_entries", remove: { id: "e" } }]);
    await both();
    expect(await other.rows("partner", "home_task_entries")).toEqual([]);
  });

  it("takes different changes of both together, and asks only about the same one", async () => {
    await store.save(ME, [{ table: "home_tasks", row: task() }]);
    await both();
    await store.save(ME, [{ table: "home_tasks", edit: { id: "h", note: "under the bed", sort_order: 2 } }]);
    await other.save("partner", [{ table: "home_tasks", edit: { id: "h", name: "Hoover", sort_order: 1 } }]);
    await both();
    await both();
    for (const seen of [await hers(), await his()]) expect(seen).toMatchObject({ name: "Hoover", note: "under the bed" });
    expect([...(await store.waiting(ME)), ...(await other.waiting("partner"))]).toEqual([]);
    await store.save(ME, [{ table: "home_tasks", edit: { id: "h", name: "Dust" } }]);
    await other.save("partner", [{ table: "home_tasks", edit: { id: "h", name: "Mop" } }]);
    await both();
    expect((await other.waiting("partner"))[0].problem).toMatchObject({ kind: "clash", theirs: { name: "Dust" } });
  });

  it("keeps the other's change when edited again while the first is on its way", async () => {
    await store.save(ME, [{ table: "home_tasks", row: task() }]);
    await both();
    await other.save("partner", [{ table: "home_tasks", edit: { id: "h", name: "Hoover" } }]);
    await sync(other, far.server, "partner", TABLE_NAMES);
    await store.save(ME, [{ table: "home_tasks", edit: { id: "h", note: "a" } }]);
    const { update } = far.server;
    let times = 0;
    far.server.update = async (...given) => {
      if (++times === 2) await store.save(ME, [{ table: "home_tasks", edit: { id: "h", note: "b" } }]);
      return update(...given);
    };
    await both();
    await both();
    expect(far.rows("home_tasks")).toMatchObject([{ name: "Hoover", note: "b" }]);
  });

  it("shows a record that was refused because the other deleted its task", async () => {
    const { insert } = far.server;
    far.server.insert = async (table, row) => {
      if (table === "home_task_entries") throw new RefusedError("42501", "not allowed");
      return insert(table, row);
    };
    await store.save(ME, [{ table: "home_task_entries", row: { id: "e", task_id: "gone", date: "2026-12-24", covers: "day", amount: 1 } }]);
    await syncAll();
    expect((await store.waiting(ME))[0]).toMatchObject({ row: { task_id: "gone" }, problem: { kind: "refused", code: "42501" } });
  });
});

describe("a message", () => {
  const PARTNER = "partner";
  const sent: Row = { id: "n1", sender_id: PARTNER, recipient_id: ME, thread_root_id: null, category: "note", body: "Hi" };
  const change = (row: Row, owner = ME, on = store) => on.save(owner, [{ table: "notes", edit: { id: "n1", ...row } }]);
  const held = () => far.rows("notes").map(({ id, recipient_read_at, sender_tapback, recipient_tapback }) => ({ id, recipient_read_at, sender_tapback, recipient_tapback }));
  beforeEach(async () => {
    far.put("notes", { ...sent, recipient_read_at: null, sender_tapback: null, recipient_tapback: null });
    await syncAll();
    await sync(other, far.server, PARTNER, TABLE_NAMES);
  });

  it("takes in what both did at the same time, and never asks", async () => {
    await change({ recipient_read_at: "2026-12-24T08:00:00Z", recipient_tapback: "heart" });
    await change({ sender_tapback: "like" }, PARTNER, other);
    await syncAll();
    await sync(other, far.server, PARTNER, TABLE_NAMES);
    expect(held()).toEqual([{ id: "n1", recipient_read_at: "2026-12-24T08:00:00Z", sender_tapback: "like", recipient_tapback: "heart" }]);
    expect([await store.waiting(ME), await other.waiting(PARTNER)]).toEqual([[], []]);
  });

  it("stays deleted when the other person changes it, whoever comes first", async () => {
    await other.save(PARTNER, [{ table: "notes", remove: { id: "n1" } }]);
    await change({ recipient_read_at: "2026-12-24T08:00:00Z" });
    await syncAll();
    await sync(other, far.server, PARTNER, TABLE_NAMES);
    await syncAll();
    expect([held(), await store.rows(ME, "notes"), await store.waiting(ME), await other.waiting(PARTNER)]).toEqual([[], [], [], []]);
  });

  it("keeps a reply to a conversation that is gone, and says so", async () => {
    await store.save(ME, [{ table: "notes", row: { id: "n2", sender_id: ME, recipient_id: PARTNER, thread_root_id: "n1", category: "note", body: "Yes" } }]);
    far.drop("notes", { id: "n1" });
    await syncAll();
    expect((await store.waiting(ME)).map(({ row, problem }) => [row?.body, problem?.kind])).toEqual([["Yes", "refused"]]);
  });
});
