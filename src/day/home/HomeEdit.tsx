"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { ConfirmUnused } from "../parts/ConfirmUnused";
import { EditList } from "../parts/EditList";
import { useGroupOrder } from "../parts/GroupOrder";
import { Row, Tile, When } from "../parts/Row";
import { Toggle } from "../parts/Toggle";
import { Section } from "../parts/Section";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Sheet, Tools } from "../parts/Sheet";
import { SortedSection } from "../parts/SortedSection";
import { useChanges, useCloseWhenGone } from "../parts/useSaving";
import { useForm } from "../parts/unsaved";
import { addTask, changeTask, nameTaken, orderTasks, tasksFrom, writeEmpty, type HomeTask, type TaskWords } from "./home";
import { Picture } from "../parts/pictures";
import { OldHabits } from "./OldHabits";
import { PagePicture, PageSheet } from "./PageSheet";
import { KINDS } from "./sheets";
import { TaskSheet } from "./TaskSheet";
import { useHome } from "./useHome";

/** Where the tasks of a list are tracked, which there are, in what order, and new ones. A tap on one opens it. */
export function HomeEdit({ onClose }: { onClose: () => void }) {
  const { read } = useData();
  const { failed, change } = useChanges();
  const { list: which, words, tasks, groups, pages, done, used, paper, set } = useHome();
  const { left, opened, setOpened, adding, field, toggle, leave } = useForm<Partial<TaskWords>, HomeTask>(which, (id) => tasks.find((task) => task.id === id));
  const [deleting, setDeleting] = useState<HomeTask | null>(null);
  /** The printed page that is open, by its key. */
  const [page, setPage] = useState<string | null>(null);
  const opening = pages.find(({ key }) => key === page);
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
  /** What stands on the card. */
  const shown = groups(tasks.filter((one) => !one.archived && !one.paperOnly));
  const grouping = useGroupOrder(which, shown.map(({ name }) => ({ key: name, name })));
  const archived = tasks.filter((task) => task.archived);
  const task = opened ?? undefined;
  useCloseWhenGone(opened !== null && !tasks.some(({ id }) => id === opened.id), leave);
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
            {grouping.button}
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
        {[...shown, { name: "Only on paper", tasks: tasks.filter((one) => !one.archived && one.paperOnly) }].filter((group) => group.tasks.length > 0).map((group) => (
          <SortedSection key={group.name} name={group.name} items={group.tasks} onOrder={(ids) => void order(ids)}>
            {list(group.name, group.tasks, true)}
          </SortedSection>
        ))}
        {paper && pages.length > 0 && (
          <Section heading="Printed pages" closed>
            {pages.map((one) => (
              <Row
                key={one.key}
                picture={<Tile icon={<PagePicture page={one} size={20} />} />}
                name={one.name}
                end={
                  <When>
                    {[KINDS[one.kind], writeEmpty(one.empty)].filter(Boolean).join(", ")}
                    <Icon name="next" size={16} />
                  </When>
                }
                onClick={() => setPage(one.key)}
              />
            ))}
          </Section>
        )}
        {archived.length > 0 && list(undefined, archived, false)}
        {which === "routines" && <OldHabits />}
      </Sheet>
      {grouping.sheet}
      {(opened || adding) && (
        <TaskSheet
          key={task?.id}
          task={task}
          unsaved={left}
          field={field}
          tasks={tasks}
          done={done}
          taken={(name, repeat) => nameTaken(tasks, name, repeat, task?.id)}
          onDelete={task && !used.has(task.id) ? () => (leave(), setDeleting(task)) : undefined}
          onSave={async (given) => {
            const saved = await change(async () => (task ? changeTask(task, given) : [addTask(await stored(), given, which)]));
            if (saved) leave();
            return saved;
          }}
          onClose={leave}
        />
      )}
      {opening && <PageSheet page={opening} onClose={() => setPage(null)} />}
      <ConfirmUnused thing={deleting} onDelete={(id) => void change(async () => [{ table: "home_tasks", remove: { id } }])} onDone={() => setDeleting(null)} />
    </>
  );
}
