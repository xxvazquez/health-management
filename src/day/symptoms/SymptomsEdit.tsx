"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { ConfirmUnused } from "../parts/ConfirmUnused";
import { EditList, type EditItem } from "../parts/EditList";
import { AREAS } from "../areas";
import { useGroupOrder } from "../parts/GroupOrder";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Sheet, Tools } from "../parts/Sheet";
import { SortedSection } from "../parts/SortedSection";
import { useForm } from "../parts/unsaved";
import { useChanges, useCloseWhenGone } from "../parts/useSaving";
import { sameWord, tidy } from "../parts/words";
import { addSlider, addSymptom, arrange, cardOf, changeSymptom, groupsFrom, nameTaken, orderWithin, renameGroup, saveSymptomOrder, symptomsFrom, withCard, type Group, type Symptom } from "./symptoms";
import { FEELINGS } from "./feelings";
import { SymptomIcon } from "./SymptomIcon";
import { SymptomGroupSheet, SymptomSheet, type GroupWords, type SymptomWords } from "./SymptomSheet";
import { CALLED, useSymptoms } from "./useSymptoms";

/** What the heading above the sliders is kept by. */
const SLIDERS = "edit feelings sliders";

/** What the person taps on one card, group by group: which are on the card, in what order, those archived, and new ones. The pencil of a group changes its name and its card. */
export function SymptomsEdit({ today, onClose }: { today: string; onClose: () => void }) {
  const { read, rows } = useData();
  const { failed, change } = useChanges();
  const { card, other, symptoms, sliders, groups, all } = useSymptoms();
  const both = [...sliders, ...symptoms];
  const called = CALLED[card];
  const form = useForm<SymptomWords, Symptom>(card, (id) => both.find((symptom) => symptom.id === id));
  const groupForm = useForm<GroupWords, Group>(`${card} groups`, (id) => groups.find((group) => group.id === id));
  const [deleting, setDeleting] = useState<Symptom | null>(null);
  const { opened, adding, leave } = form;
  const group = groupForm.opened;
  useCloseWhenGone(opened !== null && !both.some(({ id }) => id === opened.id), leave);
  useCloseWhenGone(group !== null && !groups.some(({ id }) => id === group.id), groupForm.leave);

  const unused = (symptom: Symptom) => ![...all.logs, ...rows("symptom_diary")].some((one) => one.item_id === symptom.id);
  const nameOf = (id: string) => groups.find((one) => one.id === id)?.name ?? "";
  /** The lists as they are stored at that moment. */
  const stored = async () => {
    const [items, categories, [preferences]] = await Promise.all([read("symptom_items"), read("categories"), read("user_preferences")]);
    return { symptoms: symptomsFrom(items, preferences), groups: [...groupsFrom(categories, preferences, card), ...groupsFrom(categories, preferences, other)], categories, preferences };
  };
  const order = (ids: string[]) =>
    change(async () => {
      const now = await stored();
      return [saveSymptomOrder(now.preferences, orderWithin(now.symptoms, ids))];
    });
  const item = (symptom: Symptom): EditItem => ({
    key: symptom.id,
    name: symptom.name,
    on: symptom.on,
    icon: <SymptomIcon name={symptom.name} size={20} />,
    onOpen: () => form.setOpened(symptom),
    // One in use has its bin inside.
    onDelete: !symptom.on && unused(symptom) ? () => setDeleting(symptom) : undefined,
  });
  const archive = (id: string, archived: boolean) => void change(async () => [{ table: "symptom_items", edit: { id, is_archived: archived } }]);
  /** A group that nothing is in any more isn't shown, so its name is free on both cards. */
  const isUsed = (among: Symptom[], id: string) => among.some((symptom) => symptom.group === id);
  const elsewhere = all.groups.filter(({ id }) => isUsed(all.symptoms, id) && !groups.some((one) => one.id === id)).map((one) => one.name);
  const archived = both.filter((symptom) => !symptom.on);
  const scales = sliders.filter(({ on }) => on);
  /** The groups that stand on the card. */
  const shown = groups.filter(({ id }) => symptoms.some((symptom) => symptom.on && symptom.group === id));
  /** Each group with its symptoms, in one list, so that a symptom can be moved from one to another. */
  const headOf = (id: string) => `group ${id}`;
  const items = shown.flatMap((one): EditItem[] => {
    const some = symptoms.filter((symptom) => symptom.on && symptom.group === one.id);
    const keep = `edit ${card} ${one.id}`;
    const head = (
      <SortedSection name={one.name} items={some} keep={keep} onOrder={(ids) => void order(ids)} onEdit={() => groupForm.setOpened(one)}>
        {null}
      </SortedSection>
    );
    return [{ key: headOf(one.id), name: one.name, on: true, head }, ...some.map((symptom) => ({ ...item(symptom), under: [keep] }))];
  });
  const isHead = (key: string) => shown.some(({ id }) => headOf(id) === key);
  /** Nothing stands above the first group. */
  const settle = (keys: string[]) => (isHead(keys[0]) ? keys : [keys[1], keys[0], ...keys.slice(2)]);
  const move = (keys: string[]) =>
    change(async () => {
      const now = await stored();
      let group = "";
      const placed = keys.flatMap((key) => {
        if (!isHead(key)) return [{ id: key, group }];
        group = key.slice(headOf("").length);
        return [];
      });
      return arrange(now.symptoms, now.preferences, placed);
    });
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
        {both.length === 0 && <Quiet>{`No ${called.many} yet. Add one with +${card === "feelings" ? `, or bring a group over from ${AREAS.symptoms.name}: tap its pencil in ${CALLED.symptoms.edit}` : ""}.`}</Quiet>}
        {scales.length > 0 && (
          <EditList
            label="Sliders"
            items={[{ key: SLIDERS, name: "Sliders", on: true, head: <SortedSection name="Sliders" items={scales} keep={SLIDERS} onOrder={(ids) => void order(ids)}>{null}</SortedSection> }, ...scales.map((one) => ({ ...item(one), under: [SLIDERS] }))]}
            onArchive={archive}
            onOrder={(keys) => order(keys.filter((key) => key !== SLIDERS))}
            settle={(keys) => [SLIDERS, ...keys.filter((key) => key !== SLIDERS)]}
          />
        )}
        {items.length > 0 && <EditList label={AREAS[card].name} items={items} onArchive={archive} onOrder={move} settle={settle} />}
        {archived.length > 0 && <EditList items={archived.map(item)} onArchive={archive} />}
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
          taken={(name, scale) => (FEELINGS.some((one) => sameWord(one.name, name)) ? AREAS.feelings.name : nameTaken(all.symptoms, name, opened?.id, (group) => (both.some((one) => one.group === group) ? undefined : AREAS[other].name), scale))}
          onDelete={opened && unused(opened) ? () => (leave(), setDeleting(opened)) : undefined}
          onSave={(name, to, scale) =>
            saved(
              change(async () => {
                const now = await stored();
                if (scale) return opened ? [{ table: "symptom_items", edit: { id: opened.id, name: tidy(name) } }] : addSlider(now.symptoms, now.categories, now.preferences, name, today);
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
