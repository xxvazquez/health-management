import { useMemo, useState } from "react";
import { MEALS } from "../../../supabase/functions/_shared/meals";
import { some } from "../../../supabase/functions/_shared/records";
import { AREAS } from "../areas";
import { FoodIcon, MealIcon } from "../meals/FoodIcon";
import { useMeals } from "../meals/useMeals";
import { FEW, ShowAll } from "../parts/Button";
import { Card, type Folding } from "../parts/Card";
import { Columns, Footnote, named, Often, Reading } from "../parts/Charts";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Row, Tile, Value } from "../parts/Row";
import { Section } from "../parts/Section";
import { Sheet } from "../parts/Sheet";
import { Told } from "../parts/Told";
import { pastDay } from "../time";
import { DaysRecorded } from "./DaysRecorded";
import { eatenIn, mealWeeks, type Recorded } from "./meals";
import { DaysOfWeeks } from "./RoutineWeeks";
import { spanOfWeeks, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

const NAMES = MEALS.map(({ name }) => name);

function IngredientSheet({ one: { food, dates, points, at }, group, start, weeks, choice, onClose }: { one: Recorded; group?: string; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  return (
    <Sheet title={food.name} icon={<FoodIcon name={food.name} group={group} />} tone="meals" onClose={onClose}>
      <OwnPeriod {...choice} />
      <Reading value={some(dates.length, "day")} when={spanOfWeeks(weeks, start)}>
        <PeriodChoice {...choice} />
      </Reading>
      <DaysOfWeeks dates={dates} points={points} start={start} weeks={weeks} />
      {at.some((n) => n > 0) && (
        <Section heading="At which meal">
          <Columns label={at.map((n, i) => `${NAMES[i]}: ${some(n, "time")}`).join(", ")} groups={at.map((n) => (n ? [{ n }] : null))} names={named(NAMES)} />
        </Section>
      )}
    </Sheet>
  );
}

/** On how many days each ingredient was recorded and at which meal, and the meals that were liked most. A day without a record is unknown, so there is never more or less than before, and nothing about what food does. */
export function MealsWeeks({ weeks, choice, folding }: { weeks: Weeks; choice: Choice; folding: Folding }) {
  const { foods, groups, days } = useMeals();
  const [open, setOpen] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  const [allAt, setAllAt] = useState(false);
  const [allLiked, setAllLiked] = useState(false);
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const own = useMemo(() => mealWeeks(days, weeks), [days, weeks]);
  const { recorded: all, liked } = useMemo(() => eatenIn(days, foods, weeks, start), [days, foods, weeks, start]);
  const shown = whole ? all : all.slice(0, FEW);
  const placed = all.filter(({ at }) => at.some((n) => n > 0));
  const most = Math.max(1, ...placed.flatMap(({ at }) => at));
  const groupOf = (id: string) => groups.find((group) => group.id === id)?.name;
  const opened = all.find(({ food }) => food.id === open);
  return (
    <Card title={AREAS.meals.name} icon={AREAS.meals.icon} tone="meals" {...folding}>
      {!all.length && <Quiet>No meals recorded in these weeks</Quiet>}
      {all.length > 0 && (
        <Section heading="Days recorded" keep="trends meals" end={<ShowAll count={all.length} whole={whole} onTurn={setWhole} />}>
          {shown.map(({ food, dates, points, first, last }, i) => (
            <Told
              key={food.id}
              id={food.id}
              icon={<FoodIcon name={food.name} group={groupOf(food.group)} />}
              name={food.name}
              value={some(dates.length, "day")}
              note={
                <>
                  <span>first {pastDay(first, weeks.today)}</span>
                  <span>last {pastDay(last, weeks.today)}</span>
                </>
              }
              onOpen={() => setOpen(food.id)}
            >
              <DaysRecorded small dates={dates} points={points} start={start} weeks={own} named={i === shown.length - 1} />
            </Told>
          ))}
          <Footnote>A day without a record is unknown</Footnote>
        </Section>
      )}
      {placed.length > 0 && (
        <Section heading="At which meal" keep="trends meals at" end={<ShowAll count={placed.length} whole={allAt} onTurn={setAllAt} />}>
          <Often names={NAMES.map((name) => name[0])} lines={(allAt ? placed : placed.slice(0, FEW)).map(({ food, at }) => ({ id: food.id, name: food.name, parts: at.map((n, i) => ({ share: n / most, says: `${food.name}, ${NAMES[i]}: ${some(n, "time")}` })) }))} />
        </Section>
      )}
      {liked.length > 0 && (
        <Section heading="Liked most" keep="trends meals liked" end={<ShowAll count={liked.length} whole={allLiked} onTurn={setAllLiked} />}>
          {(allLiked ? liked : liked.slice(0, FEW)).map(({ key, name, meal, times, liked }) => (
            <Row key={key} picture={<Tile icon={<MealIcon meal={meal} />} />} name={name} note={`${meal}, ${some(times, "time")}`} end={<Value>{liked} of 5</Value>} />
          ))}
        </Section>
      )}
      {opened && <IngredientSheet key={open} one={opened} group={groupOf(opened.food.group)} start={start} weeks={own} choice={choice} onClose={() => setOpen(null)} />}
    </Card>
  );
}
