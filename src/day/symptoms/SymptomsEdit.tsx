"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { ConfirmUnused } from "../parts/ConfirmUnused";
import { EditList } from "../parts/EditList";
import { AREAS } from "../areas";
import { useGroupOrder } from "../parts/GroupOrder";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Sheet, Tools } from "../parts/Sheet";
import { SortedSection } from "../parts/SortedSection";
import { useForm } from "../parts/unsaved";
import { useChanges, useCloseWhenGone } from "../parts/useSaving";
import { addSymptom, cardOf, changeSymptom, groupsFrom, nameTaken, orderWithin, renameGroup, saveSymptomOrder, symptomsFrom, withCard, type Group, type Symptom } from "./symptoms";
import { SymptomIcon } from "./SymptomIcon";
import { SymptomGroupSheet, SymptomSheet, type GroupWords, type SymptomWords } from "./SymptomSheet";
import { CALLED, useSymptoms } from "./useSymptoms";

/** What the person taps on one card, group by group: which are on the card, in what order, those archived, and new ones. The pencil of a group changes its name and its card. */
export function SymptomsEdit({ today, onClose }: { today: string; onClose: () => void }) {
  const { read } = useData();
  const { failed, change } = useChanges();
  const { card, other, symptoms, groups, all, logs } = useSymptoms();
  const called = CALLED[card];
  const form = useForm<SymptomWords, Symptom>(card, (id) => symptoms.find((symptom) => symptom.id === id));
  const groupForm = useForm<GroupWords, Group>(`${card} groups`, (id) => groups.find((group) => group.id === id));
  const [deleting, setDeleting] = useState<Symptom | null>(null);
  const { opened, adding, leave } = form;
  const group = groupForm.opened;
  useCloseWhenGone(opened !== null && !symptoms.some(({ id }) => id === opened.id), leave);
  useCloseWhenGone(group !== null && !groups.some(({ id }) => id === group.id), groupForm.leave);

  const unused = (symptom: Symptom) => !logs.some((log) => log.item_id === symptom.id);
  const nameOf = (id: string) => groups.find((one) => one.id === id)?.name ?? "";
  /** The lists as they are stored at that moment. */
  const stored = async () => {
    const [items, categories, [preferences]] = await Promise.all([read("symptom_items"), read("categories"), read("user_preferences")]);
    return { symptoms: symptomsFrom(items, preferences), groups: [...groupsFrom(categories, preferences, card), ...groupsFrom(categories, preferences, other)], preferences };
  };
  const order = (ids: string[]) =>
    change(async () => {
      const now = await stored();
      return [saveSymptomOrder(now.preferences, orderWithin(now.symptoms, ids))];
    });
  const list = (label: string | undefined, some: Symptom[], movable: boolean) => (
    <EditList
      label={label}
      items={some.map((symptom) => ({
        key: symptom.id,
        name: symptom.name,
        on: symptom.on,
        icon: <SymptomIcon name={symptom.name} size={20} />,
        onOpen: () => form.setOpened(symptom),
        // One in use has its bin inside.
        onDelete: !symptom.on && unused(symptom) ? () => setDeleting(symptom) : undefined,
      }))}
      onArchive={(id, archived) => void change(async () => [{ table: "symptom_items", edit: { id, is_archived: archived } }])}
      onOrder={movable ? order : undefined}
    />
  );
  /** A group that nothing is in any more isn't shown, so its name is free on both cards. */
  const isUsed = (among: Symptom[], id: string) => among.some((symptom) => symptom.group === id);
  const elsewhere = all.groups.filter(({ id }) => isUsed(all.symptoms, id) && !groups.some((one) => one.id === id)).map((one) => one.name);
  const archived = symptoms.filter((symptom) => !symptom.on);
  /** The groups that stand on the card. */
  const shown = groups.filter(({ id }) => symptoms.some((symptom) => symptom.on && symptom.group === id));
  const grouping = useGroupOrder(card, [{ name: "Groups", list: card, groups: shown.map(({ id, name }) => ({ key: id, name })) }]);
  const saved = async (stored: Promise<boolean>, close: () => void) => {
    const fine = await stored;
    if (fine) close();
    return fine;
  };
  return (
    <>
      <Sheet
        title={called.edit}
        icon={null}
        tone={card}
        onClose={onClose}
        left={
          <Tools>
            <button aria-label={called.add} aria-expanded={adding} onClick={form.toggle}>
              <Icon name="plus" />
            </button>
            {grouping.button}
          </Tools>
        }
      >
        {failed && <NotSaved />}
        {symptoms.length === 0 && <Quiet>{`No ${called.many} yet. Add one with +${card === "feelings" ? `, or bring a group over from ${AREAS.symptoms.name}: tap its pencil in ${CALLED.symptoms.edit}` : ""}.`}</Quiet>}
        {shown.map((one) => {
          const some = symptoms.filter((symptom) => symptom.on && symptom.group === one.id);
          return (
            <SortedSection key={one.id} name={one.name} items={some} onOrder={(ids) => void order(ids)} onEdit={() => groupForm.setOpened(one)}>
              {list(one.name, some, true)}
            </SortedSection>
          );
        })}
        {archived.length > 0 && list(undefined, archived, false)}
      </Sheet>
      {grouping.sheet}
      {(opened || adding) && (
        <SymptomSheet
          key={opened?.id}
          symptom={opened ? { ...opened, group: nameOf(opened.group) } : undefined}
          unsaved={form.left}
          field={form.field}
          groups={groups.filter(({ id }) => isUsed(symptoms, id)).map((one) => one.name)}
          elsewhere={elsewhere}
          taken={(name) => nameTaken(all.symptoms, name, opened?.id, (group) => (groups.some(({ id }) => id === group) ? undefined : AREAS[other].name))}
          onDelete={opened && unused(opened) ? () => (leave(), setDeleting(opened)) : undefined}
          onSave={(name, to) =>
            saved(
              change(async () => {
                const now = await stored();
                return withCard(opened ? changeSymptom(opened.id, now.groups, name, to) : addSymptom(now.symptoms, now.groups, name, to, today), now.preferences, card);
              }),
              leave,
            )
          }
          onClose={leave}
        />
      )}
      {group && (
        <SymptomGroupSheet
          key={group.id}
          group={group}
          unsaved={groupForm.left}
          here={groups.filter(({ id }) => id !== group.id && isUsed(symptoms, id)).map(({ name }) => name)}
          elsewhere={elsewhere}
          onSave={(name, on) =>
            saved(
              change(async () => {
                const now = await stored();
                const open = now.groups.filter(({ id }) => !isUsed(now.symptoms, id) || (on === card && cardOf(now.preferences, id) === card));
                return withCard(renameGroup(now.symptoms, open, group.id, name), now.preferences, on);
              }),
              groupForm.leave,
            )
          }
          onClose={groupForm.leave}
        />
      )}
      <ConfirmUnused thing={deleting} onDelete={(id) => void change(async () => [{ table: "symptom_items", remove: { id } }])} onDone={() => setDeleting(null)} />
    </>
  );
}
