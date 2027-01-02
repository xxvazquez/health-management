"use client";

import { Fragment, useState, type ComponentProps, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { Card, type Folding } from "../parts/Card";
import { Ago, datedText } from "../parts/Dated";
import { Icon } from "../parts/icons";
import { NotSaved } from "../parts/NotSaved";
import { Picture } from "../parts/pictures";
import { AddRow } from "../parts/Row";
import { Section } from "../parts/Section";
import { Confirm, Sheet } from "../parts/Sheet";
import { Things } from "../parts/Things";
import { useChanges } from "../parts/useSaving";
import { addDone, countOf, doneFrom, isLate, isOff, lastDone, markedAt, onSheet, removeDone, tap, whoDid, WHO, writeDone, type HomeTask, type Who } from "./home";
import { HomePaper } from "./HomePaper";
import type { Chosen } from "../parts/onDay";
import { useHome } from "./useHome";
import { WhoBox } from "./WhoBox";

/** One list of tasks, tracked in the app or on paper. On the phone a tap marks one as done on
 * this day, with a partner by whoever is chosen above the tasks; on paper a month is filled in afterwards, and only what is in the app alone has a tap. Of something to take another dose can be added at any time. */
export function HomeCard({ tools, line, day, record, onEdit, onPrint, onTrends, folding, ...sheets }: { tools?: ReactNode; line?: ReactNode; day: string; record: Chosen["record"]; onEdit: () => void; onPrint: () => void; onTrends?: () => void; folding: Folding } & Omit<ComponentProps<typeof HomePaper>, "who">) {
  const { read } = useData();
  const { list, words, us, tasks, groups, parts, done, names, initials, looks, paper, dated, settings } = useHome();
  const { failed, change } = useChanges();
  const [who, setWho] = useState<Who>("me");
  const offered = tasks.filter((task) => !task.archived && !task.paperOnly);
  /** Those with a tap on this day: all of them, or on paper those that are only in the app. */
  const tapped = offered.filter((task) => !paper || task.appOnly);
  const byId = (id: string) => offered.find((task) => task.id === id)!;
  const sheet = (task: HomeTask) => onSheet(done, task, day);
  const that = (task: HomeTask) => {
    const paper = sheet(task);
    return done.filter((one) => one === paper || (one.taskId === task.id && one.covers === "day" && one.date === day));
  };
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
  const unplanned = day === sheets.today ? "Not today" : "Not planned";
  /** What stands before the box with the days: the hour it was marked on this day, or the week or month of a sheet, which doesn't say on which day. */
  const since = (task: HomeTask) => {
    if (off(task)) return unplanned;
    if (dated && !sheet(task) && that(task).length) return markedAt(that(task));
    const one = sheet(task) ?? waited(task);
    return one && one.covers !== "day" && writeDone(one, day);
  };
  /** How long ago it was done last, when the day is known. */
  const [dates, setDates] = useState(false);
  const ago = (task: HomeTask) => {
    const last = off(task) ? undefined : (sheet(task) ?? waited(task));
    const date = dated && !sheet(task) && that(task).length ? day : last?.covers === "day" && last.date;
    return date && <Ago date={date} day={day} today={sheets.today} late={late(task)} dates={dates} onTurn={() => setDates(!dates)} />;
  };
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
    return [task.name, off(task) && unplanned.toLowerCase(), last && `last ${last}`, late(task) && "late"].filter(Boolean).join(", ");
  };
  const about = (task: HomeTask) => (dated && markedAt(that(task)) ? `at ${markedAt(that(task))}` : undefined);

  /** Who did it on this day, once for each time. */
  const byOf = (task: HomeTask) => that(task).flatMap((one) => Array<Who>(Math.max(1, one.amount)).fill(one.who));
  const give = (task: HomeTask, by: Who) => change(async () => tap(doneFrom(await read("home_task_entries"), us), task, day, by, us, settings.started));
  const canGive = (task: HomeTask, by: Who) => tap(done, task, day, by, us, settings.started).length > 0;
  /** The task that whoever is chosen can't change, because the other did it. A window shows who did, and offers only what changes it. */
  const [giving, setGiving] = useState<HomeTask | null>(null);
  const pick = (task: HomeTask) => {
    if (sheet(task)) return setAsked(task);
    const by = us.partner ? who : "me";
    if (!canGive(task, by)) return setGiving(task);
    const go = () => void give(task, by);
    if (that(task).length) go();
    else record(go, off(task) ? task.name : undefined);
  };

  /** Whether the window for another dose is open. What was filled in from paper for longer than a day has no dose of its own. */
  const [adding, setAdding] = useState(false);
  const another = list === "supplements" ? tapped.filter((task) => !sheet(task)) : [];
  const add = (task: HomeTask) => {
    setAdding(false);
    record(() => void change(async () => [addDone(task.id, "me", day, "day", 1, us)]));
  };

  const countOn = (task: HomeTask) => (sheet(task) ? { n: 1, most: 1 } : { ...countOf(done, task, day, settings.started), over: list === "supplements" });
  const rows = (some: HomeTask[], more: Pick<ComponentProps<typeof Things>, "heading" | "label" | "keep">) => (
    <Things
      small
      {...more}
      words={some.map((task) => task.id)}
      chosen={some.filter((task) => that(task).length > 0).map((task) => task.id)}
      name={(id) => byId(id).name}
      says={(id) => says(byId(id))}
      about={(id) => about(byId(id))}
      icon={(id) => <Picture icon={byId(id).icon ?? null} name={byId(id).name} />}
      tone={(id) => (us.partner ? `c-${looks[whoDid(that(byId(id)))!]}` : "")}
      last={(id) => since(byId(id))}
      late={(id) => late(byId(id))}
      ago={(id) => ago(byId(id))}
      count={(id) => countOn(byId(id))}
      onPick={(id) => pick(byId(id))}
    />
  );

  return (
    <Card
      title={words.title}
      icon={<Icon name={list} />}
      tone={list}
      onEdit={onEdit}
      onTrends={onTrends}
      {...folding}
      tools={
        <>
          {another.length > 0 && (
            <button className="icon" aria-label="Add a dose" onClick={() => setAdding(true)}>
              <Icon name="plus" />
            </button>
          )}
          {tools}
          {us.partner && offered.length > 0 && <WhoBox names={names} initials={initials} who={who} onPick={setWho} />}
          {paper && (
            <button className="icon" aria-label="Print the sheets" onClick={onPrint}>
              <Icon name="print" />
            </button>
          )}
        </>
      }
    >
      {line}
      {failed && <NotSaved />}
      {offered.length === 0 && <AddRow name={`Add your ${words.many}`} onClick={onEdit} />}
      {paper && offered.some((task) => !task.appOnly) && <HomePaper {...sheets} who={who} />}
      {paper && tapped.length > 0 && (
        <Section heading="Only in the app" keep={`${list} app`}>
          {rows(groups(tapped).flatMap((group) => group.tasks), { label: "Only in the app" })}
        </Section>
      )}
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
        groups(offered).map((group) => (
          <Section key={group.name} heading={group.name} closed={!group.open} keep={`${list} ${group.name}`}>
            {parts(group.tasks).map((part, _, { length }) => (
              <Fragment key={part.name}>{rows(part.tasks, { heading: length > 1 ? part.name : undefined, label: length > 1 ? part.name : group.name, keep: `${list} ${group.name} ${part.name}` })}</Fragment>
            ))}
          </Section>
        ))}
      {adding && (
        <Sheet title="Add a dose" icon={null} tone={list} onClose={() => setAdding(false)}>
          <Things label="Add a dose" words={groups(another).flatMap((group) => group.tasks).map((task) => task.id)} chosen={another.filter((task) => that(task).length > 0).map((task) => task.id)} name={(id) => byId(id).name} icon={(id) => <Picture icon={byId(id).icon ?? null} name={byId(id).name} />} count={(id) => countOn(byId(id))} onPick={(id) => add(byId(id))} />
        </Sheet>
      )}
      {giving && (
        <Sheet title={giving.name} icon={<Picture icon={giving.icon ?? null} name={giving.name} size={20} />} tone={list} onClose={() => setGiving(null)}>
          <Things
            label="Who did it"
            words={WHO.filter((one) => canGive(giving, one))}
            chosen={byOf(giving)}
            name={(one) => names[one as Who]}
            icon={(one) => initials[one as Who]}
            tone={(one) => `c-${looks[one as Who]}`}
            count={(one) => ({ n: byOf(giving).filter((by) => by === one).length, most: countOf(done, giving, day, settings.started).room })}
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
