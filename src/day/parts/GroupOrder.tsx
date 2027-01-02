import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { EditList } from "./EditList";
import { Icon } from "./icons";
import { NotSaved } from "./NotSaved";
import { saveGroupOrder } from "./preferences";
import { Sheet } from "./Sheet";
import { SortedSection } from "./SortedSection";
import { useChanges } from "./useSaving";

/** The order of the groups of one list: `button` for the top of its Edit, and the `sheet` it opens, where they are moved or sorted. With only one there is nothing to order. */
export function useGroupOrder(list: string, groups: { key: string; name: string }[]) {
  const { read } = useData();
  const { failed, change } = useChanges();
  const [open, setOpen] = useState(false);
  const order = (keys: string[]) => change(async () => [saveGroupOrder((await read("user_preferences"))[0], list, keys.map((key) => groups.find((group) => group.key === key)!))]);
  return {
    button: groups.length > 1 && (
      <button aria-label="Order the groups" aria-expanded={open} onClick={() => setOpen(true)}>
        <Icon name="sort" />
      </button>
    ),
    sheet: open && (
      <Sheet title="Order" icon={null} tone={list} onClose={() => setOpen(false)}>
        {failed && <NotSaved />}
        <SortedSection name="Groups" items={groups.map(({ key, name }) => ({ id: key, name }))} onOrder={(keys) => void order(keys)}>
          <EditList label="Groups" items={groups.map((group) => ({ ...group, on: true }))} onOrder={order} />
        </SortedSection>
      </Sheet>
    ),
  };
}
