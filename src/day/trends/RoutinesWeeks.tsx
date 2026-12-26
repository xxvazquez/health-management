import { Fragment, useMemo, useState, type CSSProperties } from "react";
import { AREAS } from "../areas";
import { writeDone } from "../home/home";
import { Picture } from "../parts/pictures";
import type { useHome } from "../home/useHome";
import { Word } from "../parts/Button";
import { Card, type Folding } from "../parts/Card";
import { Quiet } from "../parts/Message";
import { Columns, Footnote } from "../parts/Charts";
import { lengthOf } from "../parts/period";
import { Section } from "../parts/Section";
import { Told } from "../parts/Told";
import { WEEKDAYS } from "../time";
import { columnsOf, LEAST_FOR_DAYS, oddDays, routinesOf, type Days } from "./routines";
import { FULL, oddly, RoutineWeeks, weeksInWords } from "./RoutineWeeks";
import { planOf } from "./shares";
import type { Point } from "./statistics";
import { monthsOf, whenOf, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

/** As many routines as are listed before one asks for all. */
const FEW = 5;
const some = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
/** "4", or "4–5" when it lies between. */
const between = (days: number) => (days % 1 ? `${Math.floor(days)}–${Math.ceil(days)}` : `${days}`);
const often = (days: number) => `${between(days)} ${days === 1 ? "day" : "days"} a week`;
/** "3 to 5", by the line of the change. */
const change = ({ from, to }: NonNullable<Days["trend"]>) => `${[from, to].map(({ value }) => Math.min(7, Math.max(1, Math.round(value)))).join(" to ")}`;

/** How often each routine was done, week by week, with what changed first, and on which days. One of every day opens to its weeks and its plan.
 * A week without a record is a gap, and there is never a rate of what was planned, since a day without a record is unknown. */
export function RoutinesWeeks({ routines: { done, tasks }, weeks, choice, folding }: { routines: ReturnType<typeof useHome>; weeks: Weeks; choice: Choice; folding: Folding }) {
  const [open, setOpen] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const { daily, rare } = useMemo(() => routinesOf(done, tasks, weeks, start), [done, tasks, weeks, start]);
  const place = daily.findIndex(({ task }) => task.id === open);
  const odd = useMemo(() => oddDays(daily), [daily]);
  // What changed stands first.
  const all = [...daily.filter(({ trend }) => trend), ...daily.filter(({ trend }) => !trend)];
  const shown = whole ? all : all.slice(0, FEW);
  const byDay = shown.filter((one) => one.whole.length >= LEAST_FOR_DAYS);
  return (
    <Card title={AREAS.routines.name} icon={AREAS.routines.icon} tone="routines" {...folding}>
      {!daily.length && !rare.length && <Quiet>No routines recorded in these weeks</Quiet>}
      {daily.length > 0 && (
        <Section heading="Days a week" keep="trends days">
          {shown.map((one, i) => {
            const { task, usual, days, points, trend } = one;
            const { bars, each, from } = columnsOf(points, weeks, start);
            /** Where a week stands among the columns. */
            const at = (week: number) => (week - from + 0.5) / each - 0.5;
            const dot = ({ week, value }: Point) => ({ at: at(week), value });
            return (
              <Told
                key={task.id}
                id={task.id}
                icon={<Picture icon={task.icon ?? null} name={task.name} size={20} />}
                name={task.name}
                value={trend ? change(trend) : usual ? between(usual.days) : `${some(days, "day")} in all`}
                note={trend && whenOf(trend, weeks)}
                onOpen={() => setOpen(task.id)}
              >
                <Columns
                  small
                  full={7}
                  label={weeksInWords(bars, each)}
                  groups={bars.map((n) => (n === null ? null : [{ n }]))}
                  line={trend ? [dot(trend.from), dot(trend.to)] : undefined}
                  names={i === shown.length - 1 ? monthsOf(weeks, start).map((name) => ({ ...name, at: at(name.at) - 0.5 / each })) : undefined}
                />
              </Told>
            );
          })}
          {daily.length > FEW && <Word onClick={() => setWhole(!whole)}>{whole ? "Fewer routines" : `All ${daily.length} routines`}</Word>}
        </Section>
      )}
      {byDay.length > 0 && (
        <Section heading="Which days" keep="trends weekdays">
          <dl className="by-day">
            <div aria-hidden="true">
              <dt />
              {WEEKDAYS.map((day) => (
                <small key={day} className="of-day">
                  {day.slice(0, 2)}
                </small>
              ))}
            </div>
            {byDay.map(({ task, weekdays, whole: counted }) => (
              <div key={task.id}>
                <dt>{task.name}</dt>
                {weekdays.map((n, day) => (
                  <dd key={day} role="img" aria-label={`${FULL[day]}: ${n} of ${some(counted.length, "week")}`} style={{ "--often": `${Math.round((90 * n) / counted.length) + 8}%` } as CSSProperties} />
                ))}
              </div>
            ))}
          </dl>
          <Footnote>
            {byDay.map(({ task }) => {
              const unlike = odd[daily.findIndex((one) => one.task.id === task.id)];
              return unlike && <Fragment key={task.id}>{`${oddly(unlike)}: ${task.name}. `}</Fragment>;
            })}
            More colour means more of the recorded weeks.
          </Footnote>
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
