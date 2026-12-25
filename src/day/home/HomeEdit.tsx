"use client";

import { useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { ConfirmUnused } from "../parts/ConfirmUnused";
import { EditList } from "../parts/EditList";
import { Field, Fields } from "../parts/Fields";
import { OnBand, Section } from "../parts/Section";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Sheet, Tools, useBackCloses } from "../parts/Sheet";
import { useChanges } from "../parts/useSaving";
import { useSort } from "../parts/useSort";
import { addTask, changeTask, inGroups, nameTaken, orderTasks, setHome, tasksFrom, type HomeTask } from "./home";
import { Picture } from "../parts/pictures";
import { TaskSheet } from "./TaskSheet";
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

const PLACES = { phone: "In the app", paper: "On paper" };

/** Where the home tasks are tracked, which there are, in what order, and new ones. A tap on one opens it. */
export function HomeEdit({ onClose }: { onClose: () => void }) {
  const { read } = useData();
  const { failed, change } = useChanges();
  const { us, tasks, done, used, paper } = useHome();
  const [opened, setOpened] = useState<HomeTask | "new" | null>(null);
  const [deleting, setDeleting] = useState<HomeTask | null>(null);
  useBackCloses(true, () => {
    const inside = opened !== null || deleting !== null;
    if (!inside) onClose();
    setOpened(null);
    setDeleting(null);
    return !inside;
  });
  const stored = async () => tasksFrom(await read("home_tasks"));
  const order = (ids: string[]) => change(async () => orderTasks(await stored(), ids));
  const list = (label: string, some: HomeTask[], movable: boolean) => (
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
  const task = opened === "new" || opened === null ? undefined : opened;
  return (
    <>
      <Sheet
        title="Edit our home"
        tone="home"
        icon={null}
        onClose={onClose}
        left={
          <Tools>
            <button aria-label="Add a home task" onClick={() => setOpened("new")}>
              <Icon name="plus" />
            </button>
          </Tools>
        }
      >
        {failed && <NotSaved />}
        {tasks.length === 0 && <Quiet>No home tasks yet. Add one with +.</Quiet>}
        {tasks.length > 0 && (
          <Fields>
            <Field label="Track">
              <select value={paper ? "paper" : "phone"} onChange={(event) => {
                const tracking = event.target.value as keyof typeof PLACES;
                void change(async () => [setHome(await read("home_settings"), us, { tracking })]);
              }}>
                {Object.entries(PLACES).map(([place, name]) => (
                  <option key={place} value={place}>{name}</option>
                ))}
              </select>
              <Icon name="choose" size={16} />
            </Field>
          </Fields>
        )}
        {inGroups(tasks.filter((one) => !one.archived)).map((group) => (
          <Group key={group.name} name={group.name} tasks={group.tasks} onOrder={(ids) => void order(ids)}>
            {list(group.name, group.tasks, true)}
          </Group>
        ))}
        {archived.length > 0 && list("In use", archived, false)}
      </Sheet>
      {opened && (
        <TaskSheet
          key={task?.id}
          task={task}
          tasks={tasks}
          done={done}
          taken={(name, repeat) => nameTaken(tasks, name, repeat, task?.id)}
          onDelete={task && !used.has(task.id) ? () => (setOpened(null), setDeleting(task)) : undefined}
          onSave={(words) => {
            void change(async () => [task ? changeTask(task.id, words) : addTask(await stored(), words)]);
            setOpened(null);
          }}
          onClose={() => setOpened(null)}
        />
      )}
      <ConfirmUnused thing={deleting} onDelete={(id) => void change(async () => [{ table: "home_tasks", remove: { id } }])} onDone={() => setDeleting(null)} />
    </>
  );
}
