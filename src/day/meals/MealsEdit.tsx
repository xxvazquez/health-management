"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { ConfirmUnused } from "../parts/ConfirmUnused";
import { EditList, type EditItem } from "../parts/EditList";
import { useGroupOrder } from "../parts/GroupOrder";
import { GroupSheet, type GroupWords } from "../parts/GroupSheet";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { SearchBox } from "../parts/SearchBox";
import { OnBand, Section } from "../parts/Section";
import { Sheet, Tools } from "../parts/Sheet";
import { useForm } from "../parts/unsaved";
import { useChanges, useCloseWhenGone, useSheetChanges } from "../parts/useSaving";
import { FoodIcon } from "./FoodIcon";
import { FoodSheet, type FoodWords } from "./FoodSheet";
import { foodGroupsFrom, foodsFrom, foodTaken, isFound, keepFood, nameFoodGroup, type Food, type FoodGroup } from "./meals";
import { useMeals } from "./useMeals";

/** The ingredients there are to tap, from A to Z in their groups: those archived, new ones, and the names of the groups. */
export function MealsEdit({ today, onClose }: { today: string; onClose: () => void }) {
  const { read } = useData();
  const { failed, change } = useChanges();
  const { foods, groups, logs } = useMeals();
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState<Food | null>(null);
  const form = useForm<FoodWords, Food>("meals", (id) => foods.find((food) => food.id === id));
  const groupForm = useForm<GroupWords, FoodGroup>("meals groups", (id) => groups.find((group) => group.id === id));
  const { opened, adding, leave } = form;
  const keeping = useSheetChanges(leave);
  const naming = useSheetChanges(groupForm.leave);
  const group = groupForm.opened;
  useCloseWhenGone(opened !== null && !foods.some(({ id }) => id === opened.id), leave);
  useCloseWhenGone(group !== null && !groups.some(({ id }) => id === group.id), groupForm.leave);

  const stored = async () => {
    const [items, categories, [preferences]] = await Promise.all([read("food_items"), read("categories"), read("user_preferences")]);
    return { foods: foodsFrom(items), groups: foodGroupsFrom(categories, preferences) };
  };
  const unused = ({ id }: Food) => !logs.some(({ item_id }) => item_id === id);
  const nameOf = (id: string) => groups.find((one) => one.id === id)?.name ?? "";
  const used = groups.filter(({ id }) => foods.some((food) => food.group === id));
  const shown = foods.filter(({ name }) => isFound(name, typed));
  const item = (food: Food): EditItem => ({
    key: food.id,
    name: food.name,
    on: food.on,
    icon: <FoodIcon name={food.name} group={nameOf(food.group)} />,
    onOpen: () => form.setOpened(food),
    // One in use has its bin inside.
    onDelete: !food.on && unused(food) ? () => setDeleting(food) : undefined,
  });
  const archive = (id: string, archived: boolean) => void change(async () => [{ table: "food_items", edit: { id, is_archived: archived } }]);
  const archived = shown.filter(({ on }) => !on);
  const grouping = useGroupOrder("meals", [{ name: "Groups", list: "meals", groups: used.map(({ id, name }) => ({ key: id, name })) }]);
  return (
    <>
      <Sheet
        steady
        title="Edit meals"
        icon={null}
        tone="meals"
        onClose={onClose}
        left={
          <Tools>
            <button aria-label="Add an ingredient" aria-expanded={adding} onClick={form.toggle}>
              <Icon name="plus" />
            </button>
            {grouping.button}
          </Tools>
        }
      >
        {failed && <NotSaved />}
        {foods.length === 0 && <Quiet>No ingredients yet. Add one with +.</Quiet>}
        {foods.length > 0 && <SearchBox label="Find an ingredient" text={typed} onText={setTyped} />}
        {foods.length > 0 && shown.length === 0 && <Quiet>No ingredient for “{typed.trim()}”.</Quiet>}
        {used.map((shelf) => {
          const some = shown.filter((food) => food.on && food.group === shelf.id);
          if (!some.length) return null;
          return (
            <Section
              key={shelf.id}
              heading={shelf.name}
              label={shelf.name}
              keep={`edit meals ${shelf.id}`}
              end={
                <OnBand>
                  <button aria-label={`Edit group ${shelf.name}`} onClick={() => groupForm.setOpened(shelf)}>
                    <Icon name="pencil" size={16} share={0.9} />
                  </button>
                </OnBand>
              }
            >
              <EditList label={shelf.name} items={some.map(item)} onArchive={archive} />
            </Section>
          );
        })}
        {archived.length > 0 && <EditList items={archived.map(item)} onArchive={archive} />}
      </Sheet>
      {grouping.sheet}
      {(opened || adding) && (
        <FoodSheet
          key={opened?.id}
          food={opened ? { ...opened, group: nameOf(opened.group) } : undefined}
          unsaved={form.left}
          field={form.field}
          kept
          groups={used.map(({ name }) => name)}
          taken={(name) => foodTaken(foods, name, opened?.id)}
          onDelete={opened && unused(opened) ? () => (leave(), setDeleting(opened)) : undefined}
          onSave={(words) =>
            keeping.save(async () => {
              const now = await stored();
              return keepFood(now.foods, now.groups, words, today, opened?.id).changes;
            })
          }
          onClose={leave}
        />
      )}
      {group && (
        <GroupSheet
          key={group.id}
          group={group}
          form="meals groups"
          tone="meals"
          unsaved={groupForm.left}
          names={used.map(({ name }) => name)}
          onSave={(name) =>
            naming.save(async () => {
              const now = await stored();
              return nameFoodGroup(now.foods, now.groups, group.id, name);
            })
          }
          onClose={groupForm.leave}
        />
      )}
      <ConfirmUnused thing={deleting} onDelete={(id) => void change(async () => [{ table: "food_items", remove: { id } }])} onDone={() => setDeleting(null)} />
    </>
  );
}
