import { useMemo, useState } from "react";
import { useData } from "@/data/DataProvider";
import { inWords, MEALS, type MealName } from "../../../supabase/functions/_shared/meals";
import { AREAS } from "../areas";
import type { Things } from "../Calendar";
import { Card, useFolding } from "../parts/Card";
import { DayBox, linedUp } from "../parts/DayBox";
import type { Chosen, OnDay } from "../parts/onDay";
import { Row, Tile } from "../parts/Row";
import { Section } from "../parts/Section";
import { unsavedIn } from "../parts/unsaved";
import { MealIcon } from "./FoodIcon";
import { recordedParts } from "./meals";
import { MealSheet } from "./MealSheet";
import { MealsEdit } from "./MealsEdit";
import { useMeals } from "./useMeals";

type Given = Pick<Chosen, "day" | "today" | "record" | "week" | "tools" | "log" | "onTrends">;

/** Meals on Diary: the dates with the meals of each day, and below them a row for each meal, with what was eaten once it is recorded. */
export function useMealsDay({ day, today, record, week, tools, log, onTrends }: Given): OnDay & { things: Things } {
  const { owner } = useData();
  const { foods, groups, days } = useMeals();
  // An ingredient or a group that was being written when the phone closed the app opens again.
  const [open, setOpen] = useState<{ meal: MealName; day: string } | "edit" | null>(() => (unsavedIn(owner, "meals", (id) => foods.some((food) => food.id === id)) || unsavedIn(owner, "meals groups", (id) => groups.some((group) => group.id === id)) ? "edit" : null));
  const folding = useFolding("meals");
  const things = useMemo(
    (): Things => ({
      tone: "meals",
      ordered: true,
      kinds: MEALS.map(({ name }) => ({ id: name, name, icon: (size) => <MealIcon meal={name} size={size} /> })),
      byDay: new Map([...days].map(([date, eaten]) => [date, MEALS.filter(({ name }) => recordedParts(eaten, name).length).map(({ name }) => ({ id: name, says: name }))])),
    }),
    [days],
  );
  const on = days.get(day);
  /** One of two snacks says which. */
  const says = ({ tag, name, eaten }: ReturnType<typeof recordedParts>[number]) => {
    const part = tag.endsWith(" snack");
    return `${part ? `${name}: ` : ""}${inWords(eaten.foods, foods, part) || eaten.note}`;
  };
  const close = () => setOpen(null);
  /** A meal stays on the day it was opened for, also when another begins meanwhile. */
  const show = (meal: MealName) => setOpen({ meal, day });
  /** Each meal has the same line on every day. */
  const boxes = (date: string) =>
    linedUp(MEALS, ({ name }) => {
      const parts = recordedParts(days.get(date), name);
      return parts.length > 0 && <DayBox icon={<MealIcon meal={name} size={18} />} says={`${name}: ${parts.map(says).join(", ")}`} onOpen={() => setOpen({ meal: name, day: date })} />;
    });
  return {
    things,
    card: (
      <Card title={AREAS.meals.name} icon={AREAS.meals.icon} tone="meals" tools={tools} onEdit={() => setOpen("edit")} onTrends={onTrends} {...folding}>
        {week(boxes)}
        <Section {...log} keep="meals log">
          {MEALS.map(({ name }) => {
            const parts = recordedParts(on, name);
            return (
              <Row
                key={name}
                picture={<Tile done={parts.length > 0} icon={<MealIcon meal={name} />} />}
                name={name}
                note={parts.length > 0 && parts.map((part) => <span key={part.tag}>{says(part)}</span>)}
                onClick={() => (parts.length ? show(name) : record(() => show(name)))}
              />
            );
          })}
          {!!on?.loose.length && <Row picture={<Tile icon={AREAS.meals.icon} />} name="Not by meal" note={inWords(on.loose, foods)} />}
        </Section>
      </Card>
    ),
    sheets: open === "edit" ? <MealsEdit today={today} onClose={close} /> : open && <MealSheet key={`${open.day} ${open.meal}`} {...open} today={today} onClose={close} />,
  };
}
