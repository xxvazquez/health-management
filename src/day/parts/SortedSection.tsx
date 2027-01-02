import type { ReactNode } from "react";
import { Icon } from "./icons";
import { OnBand, Section } from "./Section";
import { useSort } from "./useSort";

/** One group of a list in Edit, with a sort of its own. With `onEdit` the group itself can be changed. */
export function SortedSection({ name, items, onOrder, onEdit, children }: { name: string; items: { id: string; name: string }[]; onOrder: (ids: string[]) => void; onEdit?: () => void; children: ReactNode }) {
  const sort = useSort(items.map((item) => ({ key: item.id, name: item.name })), onOrder);
  return (
    <Section
      label={name}
      heading={name}
      end={
        <OnBand>
          {sort.back}
          {onEdit && (
            <button aria-label={`Edit group ${name}`} onClick={onEdit}>
              <Icon name="pencil" size={16} share={0.9} />
            </button>
          )}
          {sort.button}
        </OnBand>
      }
    >
      {children}
    </Section>
  );
}
