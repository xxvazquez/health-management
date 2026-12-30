"use client";

import { Fragment, useState, type Dispatch, type SetStateAction } from "react";
import { useData } from "@/data/DataProvider";
import { Word } from "../parts/Button";
import { Section } from "../parts/Section";
import { Icon } from "../parts/icons";
import { NotSaved } from "../parts/NotSaved";
import { Line, When } from "../parts/Row";
import { useBackCloses } from "../parts/back";
import { Confirm } from "../parts/Sheet";
import { useInTurn } from "../parts/useSaving";
import { addDays, dateOfMonth, dayAndMonth, monthDays, monthName, write } from "../time";
import { Circles } from "./Circles";
import { addDone, after, coversOf, doneFrom, give, inGroups, nextOf, plannedOn, startOf, together, WHO, whoDid, whoOf, within, type HomeTask, type Who } from "./home";
import { Picture } from "../parts/pictures";
import { circlesOf, isOn } from "./sheets";
import { useHome } from "./useHome";

/** Who did it, with one for each time. */
export type Marks = Record<string, { task: HomeTask; date: string; by: Who[] }>;
const keyOf = (task: HomeTask, date: string) => `${task.id} ${date}`;

/** What was marked from paper and isn't saved yet: `words` to save or clear it, only while there is something, and `asks`, what is said and asked about it. */
export function useUnsaved(marks: Marks, setMarks: Dispatch<SetStateAction<Marks>>) {
  const { read, save } = useData();
  const { us } = useHome();
  const { failed, inTurn } = useInTurn();
  const [clearing, setClearing] = useState(false);
  const some = Object.keys(marks).length > 0;
  useBackCloses(some, () => setClearing(true));
  const [saving, setSaving] = useState(false);
  const finish = async () => {
    if (saving) return;
    setSaving(true);
    const saved = await inTurn(async () => {
      const stored = doneFrom(await read("home_task_entries"), us);
      await save(
        Object.values(marks).flatMap(({ task, date, by }) => {
          const before = within(stored, task, coversOf(task), date);
          if (before.length) return whoOf(by) === "both" && whoDid(before) !== "both" ? together(before, us) : [];
          return WHO.flatMap((one) => {
            const amount = by.filter((other) => other === one).length;
            return amount ? [addDone(task.id, one, date, coversOf(task), amount, us)] : [];
          });
        }),
      );
      return true;
    });
    if (saved) setMarks({});
    setSaving(false);
  };
  return {
    words: some && (
      <>
        <Word disabled={saving} onClick={() => setClearing(true)}>Cancel</Word>
        <Word disabled={saving} onClick={() => void finish()}>Save</Word>
      </>
    ),
    asks: (
      <>
        {failed && <NotSaved />}
        {clearing && (
          <Confirm
            question="Clear what you marked?"
            note="Nothing of it is saved yet."
            action="Clear"
            refuse="Keep editing"
            onYes={() => {
              setMarks({});
              setClearing(false);
            }}
            onNo={() => setClearing(false)}
          />
        )}
      </>
    ),
  };
}

/** A month of the paper sheets. A tap on the box of a task marks all its
 * circles, and after the last time it is planned another takes them away. Its name opens them, to take out the
 * ones without a sticker; a finger slides over several. Only what was marked is recorded, and not before Save (`useUnsaved`).
 * What was recorded before stays, unless Both is given to a circle that one person had.
 * The marks are kept by whoever shows this, so that they outlast it. Months that hold some but aren't shown are named, because Save takes them too. */
export function HomePaper({ today, month, who, marks, onMark: setMarks, onMonth }: { today: string; month: string; onMonth: (month: string) => void; who: Who; marks: Marks; onMark: Dispatch<SetStateAction<Marks>> }) {
  const { list, tasks, done, settings, looks } = useHome();
  const [opened, setOpened] = useState<string | null>(null);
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
  const byOf = (task: HomeTask, date: string) => marks[keyOf(task, date)]?.by ?? there(task, date).flatMap((one) => Array<Who>(one.amount).fill(one.who));
  const open = (task: HomeTask, date: string) => date <= today && !recorded(task, date) && (coversOf(task) !== "day" || !isOn(task, date) || plannedOn(task, date));
  /** Crossed out on paper: only marked by a tap of its own, for a task done outside its turn. */
  const off = (task: HomeTask, date: string) => !isOn(task, date) && !byOf(task, date).length;

  /** Whether Both can take the place of the one person it was recorded for. */
  const shareable = (task: HomeTask, date: string) => who === "both" && ["me", "partner"].includes(recorded(task, date) ?? "");

  const put = (task: HomeTask, dates: string[], amount: number) =>
    setMarks((now) => {
      const next = { ...now };
      for (const date of dates) {
        const key = keyOf(task, date);
        const by = give(byOf(task, date), who, circlesOf(task), amount);
        // Another tap on one that was recorded gives it back as it was.
        if (!by.length || (recorded(task, date) && now[key])) delete next[key];
        else next[key] = { task, date, by };
      }
      return next;
    });

  /** The other months with marks in them. One of a season may begin in a month before this one and still be shown. */
  const elsewhere = [...new Set(Object.values(marks).filter(({ task, date }) => !circles(task).includes(date)).map(({ date }) => date.slice(0, 7)))].sort();

  const label = (task: HomeTask, date: string) => {
    const covers = coversOf(task);
    if (covers === "day") return dateOfMonth(date);
    if (covers === "week") return dayAndMonth(date);
    return write(date, { month: "short" });
  };
  const spoken = (task: HomeTask, date: string) => {
    const covers = coversOf(task);
    const from = dayAndMonth(date);
    return covers === "day" ? from : `${covers === "quarter" ? "season" : covers} from ${from} to ${dayAndMonth(addDays(after(covers, date), -1))}`;
  };

  const row = (task: HomeTask) => {
    const all = circles(task);
    const own = all.filter((date) => byOf(task, date).length).length;
    const free = all.filter((date) => open(task, date) && isOn(task, date));
    const empty = free.filter((date) => !byOf(task, date).length);
    /** Everyone who did it, once every circle up to today is filled in. */
    const by = empty.length ? [] : all.flatMap((date) => byOf(task, date));
    /** Fills in what is empty, then adds the second time, then takes away what was marked for the one chosen. */
    const pickAll = () => {
      if (empty.length) return put(task, empty, 1);
      const nexts = free.map((date) => ({ date, next: nextOf(byOf(task, date), who, circlesOf(task)) }));
      const more = nexts.filter(({ next }) => next > 0);
      if (!more.length) return put(task, free, 0);
      for (const { date, next } of more) put(task, [date], next);
    };
    return (
      <Fragment key={task.id}>
        <Line>
          <button className="all" aria-label={`All of ${task.name}`} aria-pressed={by.length > 0} disabled={!free.length} onClick={pickAll}>
            <span className={by.length ? `tile on c-${looks[whoOf(by)!]}` : "tile"}>
              <Picture icon={task.icon ?? null} name={task.name} size={20} />
            </span>
          </button>
          <button className="open" aria-expanded={opened === keyOf(task, month)} onClick={() => setOpened(opened === keyOf(task, month) ? null : keyOf(task, month))}>
            {task.name}
            <When>
              {own > 0 && `${own} ${coversOf(task) === "quarter" ? "season" : coversOf(task)}${own > 1 ? "s" : ""}`}
              <Icon name="next" size={16} />
            </When>
          </button>
        </Line>
        {opened === keyOf(task, month) && (
          <Circles
            label={task.name}
            most={circlesOf(task)}
            who={who}
            looks={looks}
            lead={coversOf(task) === "day" ? lead : undefined}
            circles={all.map((date) => ({ date, label: label(task, date), says: spoken(task, date), by: byOf(task, date), off: off(task, date), free: open(task, date) || shareable(task, date) }))}
            onPut={(date, amount) => put(task, [date], amount)}
          />
        )}
      </Fragment>
    );
  };

  return (
    <>
      {elsewhere.length > 0 && (
        <p className="elsewhere">
          Also not saved yet:
          {elsewhere.map((one) => (
            <Word key={one} onClick={() => onMonth(one)}>{monthName(one)}</Word>
          ))}
        </p>
      )}
      {inGroups(tasks.filter((task) => !task.archived && !task.paperOnly && circles(task).length)).map((group) => (
        <Section key={group.name} heading={group.name} closed={!group.open} keep={`${list} ${group.name}`}>
          {group.tasks.map(row)}
        </Section>
      ))}
    </>
  );
}
