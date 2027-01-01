"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { ConfirmUnused } from "../parts/ConfirmUnused";
import { EditList } from "../parts/EditList";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Sheet, Tools } from "../parts/Sheet";
import { SortedSection } from "../parts/SortedSection";
import { useForm } from "../parts/unsaved";
import { useChanges, useCloseWhenGone } from "../parts/useSaving";
import { tidy } from "../parts/words";
import { addSymptom, changeSymptom, groupsFrom, groupTaken, nameTaken, placeGroup, orderWithin, saveSymptomOrder, symptomsFrom, type Group, type Symptom } from "./symptoms";
import { SymptomIcon } from "./SymptomIcon";
import { GroupSheet, SymptomSheet, type GroupWords, type SymptomWords } from "./SymptomSheet";
import { useSymptoms } from "./useSymptoms";

/** The person's symptoms, group by group: which are on the card, in what order, those archived, and new ones. The heading of a group changes its name and its place. */
export function SymptomsEdit({ today, onClose }: { today: string; onClose: () => void }) {
  const { read } = useData();
  const { failed, change } = useChanges();
  const { symptoms, groups, logs } = useSymptoms();
  const form = useForm<SymptomWords, Symptom>("symptoms", (id) => symptoms.find((symptom) => symptom.id === id));
  const groupForm = useForm<GroupWords, Group>("symptom groups", (id) => groups.find((group) => group.id === id));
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
    return { symptoms: symptomsFrom(items, preferences), groups: groupsFrom(categories), preferences };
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
  const archived = symptoms.filter((symptom) => !symptom.on);
  /** The groups that stand on the card. */
  const shown = groups.filter(({ id }) => symptoms.some((symptom) => symptom.on && symptom.group === id));
  const saved = async (stored: Promise<boolean>, close: () => void) => {
    const fine = await stored;
    if (fine) close();
    return fine;
  };
  return (
    <>
      <Sheet
        title="Edit symptoms"
        icon={null}
        tone="symptoms"
        onClose={onClose}
        left={
          <Tools>
            <button aria-label="Add a symptom" aria-expanded={adding} onClick={form.toggle}>
              <Icon name="plus" />
            </button>
          </Tools>
        }
      >
        {failed && <NotSaved />}
        {symptoms.length === 0 && <Quiet>No symptoms yet. Add one with +.</Quiet>}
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
      {(opened || adding) && (
        <SymptomSheet
          key={opened?.id}
          symptom={opened ? { ...opened, group: nameOf(opened.group) } : undefined}
          unsaved={form.left}
          field={form.field}
          groups={groups.filter(({ id }) => symptoms.some((symptom) => symptom.group === id)).map((one) => one.name)}
          taken={(name) => nameTaken(symptoms, name, opened?.id)}
          onDelete={opened && unused(opened) ? () => (leave(), setDeleting(opened)) : undefined}
          onSave={(name, to) =>
            saved(
              change(async () => {
                const now = await stored();
                return opened ? changeSymptom(opened.id, now.groups, name, to) : addSymptom(now.symptoms, now.groups, name, to, today);
              }),
              leave,
            )
          }
          onClose={leave}
        />
      )}
      {group && (
        <GroupSheet
          key={group.id}
          group={group}
          others={shown.filter(({ id }) => id !== group.id)}
          place={shown.findIndex(({ id }) => id === group.id)}
          unsaved={groupForm.left}
          taken={(name) => groupTaken(groups, name, group.id)}
          onSave={(name, after) =>
            saved(
              change(async () => [{ table: "categories", edit: { id: group.id, name: tidy(name) } }, ...(after === undefined ? [] : placeGroup((await stored()).groups, group.id, after))]),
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
