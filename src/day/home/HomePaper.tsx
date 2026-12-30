"use client";

import { Fragment, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Change } from "@/data/store";
import { Section } from "../parts/Section";
import { Icon } from "../parts/icons";
import { NotSaved } from "../parts/NotSaved";
import { Line, When } from "../parts/Row";
import { Confirm } from "../parts/Sheet";
import { useChanges } from "../parts/useSaving";
import { addDays, dateOfMonth, dayAndMonth, monthDays, write } from "../time";
import { Circles } from "./Circles";
import { addDone, after, coversOf, doneFrom, give, inGroups, nextOf, plannedOn, removeDone, startOf, together, WHO, whoDid, whoOf, within, type Done, type HomeTask, type Who } from "./home";
import { Picture } from "../parts/pictures";
import { circlesOf, isOn } from "./sheets";
import { useHome } from "./useHome";

const keyOf = (task: HomeTask, date: string) => `${task.id} ${date}`;
/** What was filled in here since the app was opened, by circle: its own records, and what was there before. */
export type Filled = Map<string, { ids: Set<string>; before: Done[] }>;

/** The month of the chosen day, as on the paper sheets. A tap on the box of a task marks all its
 * circles, and after the last time it is planned another takes them away. Its name opens them, to take out the
 * ones without a sticker; a finger slides over several. Every tap is saved, and only what was marked is recorded.
 * A second tap takes away only what was `filled` in here. What was recorded before stays, unless Both is given to a circle that one person had, or a tap on it is confirmed. */
export function HomePaper({ today, day, who, filled }: { today: string; day: string; who: Who; filled: Filled }) {
  const month = day.slice(0, 7);
  const { read } = useData();
  const { failed, change } = useChanges();
  const { us } = useHome();
  /** One recorded before, for which a tap asks whether to take it away. */
  const [asked, setAsked] = useState<{ task: HomeTask; date: string } | null>(null);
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
  /** Who had it before anything was filled in here. */
  const recorded = (task: HomeTask, date: string) => whoDid(filled.get(keyOf(task, date))?.before ?? there(task, date));
  const byOf = (task: HomeTask, date: string) => there(task, date).flatMap((one) => Array<Who>(one.amount).fill(one.who));
  const open = (task: HomeTask, date: string) => date <= today && !recorded(task, date) && (coversOf(task) !== "day" || !isOn(task, date) || plannedOn(task, date));
  /** Crossed out on paper: only marked by a tap of its own, for a task done outside its turn. */
  const off = (task: HomeTask, date: string) => !isOn(task, date) && !byOf(task, date).length;

  /** Whether Both can take the place of the one person it was recorded for. */
  const shareable = (task: HomeTask, date: string) => who === "both" && ["me", "partner"].includes(recorded(task, date) ?? "");

  const put = (task: HomeTask, dates: string[], amount: number) =>
    change(async () => {
      const stored = doneFrom(await read("home_task_entries"), us);
      return dates.flatMap((date) => {
        const key = keyOf(task, date);
        const now = within(stored, task, coversOf(task), date);
        const own = now.filter((one) => filled.get(key)?.ids.has(one.id));
        const mine = own.length > 0 && filled.get(key);
        const add = (one: Who, times: number) => addDone(task.id, one, date, coversOf(task), times, us);
        const keep = (changes: Change[], before: Done[]) => {
          filled.set(key, { before, ids: new Set(changes.flatMap((one) => ("row" in one && one.row ? [String(one.row.id)] : []))) });
          return changes;
        };
        if (!mine && now.length) return who === "both" && whoDid(now) !== "both" ? keep(together(now, us), now) : [];
        // Marked meanwhile on another phone.
        if (own.length < now.length) return [];
        // Another tap on one that was recorded gives it back as it was.
        if (mine && mine.before.length) {
          filled.delete(key);
          return [...own.map(removeDone), ...mine.before.map((one) => add(one.who, one.amount))];
        }
        const by = give(own.flatMap((one) => Array<Who>(one.amount).fill(one.who)), who, circlesOf(task), amount);
        const added = keep(WHO.filter((one) => by.includes(one)).map((one) => add(one, by.filter((other) => other === one).length)), []);
        if (!by.length) filled.delete(key);
        return [...own.map(removeDone), ...added];
      });
    });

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
            circles={all.map((date) => ({ date, label: label(task, date), says: spoken(task, date), by: byOf(task, date), off: off(task, date), free: open(task, date) || shareable(task, date), asks: !open(task, date) && !shareable(task, date) && byOf(task, date).length > 0 }))}
            onPut={(date, amount) => void put(task, [date], amount)}
            onAsk={(date) => setAsked({ task, date })}
          />
        )}
      </Fragment>
    );
  };

  return (
    <>
      {failed && <NotSaved />}
      {inGroups(tasks.filter((task) => !task.archived && !task.paperOnly && circles(task).length)).map((group) => (
        <Section key={group.name} heading={group.name} closed={!group.open} keep={`${list} ${group.name}`}>
          {group.tasks.map(row)}
        </Section>
      ))}
      {asked && (
        <Confirm
          question="Take it away?"
          note={`${asked.task.name}, ${spoken(asked.task, asked.date)}, was recorded before.`}
          action="Take away"
          onYes={() => {
            const { task, date } = asked;
            void change(async () => within(doneFrom(await read("home_task_entries"), us), task, coversOf(task), date).map(removeDone));
            setAsked(null);
          }}
          onNo={() => setAsked(null)}
        />
      )}
    </>
  );
}
