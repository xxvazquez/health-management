import { useMemo, useState } from "react";
import { AREAS } from "../areas";
import { writeDone } from "../home/home";
import { Picture } from "../parts/pictures";
import type { useHome } from "../home/useHome";
import { Word } from "../parts/Button";
import { Card, type Folding } from "../parts/Card";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import { Section } from "../parts/Section";
import { Split } from "../parts/Shares";
import { Told } from "../parts/Told";
import { oddDays, routinesOf, type Days } from "./routines";
import { RoutineWeeks } from "./RoutineWeeks";
import { planOf } from "./shares";
import { whenOf, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

/** As many routines as are listed before one asks for all. */
const FEW = 5;
const some = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
/** "4 days a week", or "4–5" when it lies between. */
const often = (days: number) => `${days % 1 ? `${Math.floor(days)}–${Math.ceil(days)}` : days} ${days === 1 ? "day" : "days"} a week`;
/** "3 to 5 days a week", by the line of the change. */
const change = ({ from, to }: NonNullable<Days["trend"]>) => `${[from, to].map(({ value }) => Math.min(7, Math.max(1, Math.round(value)))).join(" to ")} days a week`;

/** How often each routine was done, in the weeks that have a record of it, and which of them changed. One of every day opens to its weeks.
 * How often it is planned stands beside it, never how much of that was done, since a day without a record is unknown. */
export function RoutinesWeeks({ routines: { done, tasks }, weeks, choice, folding }: { routines: ReturnType<typeof useHome>; weeks: Weeks; choice: Choice; folding: Folding }) {
  const [open, setOpen] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const { daily, rare } = useMemo(() => routinesOf(done, tasks, weeks, start), [done, tasks, weeks, start]);
  const place = daily.findIndex(({ task }) => task.id === open);
  const odd = useMemo(() => (open ? oddDays(daily) : []), [open, daily]);
  const changed = daily.filter(({ trend }) => trend);
  return (
    <Card title={AREAS.routines.name} icon={AREAS.routines.icon} tone="routines" {...folding}>
      {!daily.length && !rare.length && <Quiet>No routines recorded in these weeks</Quiet>}
      {daily.some(({ usual }) => usual) && (
        <Section heading="What changed" keep="trends changed">
          {changed.map(({ task, trend }) => (
            <Told key={task.id} id={`${task.id}-changed`} icon={<Picture icon={task.icon ?? null} name={task.name} size={20} />} name={task.name} value={change(trend!)} note={whenOf(trend!, weeks)} />
          ))}
          {!changed.length && <Quiet>No clear change in these weeks</Quiet>}
        </Section>
      )}
      {daily.length > 0 && (
        <Section heading="Usual week" keep="trends days">
          {(whole ? daily : daily.slice(0, FEW)).map(({ task, usual, days, points, whole: counted }) => (
            <Told
              key={task.id}
              id={task.id}
              icon={<Picture icon={task.icon ?? null} name={task.name} size={20} />}
              name={task.name}
              value={usual ? often(usual.days) : some(days, "day")}
              onOpen={() => setOpen(task.id)}
              note={
                <>
                  {usual ? `${counted.length} weeks recorded` : `${some(points.length, "week")} recorded`}
                  <span>planned {planOf(task)}</span>
                </>
              }
            >
              {usual && <Split slices={[{ tone: "t-marked", n: usual.days }, { tone: "t-rest", n: 7 - usual.days }]} />}
            </Told>
          ))}
          {daily.length > FEW && <Word onClick={() => setWhole(!whole)}>{whole ? "Fewer routines" : `All ${daily.length} routines`}</Word>}
        </Section>
      )}
      {rare.length > 0 && (
        <Section heading="Weekly and less often" keep="trends rare">
          {rare.map(({ task, n, last }) => (
            <Told
              key={task.id}
              id={task.id}
              icon={<Picture icon={task.icon ?? null} name={task.name} size={20} />}
              name={task.name}
              value={some(n, "time")}
              note={
                <>
                  last {writeDone(last, weeks.today)}
                  <span>planned {planOf(task)}</span>
                </>
              }
            />
          ))}
        </Section>
      )}
      {place >= 0 && <RoutineWeeks key={open} {...daily[place]} says={daily[place].usual ? often(daily[place].usual.days) : some(daily[place].days, "day")} odd={odd[place]} start={start} weeks={weeks} choice={choice} onClose={() => setOpen(null)} />}
    </Card>
  );
}
