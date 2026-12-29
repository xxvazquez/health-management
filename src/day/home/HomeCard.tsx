"use client";

import { useState, type ComponentProps } from "react";
import { useData } from "@/data/DataProvider";
import { Card, type Folding } from "../parts/Card";
import { Dated, datedText, Marked } from "../parts/Dated";
import { Icon } from "../parts/icons";
import { Month } from "../parts/Month";
import { NotSaved } from "../parts/NotSaved";
import { Picture } from "../parts/pictures";
import { AddRow } from "../parts/Row";
import { Section } from "../parts/Section";
import { Confirm, Sheet } from "../parts/Sheet";
import { Things } from "../parts/Things";
import { useChanges } from "../parts/useSaving";
import { daysBetween } from "../time";
import { Animals } from "./Animals";
import { doneFrom, inGroups, isLate, isOff, lastDone, markedAt, mostADay, onSheet, removeDone, tap, whoDid, WHO, writeDone, type HomeTask, type Who } from "./home";
import { HomePaper } from "./HomePaper";
import type { Chosen } from "../parts/onDay";
import { useHome } from "./useHome";
import { WhoBoxes } from "./WhoBoxes";

/** More than this in one group gets smaller headings inside it. */
const LONG = 6;
/** Those headings: the category of a home task, or the part of the day of a routine. */
function partsOf(tasks: HomeTask[]): { name: string; tasks: HomeTask[] }[] {
  const nameOf = (task: HomeTask) => (task.shared ? task.category : task.section || task.category) ?? "";
  const names = [...new Set(tasks.map(nameOf))];
  if (tasks.length <= LONG || names.length < 2) return [{ name: "", tasks }];
  return names.map((name) => ({ name: name || "Other", tasks: tasks.filter((task) => nameOf(task) === name) }));
}

/** One list of tasks, tracked in the app or on paper. On the phone a tap marks one as done on
 * this day, and with a partner first asks who did it; on paper a month is filled in afterwards. */
export function HomeCard({ day, record, onEdit, onPrint, onTrends, folding, ...sheets }: { day: string; record: Chosen["record"]; onEdit: () => void; onPrint: () => void; onTrends?: () => void; folding: Folding } & Omit<ComponentProps<typeof HomePaper>, "who" | "months" | "people">) {
  const { read } = useData();
  const { list, words, us, tasks, done, names, looks, paper, dated } = useHome();
  const { failed, change } = useChanges();
  const [who, setWho] = useState<Who>("me");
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
    return last ? (last.covers === "day" ? datedText(last.date, day) : writeDone(last, day)) : null;
  };
  /** The same with every part in its column, and for one done on this day the hour it was marked. A sheet of a week or more doesn't say on which day, so that has no count of days. */
  const since = (task: HomeTask) => {
    if (off(task)) return "Not today";
    if (dated && !sheet(task) && that(task).length) return <Marked date={day} clock={markedAt(that(task))} />;
    const one = sheet(task) ?? waited(task);
    return one && (one.covers === "day" ? <Dated date={one.date} day={day} /> : writeDone(one, day));
  };
  /** The longest count of days in the card, for the width of its column. */
  const longest = Math.max(1, ...offered.map((task) => waited(task)).filter((one) => one?.covers === "day").map((one) => daysBetween(one!.date, day)));
  const late = (task: HomeTask) => {
    const last = waited(task);
    return last !== undefined && isLate(task, last, day);
  };
  /** Not planned on this day, not done on it either, and nothing before it was missed. */
  const off = (task: HomeTask) => isOff(task, day) && !that(task).length && !late(task);
  const says = (task: HomeTask) => {
    const by = whoDid(that(task));
    if (by) return `${task.name}, done by ${by === "me" ? "you" : names[by]}${sheet(task) ? `, ${earlier(task)}, from paper` : ""}`;
    const last = earlier(task);
    return [task.name, off(task) && "not today", last && `last ${last}`, late(task) && "late"].filter(Boolean).join(", ");
  };
  const about = (task: HomeTask) => (dated && markedAt(that(task)) ? `at ${markedAt(that(task))}` : undefined);
  const months = <Month month={sheets.month} last={sheets.today.slice(0, 7)} recorded={done.map((one) => one.date)} onPick={sheets.onMonth} />;
  const alone = !us.partner;
  const people = !alone && (
    <div className="slims">
      <p>Done by</p>
      <WhoBoxes names={names} looks={looks} who={who} onPick={setWho} />
    </div>
  );

  /** Who did it on this day, once for each time. */
  const byOf = (task: HomeTask) => that(task).flatMap((one) => Array<Who>(Math.max(1, one.amount)).fill(one.who));
  const give = (task: HomeTask, by: Who) => change(async () => tap(doneFrom(await read("home_task_entries"), us), task, day, by, us));
  /** The task for which the window asks who did it. */
  const [giving, setGiving] = useState<HomeTask | null>(null);
  const pick = (task: HomeTask) => {
    if (sheet(task)) return setAsked(task);
    const go = () => (us.partner ? setGiving(task) : void give(task, "me"));
    if (that(task).length) go();
    else record(go, off(task) ? task.name : undefined);
  };
  /** The animals of whoever did it, for two people. */
  const answer = (task: HomeTask) => {
    const by = byOf(task);
    return us.partner && (["me", "partner"] as const).filter((one) => by.includes(one) || by.includes("both")).map((one) => <Animals key={one} who={looks[one]} size={20} />);
  };

  return (
    <Card
      title={words.title}
      icon={<Icon name={list} />}
      tone={list}
      onEdit={onEdit}
      onTrends={onTrends}
      {...folding}
      tools={
        <button className="icon" aria-label="Print the sheets" onClick={onPrint}>
          <Icon name="print" />
        </button>
      }
    >
      {failed && <NotSaved />}
      {offered.length === 0 ? (
        <AddRow name={`Add your ${words.many}`} onClick={onEdit} />
      ) : paper ? (
        <HomePaper {...sheets} who={who} months={months} people={people} />
      ) : null}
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
      {!paper &&
        inGroups(offered).map((group) => (
          <Section key={group.name} heading={group.name} closed={!group.open} keep={`${list} ${group.name}`}>
            {partsOf(group.tasks).map((part) => (
              <Things
                key={part.name}
                small
                heading={part.name || undefined}
                label={part.name || group.name}
                keep={`${list} ${group.name} ${part.name}`}
                words={part.tasks.map((task) => task.id)}
                chosen={part.tasks.filter((task) => that(task).length > 0).map((task) => task.id)}
                name={(id) => byId(id).name}
                says={(id) => says(byId(id))}
                about={(id) => about(byId(id))}
                icon={(id) => <Picture icon={byId(id).icon ?? null} name={byId(id).name} />}
                last={(id) => since(byId(id))}
                late={(id) => late(byId(id))}
                days={longest}
                count={(id) => ({ n: byOf(byId(id)).length, most: mostADay(byId(id)) })}
                answer={(id) => answer(byId(id))}
                onPick={(id) => pick(byId(id))}
              />
            ))}
          </Section>
        ))}
      {giving && (
        <Sheet title={giving.name} icon={<Picture icon={giving.icon ?? null} name={giving.name} size={20} />} tone={list} onClose={() => setGiving(null)}>
          <Things
            label="Who did it"
            words={WHO}
            chosen={byOf(giving)}
            name={(one) => names[one as Who]}
            icon={(one) => <Animals who={looks[one as Who]} size={20} />}
            count={(one) => ({ n: byOf(giving).filter((by) => by === one).length, most: mostADay(giving) })}
            onPick={(one) => {
              void give(giving, one as Who);
              setGiving(null);
            }}
          />
        </Sheet>
      )}
    </Card>
  );
}
