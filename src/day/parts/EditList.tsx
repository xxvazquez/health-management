"use client";

import { useState, type ReactNode } from "react";
import { useDragReorder } from "@/lib/useDragReorder";
import { Icon, type IconName } from "./icons";
import { ConfirmArchive } from "./Sheet";
import { useStored } from "./useStored";

export interface EditItem {
  key: string;
  name: string;
  /** Switched on, or not archived. */
  on: boolean;
  icon?: ReactNode;
  onOpen?: () => void;
  /** Only given while it can go for good. */
  onDelete?: () => void;
}

/** Things to archive, after asking, and bring back, or with `onSwitch` to switch on and off.
 * With `onOrder` a grip at the left moves them. The archived ones stand below, under a heading of their own. */
export function EditList({
  label,
  items,
  onArchive,
  onSwitch,
  onOrder,
}: {
  label?: string;
  items: EditItem[];
  onArchive?: (key: string, archived: boolean) => void;
  onSwitch?: (key: string, on: boolean) => void;
  onOrder?: (keys: string[]) => Promise<void>;
}) {
  const [archiving, setArchiving] = useState<EditItem | null>(null);
  const used = onArchive ? items.filter((item) => item.on) : items;
  const archived = onArchive ? items.filter((item) => !item.on) : [];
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
  const { order, dragging, handleProps, rowRef } = useDragReorder(stored, store);
  const kind = (movable: boolean) => ["edit", !items.some((item) => item.icon) && "plain", onArchive && "icons", movable && "movable"].filter(Boolean).join(" ");

  const act = (icon: IconName, says: string, onClick: () => void) => (
    <button className="act" aria-label={says} onClick={onClick}>
      <Icon name={icon} />
    </button>
  );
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
      {onSwitch && (
        <button className="switch" role="switch" aria-checked={item.on} aria-label={item.name} onClick={() => onSwitch(item.key, !item.on)}>
          <i />
        </button>
      )}
    </>
  );

  return (
    <>
      <ul className={kind(!!onOrder)} aria-label={label}>
        {order.map((key) => {
          const item = used.find((other) => other.key === key);
          return (
            item && (
              <li key={key} ref={rowRef(key)} className={dragging === key ? "held" : undefined}>
                {onOrder && (
                  <button className="grip" aria-label={`Move ${item.name}`} {...handleProps(key)}>
                    <Icon name="grip" share={0.8} />
                  </button>
                )}
                {row(item)}
              </li>
            )
          );
        })}
      </ul>
      {archived.length > 0 && (
        <section>
          <h3>Archived</h3>
          <ul className={kind(false)} aria-label="Archived">
            {archived.map((item) => (
              <li key={item.key}>{row(item)}</li>
            ))}
          </ul>
        </section>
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
