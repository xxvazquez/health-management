"use client";

import { useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { ConfirmUnused } from "../parts/ConfirmUnused";
import { EditList } from "../parts/EditList";
import { Row, Tile } from "../parts/Row";
import { Toggle } from "../parts/Toggle";
import { OnBand, Section } from "../parts/Section";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Sheet, Tools } from "../parts/Sheet";
import { useChanges } from "../parts/useSaving";
import { useSort } from "../parts/useSort";
import { useAdding } from "../parts/useWord";
import { addTask, changeTask, inGroups, nameTaken, orderTasks, tasksFrom, type HomeTask } from "./home";
import { Picture } from "../parts/pictures";
import { OldHabits } from "./OldHabits";
import { TaskSheet } from "./TaskSheet";
import { keepUnsaved, unsavedIn } from "./unsaved";
import { useHome } from "./useHome";

/** The tasks of one frequency, with a sort of their own. */
function Group({ name, tasks, onOrder, children }: { name: string; tasks: HomeTask[]; onOrder: (ids: string[]) => void; children: ReactNode }) {
  const sort = useSort(tasks.map((task) => ({ key: task.id, name: task.name })), onOrder);
  return (
    <Section
      label={name}
      heading={name}
      end={
        <OnBand>
          {sort.back}
          {sort.button}
        </OnBand>
      }
    >
      {children}
    </Section>
  );
}

/** Where the tasks of a list are tracked, which there are, in what order, and new ones. A tap on one opens it. */
export function HomeEdit({ onClose }: { onClose: () => void }) {
  const { read, owner } = useData();
  const { failed, change } = useChanges();
  const { list: which, words, tasks, done, used, paper, set } = useHome();
  const [unsaved, setUnsaved] = useState(() => unsavedIn(owner, which, tasks));
  const [opened, setOpened] = useState<HomeTask | null>(() => tasks.find(({ id }) => id === unsaved?.id) ?? null);
  const { adding, field, toggle, close } = useAdding(unsaved !== null && !unsaved.id);
  const [deleting, setDeleting] = useState<HomeTask | null>(null);
  const stored = async () => tasksFrom(await read("home_tasks"), which);
  const order = (ids: string[]) => change(async () => orderTasks(await stored(), ids));
  const list = (label: string | undefined, some: HomeTask[], movable: boolean) => (
    <EditList
      label={label}
      items={some.map((task) => ({
        key: task.id,
        name: task.name,
        on: !task.archived,
        icon: <Picture icon={task.icon ?? null} name={task.name} size={20} />,
        onOpen: () => setOpened(task),
        onDelete: task.archived && !used.has(task.id) ? () => setDeleting(task) : undefined,
      }))}
      onArchive={(id, archived) => void change(async () => [{ table: "home_tasks", edit: { id, is_archived: archived } }])}
      onOrder={movable ? order : undefined}
    />
  );
  const archived = tasks.filter((task) => task.archived);
  const task = opened ?? undefined;
  const leave = () => {
    keepUnsaved(owner, null);
    setUnsaved(null);
    setOpened(null);
    close();
  };
  return (
    <>
      <Sheet
        title={`Edit ${words.title.toLowerCase()}`}
        tone={which}
        icon={null}
        onClose={onClose}
        left={
          <Tools>
            <button aria-label={`Add a ${words.one}`} aria-expanded={adding} onClick={toggle}>
              <Icon name="plus" />
            </button>
          </Tools>
        }
      >
        {failed && <NotSaved />}
        {tasks.length === 0 && <Quiet>No {words.many} yet. Add one with +.</Quiet>}
        {tasks.length > 0 && (
          <Row
            picture={<Tile icon="print" />}
            name="Track on paper"
            end={<Toggle says="Track on paper" on={paper} onTurn={(on) => void change(async () => [await set(() => ({ tracking: on ? "paper" : "phone" }))])} />}
          />
        )}
        {[...inGroups(tasks.filter((one) => !one.archived && !one.paperOnly)), { name: "Only on paper", tasks: tasks.filter((one) => !one.archived && one.paperOnly) }].filter((group) => group.tasks.length > 0).map((group) => (
          <Group key={group.name} name={group.name} tasks={group.tasks} onOrder={(ids) => void order(ids)}>
            {list(group.name, group.tasks, true)}
          </Group>
        ))}
        {archived.length > 0 && list(undefined, archived, false)}
        {which === "routines" && <OldHabits />}
      </Sheet>
      {(opened || adding) && (
        <TaskSheet
          key={task?.id}
          task={task}
          unsaved={unsaved?.words}
          field={field}
          tasks={tasks}
          done={done}
          taken={(name, repeat) => nameTaken(tasks, name, repeat, task?.id)}
          onDelete={task && !used.has(task.id) ? () => (leave(), setDeleting(task)) : undefined}
          onSave={async (given) => {
            const saved = await change(async () => [task ? changeTask(task.id, given) : addTask(await stored(), given, which)]);
            if (saved) leave();
            return saved;
          }}
          onClose={leave}
        />
      )}
      <ConfirmUnused thing={deleting} onDelete={(id) => void change(async () => [{ table: "home_tasks", remove: { id } }])} onDone={() => setDeleting(null)} />
    </>
  );
}
