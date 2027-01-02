import type { ReactNode } from "react";
import { AREAS } from "../areas";
import { Card, type Folding } from "../parts/Card";
import { datedText } from "../parts/Dated";
import { DayBox, NoBox } from "../parts/DayBox";
import { Icon } from "../parts/icons";
import { AddRow } from "../parts/Row";
import { Things } from "../parts/Things";
import type { Chosen } from "../parts/onDay";
import type { Boxes } from "../Week";
import { ExerciseIcon } from "./ExerciseIcon";
import { useWorkout } from "./useWorkout";
import { amount, changeText, extraText, lastBefore, linesOf, moreThanBefore, shadesOf, wholeText, type Exercise, type Lift } from "./workout";

/** The person's exercises: the dates with what was done on them, and below it each with its weight, what else was recorded with it below that, and whether that was more or less than the time before. Today one not done yet says its last weight; an earlier day says only what was done on it. Those done are marked, and open what was recorded. */
export function WorkoutCard({ day, today, exercises, done, week, tools, line, log, onOpen, onPick, onEdit, onTrends, folding }: { day: string; today: string; exercises: Exercise[]; done: Lift[]; week: (boxes: Boxes) => ReactNode; tools: ReactNode; line: ReactNode; log: Chosen["log"]; onOpen: (exercise: Exercise, lift: Lift) => void; onPick: (exercise: Exercise, lift?: Lift) => void; onEdit: () => void; onTrends: () => void; folding: Folding }) {
  const byId = (id: string) => exercises.find((exercise) => exercise.id === id)!;
  const { lifts, byDay } = useWorkout();
  const lift = (id: string) => done.find((one) => one.item_id === id);
  const before = (id: string) => (lift(id) || day !== today ? undefined : lastBefore(lifts, id, day));
  const about = (id: string) => {
    const [now, last] = [lift(id), before(id)];
    const one = now ?? last;
    const change = one && moreThanBefore(lifts, one);
    return one && [now ? wholeText(now, byId(id)) : `last ${wholeText(one, byId(id))}, ${datedText(one.date, day)}`, typeof change === "number" && changeText(change, byId(id))].filter(Boolean).join(", ");
  };
  const weight = (id: string) => {
    const one = lift(id) ?? before(id);
    if (!one) return undefined;
    const change = moreThanBefore(lifts, one);
    const extra = extraText(one, byId(id));
    return (
      <span className="lifted">
        <span>
          {!!change && <span className={change < 0 ? "compare less" : "compare"}><Icon name={change > 0 ? "up" : "down"} size={16} /></span>}
          {amount(one, byId(id))}
        </span>
        {extra && <small>{extra}</small>}
      </span>
    );
  };
  const shade = shadesOf(lifts);
  /** What was done on a day, each exercise on its own line. */
  const boxes: Boxes = (date, shown) => {
    const lines = linesOf(exercises, lifts, shown);
    const that = new Map(byDay.get(date)?.map((one) => [one.item_id, one]));
    const end = lines.findLastIndex((exercise) => that.has(exercise.id)) + 1;
    return lines.slice(0, end).map((exercise) => {
      const one = that.get(exercise.id);
      return one ? <DayBox key={exercise.id} icon={<ExerciseIcon name={exercise.name} size={18} />} text={one.weight_kg} shade={shade(one)} says={`${exercise.name}, ${wholeText(one, exercise)}`} onOpen={() => onOpen(exercise, one)} /> : <NoBox key={exercise.id} />;
    });
  };
  /** An archived one still shows on a day it was done. */
  const offered = exercises.filter((exercise) => exercise.on || lift(exercise.id));
  return (
    <Card title={AREAS.workout.name} icon={AREAS.workout.icon} tone="workout" tools={tools} onEdit={onEdit} onTrends={onTrends} {...folding}>
      {week(boxes)}
      {offered.length > 0 ? (
        <Things
          {...log}
          label="Exercises"
          keep="workout log"
          words={offered.map((exercise) => exercise.id)}
          chosen={done.map((one) => one.item_id)}
          name={(id) => byId(id).name}
          about={about}
          icon={(id) => <ExerciseIcon name={byId(id).name} />}
          last={weight}
          onPick={(id) => onPick(byId(id), lift(id))}
        />
      ) : (
        <>
          {line}
          <AddRow name="Add your exercises" onClick={onEdit} />
        </>
      )}
    </Card>
  );
}
