"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { ConfirmUnused } from "../parts/ConfirmUnused";
import { EditList, type EditItem } from "../parts/EditList";
import { useGroupOrder } from "../parts/GroupOrder";
import { GroupSheet, type GroupWords } from "../parts/GroupSheet";
import { Row, Tile, When } from "../parts/Row";
import { Toggle } from "../parts/Toggle";
import { Section } from "../parts/Section";
import { Icon } from "../parts/icons";
import { Hint, Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Sheet, Tools } from "../parts/Sheet";
import { SortedSection } from "../parts/SortedSection";
import { useChanges, useCloseWhenGone } from "../parts/useSaving";
import { useForm } from "../parts/unsaved";
import { sameWord } from "../parts/words";
import { addTask, changeTask, moveTask, nameTaken, orderTasks, ownGroups, renameGroup, tasksFrom, writeEmpty, type HomeTask, type TaskWords } from "./home";
import { Picture } from "../parts/pictures";
import { OldHabits } from "./OldHabits";
import { PagePicture, PageSheet } from "./PageSheet";
import { TaskSheet } from "./TaskSheet";
import { useHome } from "./useHome";

const PAPER = "Only on paper";

/** Where the tasks of a list are tracked, which there are, in what order, and new ones. A tap on one opens it. */
export function HomeEdit({ onClose }: { onClose: () => void }) {
  const { read } = useData();
  const { failed, change } = useChanges();
  const { list: which, words, tasks, groups, parts, pages, done, used, paper, set } = useHome();
  const { left, opened, setOpened, adding, field, toggle, leave } = useForm<Partial<TaskWords>, HomeTask>(which, (id) => tasks.find((task) => task.id === id));
  /** The groups of one's own, by their names. */
  const own = parts(tasks.filter((task) => task.category && !task.archived)).map(({ name }) => ({ id: name, name }));
  const groupForm = useForm<GroupWords, { id: string; name: string }>(`${which} groups`, (id) => own.find((group) => group.id === id));
  const [deleting, setDeleting] = useState<HomeTask | null>(null);
  /** Why a task went back to where it was, and how often one did. */
  const [refused, setRefused] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  /** Why an archived one wasn’t brought back. */
  const [held, setHeld] = useState<string | null>(null);
  /** The printed page that is open, by its key. */
  const [page, setPage] = useState<string | null>(null);
  const opening = pages.find(({ key }) => key === page);
  const stored = async () => tasksFrom(await read("home_tasks"), which);
  const order = (ids: string[]) => change(async () => orderTasks(await stored(), ids));
  const item = (task: HomeTask): EditItem => ({
    key: task.id,
    name: task.name,
    on: !task.archived,
    icon: <Picture icon={task.icon ?? null} name={task.name} size={20} />,
    onOpen: () => setOpened(task),
    onDelete: task.archived && !used.has(task.id) ? () => setDeleting(task) : undefined,
  });
  const archive = (id: string, archived: boolean) => {
    const task = tasks.find((one) => one.id === id);
    const there = task && !archived ? nameTaken(tasks.filter((one) => one !== task), task) : null;
    setHeld(there && `${task!.name} is in ${there} already.`);
    if (!there) void change(async () => [{ table: "home_tasks", edit: { id, is_archived: archived } }]);
  };
  /** What stands on the card. */
  const shown = groups(tasks.filter((one) => !one.archived && !one.paperOnly));
  const headings = { list: which, groups: shown.map(({ name }) => ({ key: name, name })) };
  const grouping = useGroupOrder(which, which === "supplements" ? [{ name: "Groups", another: true, ...headings }] : [{ name: "How often", ...headings }, { name: "Groups", list: ownGroups(which), groups: own.map(({ name }) => ({ key: name, name })) }]);
  /** Where a task can stand: below how often it comes, and there in a group when there are several. */
  const places = new Map<string, { often: string; group?: string }>();
  const items: EditItem[] = [...shown, { name: PAPER, tasks: tasks.filter((one) => !one.archived && one.paperOnly) }]
    .filter((group) => group.tasks.length > 0)
    .flatMap((group) => {
      const inside = parts(group.tasks);
      const keep = `edit ${which} ${group.name}`;
      const key = `often ${group.name}`;
      const head = (name: string, some: HomeTask[], more: object, sorts = true) =>
        sorts ? (
          <SortedSection name={name} items={some} onOrder={(ids) => void order(ids)} {...more}>
            {null}
          </SortedSection>
        ) : (
          <Section heading={name} label={name} {...more}>
            {null}
          </Section>
        );
      places.set(key, { often: group.name });
      if (inside.length < 2) return [{ key, name: group.name, on: true, head: head(group.name, group.tasks, { keep }) }, ...group.tasks.map((task) => ({ ...item(task), under: [keep] }))];
      return [
        { key, name: group.name, on: true, head: head(group.name, [], { keep }, false) },
        ...inside.flatMap(({ name, tasks: some }) => {
          const mine = own.find((one) => one.name === name);
          const within = `${keep} ${name}`;
          places.set(`${key} ${name}`, { often: group.name, group: mine ? name : "" });
          return [
            { key: `${key} ${name}`, name, on: true, under: [keep], head: head(name, some, { keep: within, small: true, onEdit: mine && (() => groupForm.setOpened(mine)) }) },
            ...some.map((task) => ({ ...item(task), under: [keep, within] })),
          ];
        }),
      ];
    });
  /** The heading a task stands below. */
  const placeOf = (keys: string[], id: string) => keys.slice(0, keys.indexOf(id)).findLast((key) => places.has(key));
  /** Nothing stands above the first heading, or between how often and its first group. */
  const settle = (keys: string[]) => {
    const next = [...keys];
    for (let i = 0; i < next.length; i++) {
      const after = places.get(next[i + 1]);
      const before = places.get(next[i - 1]);
      if (!places.has(next[i]) && after && (i === 0 || (before && before.group === undefined && after.group !== undefined))) [next[i], next[i + 1]] = [next[i + 1], next[i]];
    }
    return next;
  };
  const move = async (keys: string[]) => {
    setRefused(null);
    const before = items.map(({ key }) => key);
    const moved = tasks.find(({ id }) => before.includes(id) && placeOf(before, id) !== placeOf(keys, id));
    const at = (id: string) => placeOf(keys, id)!;
    const below = (key: string) => keys.filter((one) => !places.has(one) && at(one) === key);
    if (!moved) return order(keys.filter((key) => !places.has(key)));
    const { often, group } = places.get(at(moved.id))!;
    const from = places.get(placeOf(before, moved.id)!)!.often;
    const changes = [often, from].includes(PAPER) && often !== from ? null : moveTask(await stored(), moved.id, often === PAPER ? groups([moved])[0].name : often, group, below(at(moved.id)));
    const twice = often !== from && shown.find(({ name }) => name === often)?.tasks.some((one) => sameWord(one.name, moved.name));
    if (!changes || twice) {
      setRefused(twice ? `${moved.name} is in ${often} already.` : often === PAPER || from === PAPER ? `${moved.name} can’t be moved there.` : `Open ${moved.name} to choose its days.`);
      setTurn((now) => now + 1);
      return;
    }
    return change(async () => changes);
  };
  const archived = tasks.filter((task) => task.archived);
  const task = opened ?? undefined;
  useCloseWhenGone(opened !== null && !tasks.some(({ id }) => id === opened.id), leave);
  useCloseWhenGone(groupForm.opened !== null && !own.some(({ id }) => id === groupForm.opened!.id), groupForm.leave);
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
        {refused && <Hint>{refused}</Hint>}
        <EditList key={turn} label={words.title} items={items} onArchive={archive} onOrder={move} settle={settle} />
        {paper && pages.length > 0 && (
          <Section heading="Printed pages" closed>
            {pages.map((one) => (
              <Row
                key={one.key}
                picture={<Tile icon={<PagePicture page={one} size={20} />} />}
                name={one.name}
                end={
                  <When>
                    {writeEmpty(one.empty)}
                    <Icon name="next" size={16} />
                  </When>
                }
                onClick={() => setPage(one.key)}
              />
            ))}
          </Section>
        )}
        {held && <Hint>{held}</Hint>}
        {archived.length > 0 && <EditList items={archived.map(item)} onArchive={archive} />}
        {which === "routines" && <OldHabits />}
      </Sheet>
      {grouping.sheet}
      {groupForm.opened && (
        <GroupSheet
          key={groupForm.opened.id}
          group={groupForm.opened}
          form={`${which} groups`}
          tone={which}
          unsaved={groupForm.left}
          names={own.map(({ name }) => name)}
          onSave={async (name) => {
            const from = groupForm.opened!.name;
            const saved = await change(async () => renameGroup(await stored(), which, (await read("user_preferences"))[0], from, name));
            if (saved) groupForm.leave();
            return saved;
          }}
          onClose={groupForm.leave}
        />
      )}
      {(opened || adding) && (
        <TaskSheet
          key={task?.id}
          task={task}
          unsaved={left}
          field={field}
          tasks={tasks}
          done={done}
          taken={(words) => nameTaken(tasks, words, task)}
          onDelete={task && !used.has(task.id) ? () => (leave(), setDeleting(task)) : undefined}
          onSave={async (given) => {
            const id = task?.id ?? crypto.randomUUID();
            const alone = given.appOnly === true;
            const saved = await change(async () => [
              ...(task ? changeTask(task, given) : [addTask(await stored(), given, which, { id })]),
              ...(alone === (task?.appOnly ?? false) ? [] : [await set(({ appOnly }) => ({ appOnly: { ...appOnly, [id]: alone } }))]),
            ]);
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
