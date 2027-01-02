"use client";

import { useEffect, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Entry } from "@/data/store";
import { MISSING_LINK } from "@/data/sync";
import type { Row, TableName } from "@/data/tables";
import { amountIn } from "../../supabase/functions/_shared/records";
import { AREA_NAMES, AREAS, isShown } from "./areas";
import { daysShown } from "./daysShown";
import { doneFrom, homeSettings, inGroups, isDated, LIST_NAMES, listOf, ownPageFacts, ownSettings, pageFacts, settingsFacts, taskFacts, tasksFrom, writeDone, type ListName } from "./home/home";
import { LISTS, useHome } from "./home/useHome";
import { layoutFacts, layoutOf } from "./parts/layout";
import { choicesOf, OWN, sectionOf, SECTIONS, STOOL_SHEET, type OwnSection } from "./stool/arrange";
import { useMeals } from "./meals/useMeals";
import { foodGroupsFrom } from "./meals/meals";
import { Press } from "./parts/Button";
import { Compared, differing } from "./parts/Compared";
import { Facts, type Fact } from "./parts/Facts";
import { Icon } from "./parts/icons";
import { NotSaved } from "./parts/NotSaved";
import { Section } from "./parts/Section";
import { Confirm, Sheet } from "./parts/Sheet";
import { readingFacts, type Reading } from "./pressure/pressure";
import { entryFacts, type Entry as Written } from "./journal/journal";
import { clockIn, namesFrom, typesOf, type Stool } from "./stool/stool";
import { useStoolFacts } from "./stool/StoolRead";
import { FEELINGS } from "./symptoms/feelings";
import { ONCE, groupsFrom, symptomsFrom } from "./symptoms/symptoms";
import { useSymptoms } from "./symptoms/useSymptoms";
import { dayOf, savedAt, wholeDay } from "./time";
import { weeklyText } from "./WeeklyEmail";
import { useWorkout } from "./workout/useWorkout";
import { amount, exercisesFrom, extrasOf, unitTitle, type Lift } from "./workout/workout";

type Data = ReturnType<typeof useData>;

/** Changes that couldn't be sent by themselves. Both versions are shown, and
 * neither replaces the other before the person has chosen. */
export function Problems({ problems, onClose }: { problems: Entry[]; onClose: () => void }) {
  const { answer } = useData();
  const [discarding, setDiscarding] = useState<Entry | null>(null);
  const [failed, setFailed] = useState(false);
  const none = problems.length === 0;
  useEffect(() => {
    if (none) onClose();
  }, [none, onClose]);
  const give = async (entry: Entry, reply: Parameters<typeof answer>[1]) => {
    setDiscarding(null);
    try {
      await answer(entry, reply);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      <Sheet title="Needs your answer" icon={<Icon name="attention" />} tone="app" onClose={onClose}>
        {failed && <NotSaved />}
        {problems.map((entry) => {
          const problem = entry.problem!;
          const theirs = problem.kind === "clash" ? problem.theirs : entry.base;
          const row = entry.row ?? theirs;
          const sides = sidesOf(entry, theirs);
          return (
            <Section key={`${entry.table}${entry.key}`} keep={null} className={`problem c-${toneOf(entry)}`} heading={titleOf(entry, row)}>
              {!(problem.kind === "clash" && entry.row && theirs) && <p>{whatHappened(entry)}</p>}
              <Versions entry={entry} sides={sides} />
              {problem.kind === "clash" ? (
                <div className="choose">
                  {sides.map((side) => (
                    <Press key={side.name} bad={!side.row} onClick={() => void give(entry, side.reply)}>{side.keep}</Press>
                  ))}
                </div>
              ) : (
                <div className="choose">
                  <Press main onClick={() => void give(entry, "try again")}>Try again</Press>
                  <Press bad onClick={() => setDiscarding(entry)}>Discard</Press>
                </div>
              )}
            </Section>
          );
        })}
      </Sheet>
      {discarding && <Confirm question="Discard this change?" action="Discard" onYes={() => void give(discarding, "discard")} onNo={() => setDiscarding(null)} />}
    </>
  );
}

const isSymptom = ({ table, row, base }: Entry) => table.startsWith("symptom_") || (table === "categories" && (row ?? base)?.item_type === "symptom");
const isWorkout = ({ table }: Entry) => table === "workout_logs" || table === "workout_items" || table === "categories";

const FOOD_TABLES: TableName[] = ["food_items", "food_logs", "meals"];
const isMeal = ({ table, row, base }: Entry) => FOOD_TABLES.includes(table) || (table === "categories" && (row ?? base)?.item_type === "food");

const isHome = ({ table }: Entry) => table.startsWith("home_");
/** The list a task is in, and for anything else of these tables the home. */
const listIn = ({ table, row, base }: Entry): ListName => (table === "home_tasks" ? listOf(row ?? base ?? {}) : "home");
const isMessage = ({ table }: Entry) => table === "notes";
const toneOf = (entry: Entry) => (isMessage(entry) ? "messages" : entry.table === "user_preferences" || entry.table === "period_logs" ? "app" : isHome(entry) ? listIn(entry) : isSymptom(entry) ? "symptoms" : entry.table === "checkins" ? "feelings" : entry.table === "journal_entries" ? "journal" : entry.table === "blood_pressure" ? "pressure" : isMeal(entry) ? "meals" : isWorkout(entry) ? "workout" : "stool");

/** The day of a reading, which has only its moment. */
const dayIn = (row: Row) => wholeDay(dayOf(new Date(String(row.measured_at))));

function titleOf(entry: Entry, row: Row | null): string {
  if (entry.table === "user_preferences") return "Your arrangement";
  if (entry.table === "period_logs") return row ? `Period, ${wholeDay(String(row.date))}` : "Period";
  if (entry.table === "blood_pressure") return row ? `${AREAS.pressure.name}, ${dayIn(row)}` : AREAS.pressure.name;
  if (entry.table === "journal_entries") return row ? `${AREAS.journal.name}, ${wholeDay(String(row.date))}` : AREAS.journal.name;
  if (entry.table === "home_tasks") return `${LISTS[listIn(entry)].title}, ${String(row?.name ?? "a task")}`;
  if (isHome(entry)) return LISTS.home.title;
  if (isMessage(entry)) return "Messages";
  const kind = isSymptom(entry) ? AREAS.symptoms.name : entry.table === "checkins" ? AREAS.feelings.name : isMeal(entry) ? AREAS.meals.name : isWorkout(entry) ? "Workout" : "Stool";
  if (!["stool_logs", "workout_logs", "symptom_logs", "symptom_diary", "checkins", "food_logs", "meals"].includes(entry.table)) return `Edit ${kind.toLowerCase()}`;
  return row ? `${kind}, ${wholeDay(String(row.date))}` : kind;
}

/** Why it is asked, where two versions beside each other don’t show it. */
function whatHappened({ table, row, problem }: Entry): string {
  if (problem!.kind === "clash") return row ? "Changed here, but deleted on another device." : "Deleted here, but changed on another device.";
  if (!row) return problem!.code === MISSING_LINK ? "It has records from another phone by now, so it can’t be deleted." : `Deleted here, but the database didn’t accept it (${problem!.code}).`;
  if (table === "notes") return "It couldn’t be sent: its conversation was deleted, or you aren’t linked to this person any more.";
  return `It is still on this phone, but the database didn’t accept it (${problem!.code}).`;
}

/** Everything a person can arrange. */
function arranged(preferences: Row, rows: Data["rows"]): Fact[] {
  const named = (area: string, facts: Fact[]) => facts.map(({ name, value }) => ({ name: `${area}, ${name.toLowerCase()}`, value }));
  return [
    ...named(AREAS.stool.name, layoutFacts(STOOL_SHEET, layoutOf(STOOL_SHEET, preferences))),
    ...(Object.keys(OWN) as OwnSection[]).map((section) => ({ name: SECTIONS[section], value: choicesOf(section, rows("stool_options"), preferences).map((choice) => choice.name).join(", ") })),
    { name: "Exercises", value: exercisesFrom(rows("workout_items"), preferences).map((exercise) => exercise.name).join(", ") },
    { name: "Order of symptoms", value: symptomsFrom(rows("symptom_items"), preferences).map((symptom) => symptom.name).join(", ") },
    ...(["symptoms", "feelings"] as const).map((card) => ({ name: `${AREAS[card].name}, order of groups`, value: groupsFrom(rows("categories"), preferences, card).map((group) => group.name).join(", ") })),
    { name: `${AREAS.meals.name}, order of groups`, value: foodGroupsFrom(rows("categories"), preferences).map((group) => group.name).join(", ") },
    ...LIST_NAMES.map((list) => ({ name: `${LISTS[list].title}, order of groups`, value: inGroups(tasksFrom(rows("home_tasks"), list), list, preferences).map((group) => group.name).join(", ") })),
    ...AREA_NAMES.map((area) => ({ name: AREAS[area].name, value: isShown(preferences, area) ? "Shown" : "Hidden" })),
    { name: "Days shown", value: String(daysShown(preferences)) },
    ...LIST_NAMES.map((list) => ({ name: `${LISTS[list].title}, last done`, value: isDated(preferences, list) ? "Shown" : "Hidden" })),
    { name: "Weekly email", value: weeklyText(preferences) },
    ...(["supplements", "routines"] as const).flatMap((list) => named(AREAS[list].name, settingsFacts(ownSettings(preferences, list, [])))),
    { name: "Supplements only in the app", value: tasksFrom(rows("home_tasks"), "supplements").filter(({ id }) => ownSettings(preferences, "supplements", []).appOnly?.[id]).map(({ name }) => name).join(", ") || "None" },
    ...ownPageFacts(preferences),
  ];
}

/** What a record of any table holds, in words. */
function useFactsOf(): (entry: Entry, row: Row) => Fact[] {
  const { rows } = useData();
  const { exercises } = useWorkout();
  const { symptoms, groups } = useSymptoms().all;
  const { foods, groups: kinds } = useMeals();
  const { us, tasks, names } = useHome("home");
  const [{ tasks: supplements }, { tasks: routines }] = [useHome("supplements"), useHome("routines")];
  const stoolFacts = useStoolFacts();
  return ({ table }, row) => {
    const archived = { name: "Archived", value: row.is_archived ? "Yes" : "No" };
    if (table === "user_preferences") return arranged(row, rows);
    if (table === "home_settings") return settingsFacts(homeSettings([row]));
    if (table === "home_sheet_pages") return pageFacts(row);
    if (table === "home_tasks") return [{ name: "Name", value: String(row.name) }, ...taskFacts(row)];
    if (table === "stool_logs") {
      const stool = row as Stool;
      return [{ name: "Day", value: wholeDay(stool.date) }, { name: "Type", value: typesOf(stool) }, { name: "Time", value: clockIn(stool) }, ...stoolFacts(stool)];
    }
    if (table === "workout_logs") {
      const exercise = exercises.find((other) => other.id === row.item_id);
      const held = (row.extras ?? {}) as Lift["extras"];
      const extras = exercise ? extrasOf(exercise, [{ extras: held }]) : Object.keys(held);
      return [{ name: "Exercise", value: exercise?.name ?? "Another one" }, { name: "Day", value: wholeDay(String(row.date)) }, { name: "Amount", value: exercise ? amount(row as Lift, exercise) : String(row.weight_kg) }, ...extras.map((unit) => ({ name: unitTitle(unit), value: amountIn(held[unit], unit) }))];
    }
    if (table === "blood_pressure") return [{ name: "Day", value: dayIn(row) }, ...readingFacts(row as Reading)];
    if (table === "journal_entries") return entryFacts(row as unknown as Written);
    if (table === "symptom_logs") return [{ name: "Symptom", value: symptoms.find((symptom) => symptom.id === row.item_id)?.name ?? "Another one" }, { name: "Day", value: wholeDay(String(row.date)) }, ...(row.value === null || row.value === undefined ? [] : [{ name: "Number", value: String(row.value) }])];
    if (table === "symptom_diary") return [{ name: "Symptom", value: symptoms.find((symptom) => symptom.id === row.item_id)?.name ?? "Another one" }, { name: "Day", value: wholeDay(String(row.date)) }, { name: "Note", value: String(row.content ?? "") }];
    if (table === "symptom_items") return [{ name: "Name", value: String(row.name) }, symptoms.some(({ id, scale }) => id === row.id && scale) ? { name: "Answer", value: "Slider from 1 to 5" } : symptoms.some(({ id, once }) => id === row.id && once) ? { name: "Group", value: ONCE } : { name: "Group", value: groups.find((group) => group.id === row.category_id)?.name ?? "Another one" }, archived];
    if (table === "food_logs") return [{ name: "Ingredient", value: foods.find((food) => food.id === row.item_id)?.name ?? "Another one" }, { name: "Day", value: wholeDay(String(row.date)) }, { name: "Meal", value: String(row.meal_tag ?? "Not by meal") }];
    if (table === "meals") return [{ name: "Day", value: wholeDay(String(row.date)) }, { name: "Meal", value: String(row.meal_tag) }, { name: "Liked", value: row.rating ? `${row.rating} of 5` : "" }, { name: "Note", value: String(row.note ?? "") }];
    if (table === "food_items") return [{ name: "Name", value: String(row.name) }, { name: "Group", value: kinds.find((group) => group.id === row.category_id)?.name ?? "Another one" }, archived];
    if (table === "checkins") return [{ name: "Day", value: wholeDay(String(row.date)) }, ...FEELINGS.map(({ id, name }) => ({ name, value: String(row[id] ?? "") })), { name: "Note", value: String(row.note ?? "") }, { name: "Note about symptoms", value: String(row.symptoms_note ?? "") }];
    if (table === "home_task_entries") {
      const [did] = doneFrom([row], us);
      return did ? [{ name: "Task", value: [...tasks, ...supplements, ...routines].find((task) => task.id === did.taskId)?.name ?? "Another one" }, { name: "Done by", value: names[did.who] }, { name: "When", value: writeDone(did, did.date) }] : [];
    }
    if (table === "notes") return [...(row.subject ? [{ name: "Topic", value: String(row.subject) }] : []), { name: "Message", value: String(row.body) }];
    if (table === "period_logs") return [{ name: "Day", value: wholeDay(String(row.date)) }];
    if (table === "stool_options") return [{ name: "Name", value: namesFrom(rows("user_preferences")[0])(sectionOf(row.kind), String(row.label)) }, archived];
    if (table === "workout_items") return [{ name: "Name", value: String(row.name) }, { name: "Unit", value: String(row.unit ?? "kg") }, { name: "Also record", value: ((row.extra_units ?? []) as string[]).join(", ") || "Nothing" }, archived];
    return [{ name: "Name", value: String(row.name) }, ...("is_archived" in row ? [archived] : [])];
  };
}

interface Side {
  name: string;
  row: Row | null;
  reply: "keep mine" | "take theirs";
  /** What its button says. */
  keep: string;
}

/** The two versions of a change. Of two that clash the older one comes first, where it is known which that is. */
function sidesOf({ row, problem }: Entry, theirs: Row | null): Side[] {
  const clash = problem!.kind === "clash";
  const both = row && theirs;
  const here: Side = { name: "Here", row, reply: "keep mine", keep: both ? "Keep mine" : row ? "Keep it" : "Delete it" };
  const there: Side = { name: clash ? "Other device" : "Before", row: theirs, reply: "take theirs", keep: both ? "Keep the other" : theirs ? "Keep it" : "Delete it" };
  const [mine, other] = [row, theirs].map((version) => Date.parse(String(version?.updated_at)));
  if (!clash || !both || Number.isNaN(mine) || Number.isNaN(other) || mine === other) return [here, there];
  const [old, recent] = mine < other ? [here, there] : [there, here];
  return [{ ...old, keep: "Keep old" }, { ...recent, keep: "Keep new" }];
}

/** What differs between the two versions, or the only one there is. */
function Versions({ entry, sides }: { entry: Entry; sides: Side[] }) {
  const factsOf = useFactsOf();
  const there = sides.flatMap(({ name, row }) => (row ? [{ name, saved: savedAt(row.updated_at), facts: factsOf(entry, row) }] : []));
  if (there.length < 2) return there[0] && <Facts facts={there[0].facts} />;
  const rows = differing(there[0].facts, there[1].facts);
  return (
    <>
      {rows.length === 0 && <p>This version of Lauva can’t show what differs.</p>}
      <Compared sides={there} rows={rows} />
    </>
  );
}
