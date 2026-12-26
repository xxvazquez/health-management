import { useMemo, useState } from "react";
import type { Who } from "../home/home";
import type { useHome } from "../home/useHome";
import { Word } from "../parts/Button";
import { Card, type Folding } from "../parts/Card";
import { Columns, Footnote, named } from "../parts/Charts";
import { Icon } from "../parts/icons";
import { lengthOf } from "../parts/period";
import { Quiet } from "../parts/Message";
import { Section } from "../parts/Section";
import { Shares } from "../parts/Shares";
import { pastDay, shortMonth } from "../time";
import { byCategory, byMonth, byTask, doneInWeeks, planOf, shareFrom, type Share } from "./shares";
import { LEAST_FOR_PERCENT, percentOf } from "./statistics";
import type { Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

const PEOPLE = ["me", "partner"] as const satisfies Who[];
/** As many tasks as are listed before one asks for all. */
const FEW = 5;
const timesOf = (n: number) => `${n} ${n === 1 ? "time" : "times"}`;

/** Who did what at home, out of what was recorded: in all, by category, by task and by month.
 * How often a task is planned stands beside it, never how much of that was done, since a day without a record is unknown. */
export function HomeWeeks({ home: { done, tasks, names, looks }, weeks, choice, folding }: { home: ReturnType<typeof useHome>; weeks: Weeks; choice: Choice; folding: Folding }) {
  const [whole, setWhole] = useState(false);
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const { total, categories, list, months } = useMemo(() => {
    const mine = doneInWeeks(done, tasks, weeks, start);
    return { total: shareFrom(mine), categories: byCategory(mine, tasks), list: byTask(mine, tasks), months: byMonth(mine, weeks, start) };
  }, [done, tasks, weeks, start]);
  const slices = (share: Share) => PEOPLE.map((who) => ({ tone: `c-${looks[who]}`, n: share[who] }));
  const says = (share: Share) => PEOPLE.map((who) => `${names[who]} ${share[who]}`).join(", ");
  const few = total.all < LEAST_FOR_PERCENT;
  const until = months.at(-1)?.until;
  return (
    <Card title="Our home" icon={<Icon name="home" />} tone="home" {...folding}>
      {total.all === 0 ? (
        <Quiet>No home tasks recorded in these weeks</Quiet>
      ) : (
        <>
          <div className="people">
            {PEOPLE.map((who) => (
              <p key={who}>
                <strong>{few ? timesOf(total[who]) : `${percentOf(total[who], total.me + total.partner)}%`}</strong>
                <small>
                  {names[who]}
                  {!few && ` · ${timesOf(total[who])}`}
                </small>
              </p>
            ))}
          </div>
          <Shares says={says(total)} slices={slices(total)} tall note={`Out of what was recorded, ${timesOf(total.all)}.${total.both ? ` The ${total.both} done together ${total.both === 1 ? "counts" : "count"} for each of you.` : ""}`} />
          {categories.length > 1 && (
            <Section heading="By category" keep="trends category">
              {categories.map(({ name, share }) => (
                <Shares key={name} name={name} end={`${share.me} · ${share.partner}`} says={says(share)} slices={slices(share)} />
              ))}
            </Section>
          )}
          <Section heading="By task" keep="trends task">
            {(whole ? list : list.slice(0, FEW)).map(({ task, share }) => (
              <Shares key={task.id} name={task.name} end={`${share.me} · ${share.partner}`} says={says(share)} slices={slices(share)} note={`${timesOf(share.all)}${share.both ? `, ${share.both} together` : ""}${task.archived ? ", archived" : `, planned ${planOf(task)}`}`} />
            ))}
            {list.length > FEW && <Word onClick={() => setWhole(!whole)}>{whole ? "Fewer tasks" : `All ${list.length} tasks`}</Word>}
          </Section>
          {months.length > 1 && (
            <Section heading="Month by month" keep="trends month">
              <Columns label={months.map(({ month, share }) => `${shortMonth(month)}: ${share ? says(share) : "nothing recorded"}`).join(". ")} groups={months.map(({ share }) => share && slices(share))} names={named(months.map(({ month }) => shortMonth(month)))} />
              {until && <Footnote>{shortMonth(months.at(-1)!.month)} only until {pastDay(until, weeks.today)}</Footnote>}
            </Section>
          )}
        </>
      )}
    </Card>
  );
}
