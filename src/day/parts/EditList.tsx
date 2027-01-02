"use client";

import { useState, type ReactNode } from "react";
import { useDragReorder } from "@/lib/useDragReorder";
import { Act } from "./Button";
import { Icon, type IconName } from "./icons";
import { Section, useKept } from "./Section";
import { ConfirmArchive } from "./Sheet";
import { useStored } from "./useStored";

export interface EditItem {
  key: string;
  name: string;
  /** False once archived. */
  on: boolean;
  icon?: ReactNode;
  /** A heading among the things, which itself can't be moved. */
  head?: ReactNode;
  /** The headings it stands under, by what they are kept by. */
  under?: string[];
  onOpen?: () => void;
  /** Only given while it can go for good. */
  onDelete?: () => void;
}

/** Shows something only while every heading over it is open. */
function Under({ names: [name, ...others] = [], children }: { names?: string[]; children: ReactNode }) {
  const [open] = useKept(name, true);
  if (!open) return null;
  return others.length ? <Under names={others}>{children}</Under> : children;
}

/** Things to archive, after asking, and bring back. Without `onArchive` they can only be moved.
 * With `onOrder` a grip at the left moves them. The archived ones stand below, under a heading of their own. */
export function EditList({
  label,
  items,
  onArchive,
  onOrder,
  settle,
}: {
  label?: string;
  items: EditItem[];
  onArchive?: (key: string, archived: boolean) => void;
  onOrder?: (keys: string[]) => Promise<unknown>;
  /** Keeps a thing that is moved below a heading. */
  settle?: (keys: string[]) => string[];
}) {
  const [archiving, setArchiving] = useState<EditItem | null>(null);
  const used = items.filter((item) => item.on);
  const archived = items.filter((item) => !item.on);
  // An archived one stays behind the one it followed.
  const withArchived = (moved: string[]) => {
    const keys = [...moved];
    items.forEach((item, i) => {
      if (!moved.includes(item.key)) keys.splice(i === 0 ? 0 : keys.indexOf(items[i - 1].key) + 1, 0, item.key);
    });
    return keys;
  };
  const [stored, store] = useStored(
    used.map((item) => item.key),
    onOrder && ((next) => onOrder(withArchived(next))),
  );
  const { order, dragging, handleProps, rowRef } = useDragReorder(stored, store, settle);
  const kind = (movable: boolean) => ["edit", !items.some((item) => item.icon) && "plain", movable && "movable", !onArchive && "lasting"].filter(Boolean).join(" ");

  const act = (icon: IconName, says: string, onClick: () => void) => <Act icon={icon} says={says} onClick={onClick} />;
  const row = (item: EditItem) => (
    <>
      {item.icon && <span className="tile">{item.icon}</span>}
      {item.onOpen && item.on ? (
        <button className="name" aria-label={`Edit ${item.name}`} onClick={item.onOpen}>
          {item.name}
          <Icon name="next" size={16} />
        </button>
      ) : (
        <span className="name">
          {item.name}
          {item.onDelete && act("bin", `Delete ${item.name}`, item.onDelete)}
        </span>
      )}
      {onArchive && (item.on ? act("archive", `Archive ${item.name}`, () => setArchiving(item)) : act("restore", `Bring back ${item.name}`, () => onArchive(item.key, false)))}
    </>
  );

  return (
    <>
      {used.length > 0 && (
        <ul className={kind(!!onOrder)} aria-label={label}>
          {order.map((key) => {
            const item = used.find((other) => other.key === key);
            return (
              item && (
                <Under key={key} names={item.under}>
                  <li ref={rowRef(key)} className={item.head ? "head" : dragging === key ? "held" : undefined}>
                    {item.head ?? (
                      <>
                        {onOrder && (
                          <button className="grip" aria-label={`Move ${item.name}`} {...handleProps(key)}>
                            <Icon name="grip" size={16} share={0.9} />
                          </button>
                        )}
                        {row(item)}
                      </>
                    )}
                  </li>
                </Under>
              )
            );
          })}
        </ul>
      )}
      {archived.length > 0 && (
        <Section heading="Archived">
          <ul className={kind(false)} aria-label="Archived">
            {archived.map((item) => (
              <li key={item.key}>{row(item)}</li>
            ))}
          </ul>
        </Section>
      )}
      {archiving && (
        <ConfirmArchive
          name={archiving.name}
          onYes={() => {
            onArchive?.(archiving.key, true);
            setArchiving(null);
          }}
          onNo={() => setArchiving(null)}
        />
      )}
    </>
  );
}
