import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { EditList } from "./EditList";
import { Icon } from "./icons";
import { NotSaved } from "./NotSaved";
import { saveGroupOrder } from "./preferences";
import { Sheet } from "./Sheet";
import { SortedSection } from "./SortedSection";
import { useChanges } from "./useSaving";

/** Groups that are put in order together. `list` is what their order is kept by. */
interface Ordered {
  name: string;
  list: string;
  groups: { key: string; name: string }[];
  /** They start in an order of their own, not from A to Z. */
  another?: boolean;
}

/** The order of the groups of one list: `button` for the top of its Edit, and the `sheet` it opens, where they are moved or sorted. With only one there is nothing to order. */
export function useGroupOrder(tone: string, all: Ordered[]) {
  const { read } = useData();
  const { failed, change } = useChanges();
  const [open, setOpen] = useState(false);
  const some = all.filter(({ groups }) => groups.length > 1);
  const order = ({ list, groups, another }: Ordered, keys: string[]) => change(async () => [saveGroupOrder((await read("user_preferences"))[0], list, keys.map((key) => groups.find((group) => group.key === key)!), another)]);
  return {
    button: some.length > 0 && (
      <button aria-label="Order the groups" aria-expanded={open} onClick={() => setOpen(true)}>
        <Icon name="sort" />
      </button>
    ),
    sheet: open && (
      <Sheet title="Order" icon={null} tone={tone} onClose={() => setOpen(false)}>
        {failed && <NotSaved />}
        {some.map((one) => (
          <SortedSection key={one.list} name={one.name} items={one.groups.map(({ key, name }) => ({ id: key, name }))} onOrder={(keys) => void order(one, keys)}>
            <EditList label={one.name} items={one.groups.map((group) => ({ ...group, on: true }))} onOrder={(keys) => order(one, keys)} />
          </SortedSection>
        ))}
      </Sheet>
    ),
  };
}
