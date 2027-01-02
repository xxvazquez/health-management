import { useMemo, useState } from "react";
import { some } from "../../../supabase/functions/_shared/records";
import type { Who } from "../home/home";
import { LISTS, type useHome } from "../home/useHome";
import { FEW, ShowAll } from "../parts/Button";
import { Card, type Folding } from "../parts/Card";
import { Columns, Footnote, named } from "../parts/Charts";
import { Icon } from "../parts/icons";
import { lengthOf } from "../parts/period";
import { Quiet } from "../parts/Message";
import { Section } from "../parts/Section";
import { Shares } from "../parts/Shares";
import { monthName, pastDay, shortMonth } from "../time";
import { byCategory, byMonth, byTask, doneInWeeks, planOf, shareFrom, type Share } from "./shares";
import { LEAST_FOR_PERCENT, percentOf } from "./statistics";
import { fitting, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

const PEOPLE = ["me", "partner"] as const satisfies Who[];
const timesOf = (n: number) => some(n, "time");

/** Who did what at home, out of what was recorded: in all, by group, by task and by month.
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
    <Card title={LISTS.home.title} icon={<Icon name="home" />} tone="home" {...folding}>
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
          <Shares says={says(total)} slices={slices(total)} tall note={<><span>{timesOf(total.all)} recorded</span>{total.both > 0 && <span>{total.both} together</span>}</>} />
          {categories.length > 1 && (
            <Section heading="By group" keep="trends category">
              {categories.map(({ name, share }) => (
                <Shares key={name} name={name} value={`${share.me} · ${share.partner}`} says={says(share)} slices={slices(share)} />
              ))}
            </Section>
          )}
          <Section heading="By task" keep="trends task" end={<ShowAll count={list.length} whole={whole} onTurn={setWhole} />}>
            {(whole ? list : list.slice(0, FEW)).map(({ task, share }) => (
              <Shares key={task.id} name={task.name} value={`${share.me} · ${share.partner}`} says={says(share)} slices={slices(share)} note={<><span>{timesOf(share.all)}{share.both > 0 && `, ${share.both} together`}</span><span>{task.archived ? "archived" : `planned ${planOf(task)}`}</span></>} />
            ))}
          </Section>
          {months.length > 1 && (
            <Section heading="Month by month" keep="trends month">
              <Columns label={months.map(({ month, share }) => `${(months.length > 12 ? monthName : shortMonth)(month)}: ${share ? says(share) : "nothing recorded"}`).join(". ")} groups={months.map(({ share }) => share && slices(share))} names={named(fitting(months.map(({ month }) => shortMonth(month))))} />
              {until && <Footnote>{shortMonth(months.at(-1)!.month)} only until {pastDay(until, weeks.today)}</Footnote>}
            </Section>
          )}
        </>
      )}
    </Card>
  );
}
