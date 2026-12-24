"use client";

import { useState, type ReactNode } from "react";
import { useDragReorder } from "@/lib/useDragReorder";
import { Icon } from "./icons";

export interface EditItem {
  key: string;
  name: string;
  /** Without it there is no switch: this one is always there. */
  on?: boolean;
  /** What the switch does, said to a screen reader. */
  says: string;
  icon?: ReactNode;
  /** Something to do with this one besides, at the end of its name. */
  extra?: ReactNode;
  onOpen?: () => void;
}

/** Things to switch on and off, and to move by a grip at the left when `onOrder` is given. */
export function EditList({ label, items, onSwitch, onOrder }: { label?: string; items: EditItem[]; onSwitch: (key: string, on: boolean) => void; onOrder?: (keys: string[]) => Promise<void> }) {
  const { order, dragging, handleProps, rowRef } = useStoredOrder(
    items.map((item) => item.key),
    onOrder,
  );
  const kind = ["edit", !items.some((item) => item.icon) && "plain", onOrder && "movable"].filter(Boolean).join(" ");
  return (
    <ul className={kind} aria-label={label}>
      {order.map((key) => {
        const item = items.find((other) => other.key === key);
        if (!item) return null;
        return (
          <li key={key} ref={rowRef(key)} className={dragging === key ? "held" : undefined}>
            {onOrder && (
              <button className="grip" aria-label={`Move ${item.name}`} {...handleProps(key)}>
                <Icon name="grip" />
              </button>
            )}
            {item.icon && <span className="tile">{item.icon}</span>}
            {item.onOpen ? (
              <button className="name" aria-label={`Edit ${item.name}`} onClick={item.onOpen}>
                {item.name}
                <Icon name="next" size={16} />
              </button>
            ) : (
              <span className="name">
                {item.name}
                {item.extra}
              </span>
            )}
            {item.on !== undefined && (
              <button className="switch" role="switch" aria-checked={item.on} aria-label={item.says} onClick={() => onSwitch(key, !item.on)}>
                <i />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Keeps the newest order on screen until it is stored, so that the storing of
 * an earlier move can't put a row back while it is being moved on. */
function useStoredOrder(stored: string[], store?: (next: string[]) => Promise<void>) {
  const [wanted, setWanted] = useState<string[] | null>(null);
  return useDragReorder(wanted ?? stored, (next) => {
    setWanted(next);
    void store?.(next).then(() => setWanted((now) => (now === next ? null : now)));
  });
}
