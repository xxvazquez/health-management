"use client";

import { Fragment, useState } from "react";
import { useData } from "@/data/DataProvider";
import { Word } from "../parts/Button";
import { Heading, useFolds } from "../parts/Heading";
import { Icon } from "../parts/icons";
import { Month } from "../parts/Month";
import { NotSaved } from "../parts/NotSaved";
import { Line } from "../parts/Row";
import { Confirm, Sheet, useBackCloses } from "../parts/Sheet";
import { useInTurn } from "../parts/useSaving";
import { addDays, dateOfMonth, monthDays, write } from "../time";
import { Circles } from "./Circles";
import { addDone, after, coversOf, doneFrom, inGroups, plannedOn, startOf, times, whoDid, within, type HomeTask, type Who } from "./home";
import { Picture } from "../parts/pictures";
import { circlesOf } from "./sheets";
import { useHome } from "./useHome";
import { WhoBoxes } from "./WhoBoxes";

type Mark = { task: HomeTask; date: string; who: Who; amount: number };
const keyOf = (task: HomeTask, date: string) => `${task.id} ${date}`;

/** A month of the paper sheets. A tap on the box of a task marks all its
 * circles, and after the last time it is planned another takes them away. Its name opens them, to take out the
 * ones without a sticker; a finger slides over several. Only what was marked is recorded, and not before Save. */
export function HomePaper({ today, onClose }: { today: string; onClose: () => void }) {
  const { owner, read, save } = useData();
  const { tasks, done, names, settings } = useHome();
  const { failed, inTurn } = useInTurn();
  const foldOf = useFolds();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [who, setWho] = useState<Who>("me");
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [opened, setOpened] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const count = Object.keys(marks).length;
  const leave = () => {
    if (count && !leaving) setLeaving(true);
    else onClose();
    return !count || leaving;
  };
  useBackCloses(true, leave);

  const started = settings.started ?? today;
  const { days, lead } = monthDays(month);
  /** The first day of every circle of this task that begins in the month. */
  const circles = (task: HomeTask) => {
    const covers = coversOf(task);
    if (covers === "day") return days;
    if (covers === "quarter") return [startOf(covers, days[0], started)];
    return days.filter((day) => startOf(covers, day, started) === day);
  };
  const there = (task: HomeTask, date: string) => within(done, task, coversOf(task), date);
  const recorded = (task: HomeTask, date: string) => whoDid(there(task, date));
  const open = (task: HomeTask, date: string) => date <= today && !recorded(task, date) && (coversOf(task) !== "day" || plannedOn(task, date));

  const put = (task: HomeTask, dates: string[], amount: number, keepWho = false) =>
    setMarks((now) => {
      const next = { ...now };
      for (const date of dates) {
        if (amount > 0) next[keyOf(task, date)] = { task, date, who: (keepWho && now[keyOf(task, date)]?.who) || who, amount };
        else delete next[keyOf(task, date)];
      }
      return next;
    });

  const [saving, setSaving] = useState(false);
  const finish = async () => {
    if (saving) return;
    setSaving(true);
    const saved = await inTurn(async () => {
      const stored = doneFrom(await read("home_task_entries"), owner);
      const free = Object.values(marks).filter(({ task, date }) => !within(stored, task, coversOf(task), date).length);
      await save(free.map(({ task, date, who: by, amount }) => addDone(task.id, by, date, coversOf(task), amount, owner)));
      return true;
    });
    if (saved) setMarks({});
    setSaving(false);
  };

  const label = (task: HomeTask, date: string) => {
    const covers = coversOf(task);
    if (covers === "day") return dateOfMonth(date);
    if (covers === "week") return write(date, { day: "numeric", month: "short" });
    return write(date, { month: "short" });
  };
  const spoken = (task: HomeTask, date: string) => {
    const covers = coversOf(task);
    const from = write(date, { day: "numeric", month: "long" });
    return covers === "day" ? from : `${covers === "quarter" ? "season" : covers} from ${from} to ${write(addDays(after(covers, date), -1), { day: "numeric", month: "long" })}`;
  };

  const row = (task: HomeTask) => {
    const all = circles(task);
    const own = all.filter((date) => marks[keyOf(task, date)] || recorded(task, date)).length;
    const free = all.filter((date) => open(task, date));
    const markOf = (date: string) => marks[keyOf(task, date)];
    const empty = free.filter((date) => !markOf(date));
    /** Everyone who did it, once every circle up to today is filled in. */
    const by = empty.length ? [] : [...new Set(all.map((date) => markOf(date)?.who ?? recorded(task, date)))].filter((one) => one !== null);
    /** Fills in what is empty, then adds the second time, then takes away what was marked. */
    const pickAll = () => {
      const least = Math.min(...free.map((date) => markOf(date)?.amount ?? 0));
      if (empty.length) put(task, empty, 1);
      else put(task, free, least < circlesOf(task) ? least + 1 : 0, true);
    };
    return (
      <Fragment key={task.id}>
        <Line>
          <button className="all" aria-label={`All of ${task.name}`} aria-pressed={by.length > 0} disabled={!free.length} onClick={pickAll}>
            <span className={by.length ? `tile on c-${by.length > 1 ? "both" : by[0]}` : "tile"}>
              <Picture icon={task.icon ?? null} name={task.name} size={20} />
            </span>
          </button>
          <button className="open" aria-expanded={opened === task.id} onClick={() => setOpened(opened === task.id ? null : task.id)}>
            {task.name}
            <span className="many">
              {own > 0 && `${own} ${coversOf(task) === "quarter" ? "season" : coversOf(task)}${own > 1 ? "s" : ""}`}
              <Icon name="next" size={16} />
            </span>
          </button>
        </Line>
        {opened === task.id && (
          <Circles
            label={task.name}
            most={circlesOf(task)}
            who={who}
            lead={coversOf(task) === "day" ? lead : undefined}
            circles={all.map((date) => {
              const mark = marks[keyOf(task, date)];
              return { date, label: label(task, date), says: spoken(task, date), by: mark?.who ?? recorded(task, date), amount: mark?.amount ?? times(there(task, date)), free: open(task, date) };
            })}
            onPut={(date, amount) => put(task, [date], amount)}
          />
        )}
      </Fragment>
    );
  };

  return (
    <>
      <Sheet
        title="From paper"
        icon={<Icon name="onPaper" />}
        tone="home"
        onClose={leave}
        left={count > 0 ? <Word onClick={leave}>Cancel</Word> : undefined}
        right={count > 0 ? <Word disabled={saving} onClick={() => void finish()}>Save</Word> : undefined}
      >
        {failed && <NotSaved />}
        <div className="month-who">
          <Month short month={month} last={today.slice(0, 7)} onPick={(next) => (setMonth(next), setOpened(null))} />
          <WhoBoxes names={names} who={who} onPick={setWho} />
        </div>
        {inGroups(tasks.filter((task) => !task.archived)).map((group) => {
          const some = group.tasks.filter((task) => circles(task).length);
          return (
            some.length > 0 && (
              <section key={group.name}>
                <Heading fold={foldOf(group.name)}>{group.name}</Heading>
                {foldOf(group.name).open && some.map(row)}
              </section>
            )
          );
        })}
      </Sheet>
      {leaving && <Confirm question="Leave without saving?" note="What you marked will be lost." action="Leave" onYes={onClose} onNo={() => setLeaving(false)} />}
    </>
  );
}
