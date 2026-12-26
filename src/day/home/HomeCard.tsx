"use client";

import { useState, type ComponentProps } from "react";
import { useData } from "@/data/DataProvider";
import { Boxes } from "../parts/Boxes";
import { Word } from "../parts/Button";
import { Card } from "../parts/Card";
import { Earlier } from "../parts/Earlier";
import { Icon } from "../parts/icons";
import { NotSaved } from "../parts/NotSaved";
import { Confirm } from "../parts/Sheet";
import { Month } from "../parts/Month";
import { Toggle } from "../parts/Toggle";
import { useChanges } from "../parts/useSaving";
import { dateThem, doneFrom, inGroups, isLate, lastDone, mostADay, onSheet, removeDone, tap, times, whoDid, writeDone, type HomeTask, type Who } from "./home";
import { Picture } from "../parts/pictures";
import { HomePaper } from "./HomePaper";
import { useHome } from "./useHome";
import { WhoBoxes } from "./WhoBoxes";

/** One list of tasks, tracked in the app or on paper. On the phone a tap marks one as done on
 * this day by whoever is chosen; on paper a month is filled in afterwards. */
export function HomeCard({ day, onEdit, onPrint, onTrends, ...sheets }: { day: string; onEdit: () => void; onPrint: () => void; onTrends?: () => void } & Omit<ComponentProps<typeof HomePaper>, "who" | "month">) {
  const { read } = useData();
  const { list, words, us, tasks, done, names, looks, paper, dated } = useHome();
  const { failed, change } = useChanges();
  const [who, setWho] = useState<Who>("me");
  const [month, setMonth] = useState(sheets.today.slice(0, 7));
  const marked = Object.keys(sheets.marks).length > 0;
  const offered = tasks.filter((task) => !task.archived && !task.paperOnly);
  const byId = (id: string) => offered.find((task) => task.id === id)!;
  const sheet = (task: HomeTask) => onSheet(done, task, day);
  const that = (task: HomeTask) => done.filter((one) => one === sheet(task) || (one.taskId === task.id && one.covers === "day" && one.date === day));
  /** One filled in from paper, for which a tap asks whether to take it away. */
  const [asked, setAsked] = useState<HomeTask | null>(null);
  const filled = asked && sheet(asked);

  const waited = (task: HomeTask) => (!dated || that(task).length ? undefined : lastDone(done, task, day));
  /** When one that isn't done on this day was done last, if that is shown. Nothing for one never recorded. */
  const earlier = (task: HomeTask) => {
    const paper = sheet(task);
    if (paper) return writeDone(paper, day);
    const last = waited(task);
    return last ? writeDone(last, day) : null;
  };
  const late = (task: HomeTask) => {
    const last = waited(task);
    return last !== undefined && isLate(task, last, day);
  };
  const says = (task: HomeTask) => {
    const by = whoDid(that(task));
    if (by) return `${task.name}, done by ${by === "me" ? "you" : names[by]}${sheet(task) ? `, ${earlier(task)}, from paper` : ""}`;
    const last = earlier(task);
    return last ? `${task.name}, last ${last}${late(task) ? ", late" : ""}` : task.name;
  };
  const last = (
    <Toggle says="Last time" on={dated} onTurn={(on) => void change(async () => [dateThem((await read("user_preferences"))[0], list, on)])}>
      Last
    </Toggle>
  );
  const months = <Month month={month} last={sheets.today.slice(0, 7)} recorded={done.map((one) => one.date)} onPick={setMonth} />;
  /** With nobody to choose, the month or the switch would leave the rest of a row empty. So it stands on the first heading. */
  const alone = !us.partner;

  return (
    <Card
      title={words.title}
      icon={<Icon name={list} />}
      tone={list}
      busy={paper && marked}
      onEdit={onEdit}
      onTrends={onTrends}
      tools={
        <button className="icon" aria-label="Print the sheets" onClick={onPrint}>
          <Icon name="print" />
        </button>
      }
    >
      {failed && <NotSaved />}
      {offered.length === 0 ? (
        <Word onClick={onEdit}>Add your {words.many}</Word>
      ) : !alone && (
        <div className="slims">
          {paper ? months : <p>Done by</p>}
          <WhoBoxes names={names} looks={looks} who={who} onPick={setWho} />
          {!paper && last}
        </div>
      )}
      {offered.length > 0 && paper && <HomePaper {...sheets} month={month} who={who} end={alone && months} />}
      {filled && (
        <Confirm
          question="Take it away?"
          note={`${asked.name} was filled in from paper for ${writeDone(filled, day)}.`}
          action="Take away"
          onYes={() => {
            void change(async () => [removeDone(filled)]);
            setAsked(null);
          }}
          onNo={() => setAsked(null)}
        />
      )}
      {!paper && (
        <>
          {offered.length > 0 && <Earlier day={day} today={sheets.today} />}
          {inGroups(offered).map((group, i) => (
            <Boxes
              key={group.name}
              heading={group.name}
              end={i === 0 && alone && last}
              steady
              words={group.tasks.map((task) => task.id)}
              chosen={group.tasks.filter((task) => that(task).length > 0).map((task) => task.id)}
              closed={group.name !== "Daily"}
              name={(id) => byId(id).name}
              says={(id) => says(byId(id))}
              icon={(id) => <Picture icon={byId(id).icon ?? null} name={byId(id).name} />}
              tone={(id) => {
                const by = whoDid(that(byId(id)));
                return by ? `c-${looks[by]}` : "";
              }}
              note={(id) => earlier(byId(id))}
              late={(id) => late(byId(id))}
              count={(id) => (mostADay(byId(id)) > 1 ? times(that(byId(id))) : null)}
              onPick={(id) => sheet(byId(id)) ? setAsked(byId(id)) : void change(async () => tap(doneFrom(await read("home_task_entries"), us), byId(id), day, who, us))}
            />
          ))}
        </>
      )}
    </Card>
  );
}
