"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { Boxes } from "../parts/Boxes";
import { Word } from "../parts/Button";
import { Card } from "../parts/Card";
import { Icon } from "../parts/icons";
import { NotSaved } from "../parts/NotSaved";
import { Row, Tile } from "../parts/Row";
import { Slim } from "../parts/Slim";
import { useChanges } from "../parts/useSaving";
import { write } from "../time";
import { coversOf, doneFrom, inGroups, isDaily, mostADay, startOf, tap, times, track, whoDid, within, type HomeTask, type Who } from "./home";
import { Picture } from "./pictures";
import { useHome } from "./useHome";
import { WhoBoxes } from "./WhoBoxes";

const PLACES = { phone: "In the app", paper: "On paper" };
const places = Object.keys(PLACES) as (keyof typeof PLACES)[];

/** The home tasks two people share, tracked in the app or on paper. On the phone a tap marks one as done on
 * this day by whoever is chosen; on paper they are filled in afterwards. */
export function HomeCard({ day, today, onEdit, onPrint, onFill }: { day: string; today: string; onEdit: () => void; onPrint: () => void; onFill: () => void }) {
  const { owner, read } = useData();
  const { tasks, done, names, paper, settings } = useHome();
  const { failed, change } = useChanges();
  const [who, setWho] = useState<Who>("me");
  const [opened, setOpened] = useState<string[]>(["Daily"]);
  const offered = tasks.filter((task) => !task.archived);
  const byId = (id: string) => offered.find((task) => task.id === id)!;
  const that = (task: HomeTask) => done.filter((one) => one.taskId === task.id && one.covers === "day" && one.date === day);
  const started = settings.started ?? today;

  /** When one that isn't for every day was already done in this week, month or season. */
  const earlier = (task: HomeTask) => {
    if (isDaily(task) || that(task).length) return null;
    const covers = coversOf(task);
    const last = within(done, task, covers, startOf(covers, day, started)).sort((a, b) => (a.date < b.date ? -1 : 1)).at(-1);
    if (!last) return null;
    return last.covers === "day" ? write(last.date, covers === "week" ? { weekday: "short" } : { day: "numeric", month: "short" }) : "Done";
  };
  const says = (task: HomeTask) => {
    const by = whoDid(that(task));
    return by ? `${task.name}, done by ${by === "me" ? "you" : names[by]}` : task.name;
  };

  return (
    <Card
      title="Home tasks"
      icon={<Icon name="home" />}
      tone="home"
      onEdit={onEdit}
      tools={
        <button className="icon" aria-label="Print the sheets" onClick={onPrint}>
          <Icon name="print" />
        </button>
      }
    >
      {failed && <NotSaved />}
      {offered.length === 0 ? (
        <Word onClick={onEdit}>Add your home tasks</Word>
      ) : (
        <div className="slims">
          <Slim label="Tracked" words={places} chosen={paper ? "paper" : "phone"} name={(place) => PLACES[place]} icon={(place) => <Icon name={place === "paper" ? "onPaper" : "onPhone"} />} onPick={(place) => void change(async () => [track((await read("user_preferences"))[0], place === "paper")])} />
          {!paper && <WhoBoxes names={names} who={who} onPick={setWho} />}
        </div>
      )}
      {offered.length > 0 && paper && <Row picture={<Tile icon="calendar" />} name="Fill in from paper" end={<Icon name="next" size={16} />} onClick={onFill} />}
      {!paper && (
        <>
          {inGroups(offered).map((group) => (
            <Boxes
              key={group.name}
              heading={group.name}
              words={group.tasks.map((task) => task.id)}
              chosen={group.tasks.filter((task) => that(task).length > 0).map((task) => task.id)}
              fold={{ open: opened.includes(group.name), onToggle: () => setOpened((now) => (now.includes(group.name) ? now.filter((name) => name !== group.name) : [...now, group.name])) }}
              name={(id) => byId(id).name}
              says={(id) => says(byId(id))}
              icon={(id) => <Picture icon={byId(id).icon ?? null} name={byId(id).name} />}
              tone={(id) => `c-${whoDid(that(byId(id)))}`}
              note={(id) => earlier(byId(id))}
              count={(id) => (mostADay(byId(id)) > 1 ? times(that(byId(id))) : null)}
              onPick={(id) => void change(async () => tap(doneFrom(await read("home_task_entries"), owner), byId(id), day, who, owner))}
            />
          ))}
        </>
      )}
    </Card>
  );
}
