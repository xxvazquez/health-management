"use client";

import { useMemo, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import { inWords, type Eaten, type MealName, type Tag } from "../../../supabase/functions/_shared/meals";
import { Boxes } from "../parts/Boxes";
import { ShowAll } from "../parts/Button";
import { Facts } from "../parts/Facts";
import { Icon } from "../parts/icons";
import { NotSaved } from "../parts/NotSaved";
import { AddRow, Row, Tile } from "../parts/Row";
import { SearchBox } from "../parts/SearchBox";
import { Section } from "../parts/Section";
import { Confirm, RecordTools, Sheet } from "../parts/Sheet";
import { Slider } from "../parts/Slider";
import { TextBox } from "../parts/TextBox";
import { Things } from "../parts/Things";
import { useChanges, useCloseWhenGone, useEdits } from "../parts/useSaving";
import { sameWord } from "../parts/words";
import { wholeDay } from "../time";
import { FoodIcon, MealIcon } from "./FoodIcon";
import { FoodSheet } from "./FoodSheet";
import { eatenBefore, firstPart, foodGroupsFrom, foodsFrom, foodTaken, isFound, keepFood, offeredParts, recordedParts, removeMeal, sayOf, tapFoods, type Food } from "./meals";
import { useMeals } from "./useMeals";

/** How many earlier meals stand there at first, and while something is searched for. */
const FEW_BEFORE = 3;
const FEW_FOUND = 2;
const LIKED = [1, 2, 3, 4, 5] as const;

/** One meal of a day. A new one can be filled in at once, every tap saved as it is made. A saved one opens to read, so that no tap changes it by accident. */
export function MealSheet({ meal, day, today, onClose }: { meal: MealName; day: string; today: string; onClose: () => void }) {
  const { read } = useData();
  const { foods, groups, days } = useMeals();
  const { failed, change } = useChanges();
  const on = days.get(day);
  const parts = recordedParts(on, meal);
  const [fresh] = useState(parts.length === 0);
  const [editing, setEditing] = useState(fresh);
  const [tag, setTag] = useState<Tag>(() => firstPart(on, meal, new Date().getHours()));
  const [typed, setTyped] = useState("");
  /** What was searched for and isn't there, for a new ingredient. */
  const [adding, setAdding] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  useCloseWhenGone(!editing && parts.length === 0, onClose);

  const remove = async () => {
    setAsking(false);
    const removed = await change(async () => {
      const [logs, about] = await Promise.all([read("food_logs"), read("meals")]);
      return parts.flatMap((part) => removeMeal(logs, about, day, part.tag));
    });
    if (removed) onClose();
  };
  const several = parts.length > 1;
  const what = several ? "these snacks" : `this ${meal.toLowerCase()}`;
  return (
    <>
      <Sheet
        steady
        title={meal}
        icon={<MealIcon meal={meal} />}
        tone="meals"
        onClose={onClose}
        left={<RecordTools fresh={fresh} editing={editing} onCancel={() => (parts.length ? setAsking(true) : onClose())} onDelete={() => setAsking(true)} onEdit={() => setEditing(true)} />}
      >
        {failed && <NotSaved />}
        {editing ? (
          <>
            {meal === "Snack" && (
              <Boxes
                wide
                label="When"
                words={offeredParts(on, meal).map((part) => part.tag)}
                chosen={[tag]}
                name={(word) => partName(word as Tag)}
                onPick={(word) => {
                  setTyped("");
                  setTag(word as Tag);
                }}
              />
            )}
            <Filling key={tag} meal={meal} tag={tag} day={day} typed={typed} onTyped={setTyped} onAdd={setAdding} />
          </>
        ) : (
          <>
            <Facts facts={[{ name: "Day", value: wholeDay(day) }, ...(meal === "Snack" ? [] : parts.flatMap(({ eaten }) => factsOf(eaten, foods)))]} />
            {meal === "Snack" &&
              parts.map((part) => (
                <Section key={part.tag} heading={part.name}>
                  <Facts facts={factsOf(part.eaten, foods)} />
                </Section>
              ))}
          </>
        )}
      </Sheet>
      {adding !== null && (
        <FoodSheet
          unsaved={{ name: adding }}
          groups={groups.map(({ name }) => name)}
          taken={(name) => foodTaken(foods, name)}
          onSave={async (words) => {
            const saved = await change(async () => {
              const [items, categories, logs] = await Promise.all([read("food_items"), read("categories"), read("food_logs")]);
              const { food, changes } = keepFood(foodsFrom(items), foodGroupsFrom(categories, undefined), words, today);
              return [...changes, ...tapFoods(logs, day, tag, [food])];
            });
            if (!saved) return false;
            setAdding(null);
            setTyped("");
            return true;
          }}
          onClose={() => setAdding(null)}
        />
      )}
      {asking && <Confirm {...(fresh ? { question: `Discard ${what}?`, action: "Discard", refuse: "Keep editing" } : { question: `Delete ${what}?`, action: "Delete" })} note={several ? `${parts.map(({ name }) => name).join(" and ")}. This can’t be undone.` : undefined} onYes={() => void remove()} onNo={() => setAsking(false)} />}
    </>
  );
}
const partName = (tag: Tag) => offeredParts(undefined, "Snack").find((part) => part.tag === tag)?.name ?? "Unknown";

const factsOf = ({ foods: eaten, liked, note }: Eaten, foods: Food[]) => [
  ...(eaten.length ? [{ name: "Ingredients", value: inWords(eaten, foods) }] : []),
  ...(liked ? [{ name: "Liked", value: `${liked} of 5` }] : []),
  ...(note ? [{ name: "Note", value: note, long: true }] : []),
];

/** What was eaten, to tap or to search for, and how much it was liked. */
function Filling({ meal, tag, day, typed, onTyped, onAdd }: { meal: MealName; tag: Tag; day: string; typed: string; onTyped: (typed: string) => void; onAdd: (name: string) => void }) {
  const { read, save } = useData();
  const { foods, groups, days } = useMeals();
  const { failed, change } = useChanges();
  const eaten = days.get(day)?.meals.get(tag);
  const chosen = eaten?.foods ?? [];
  // What it held when it was opened stays on offer, so a slip can be taken back.
  const [opened] = useState(chosen);
  const about = useEdits<{ rating: number | null; note: string }>(async (now) => {
    await save([sayOf(day, tag, now)]);
    return now;
  });
  const { rating = eaten?.liked ?? null, note = eaten?.note ?? "" } = about.edits;
  const [said] = useState(rating !== null || note !== "");
  const [whole, setWhole] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const wanted = typed.trim();

  const tap = (ids: string[]) => {
    void change(async () => tapFoods(await read("food_logs"), day, tag, ids));
    if (!wanted) return;
    onTyped("");
    // An iPhone keeps its keyboard only when the field has the focus again within the tap.
    field.current?.focus();
  };
  const nameOf = (id: string) => foods.find((food) => food.id === id)?.name ?? "";
  const offered = foods.filter(({ id, name, on }) => (on || opened.includes(id) || chosen.includes(id)) && isFound(name, wanted));
  const shelves = groups.map(({ id, name }) => ({ id, name, words: offered.filter(({ group }) => group === id).map((food) => food.id) })).filter(({ words }) => words.length > 0);

  const before = useMemo(() => eatenBefore(days, meal, day, tag), [days, meal, day, tag]);
  const earlier = before.filter((one) => !wanted || one.foods.some((id) => isFound(nameOf(id), wanted)));
  const few = wanted ? FEW_FOUND : FEW_BEFORE;
  const listed = whole ? earlier : earlier.slice(0, few);
  const foodsIn = (key: string) => before.find((one) => one.key === key)!.foods;
  return (
    <>
      {(failed || about.failed) && <NotSaved onRetry={about.failed ? () => void about.store() : undefined} />}
      <SearchBox field={field} label="Find an ingredient or a meal" text={typed} onText={onTyped} />
      {listed.length > 0 && (
        <Things
          heading="Eaten before"
          end={<ShowAll count={earlier.length} few={few} whole={whole} onTurn={setWhole} />}
          words={listed.map(({ key }) => key)}
          chosen={listed.filter((one) => one.foods.every((id) => chosen.includes(id))).map(({ key }) => key)}
          name={(key) => inWords(foodsIn(key), foods)}
          icon={() => <MealIcon meal={meal} />}
          onPick={(key) => tap(foodsIn(key))}
        />
      )}
      {!wanted && (
        <Section heading="Rating and note" closed={!said} keep={null}>
          <Row picture={<Tile icon="mood" />} name="Liked" end={<Slider label="Liked" stops={LIKED} value={rating} onPick={(next) => about.change({ rating: next })} />} />
          <TextBox label="Note" text={note} onText={(next) => about.type({ note: next })} onLeft={() => void about.store()} />
        </Section>
      )}
      {shelves.map(({ id, name, words }) => {
        const n = words.filter((word) => chosen.includes(word)).length;
        return <Things key={id} heading={name} beside words={words} chosen={chosen} name={nameOf} end={n > 0 && <small>{n}</small>} icon={(word) => <FoodIcon name={nameOf(word)} group={name} />} onPick={(word) => tap([word])} />;
      })}
      {wanted && !offered.some(({ name }) => sameWord(name, wanted)) && <AddRow name={`Add “${wanted}”`} onClick={() => onAdd(`${wanted[0].toUpperCase()}${wanted.slice(1)}`)} />}
    </>
  );
}
