import { useCallback, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { useStored } from "./useStored";

const HOLD_MS = 500;
/** A finger that moves this far before then is scrolling. */
const STILL_PX = 8;

interface Held {
  word: string;
  box: HTMLElement;
  /** Where the finger was, and where the box stood then. */
  from: { x: number; y: number; left: number; top: number };
  at: { x: number; y: number };
  moving: boolean;
}

/** Boxes that answer to being held, like the apps on a phone: holding one
 * starts arranging, and from then on each can be dragged to another place. */
export function useHold({ words, arranging, onHold, onMove }: { words: string[]; arranging: boolean; onHold?: () => void; onMove?: (words: string[]) => Promise<void> }) {
  const group = useRef<HTMLDivElement | null>(null);
  const held = useRef<Held | null>(null);
  const timer = useRef(0);
  const [stored, store] = useStored(words, onMove);
  const [live, setLive] = useState<string[] | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const known = (live ?? stored).filter((word) => words.includes(word));
  const order = [...known, ...words.filter((word) => !known.includes(word))];

  const place = () => {
    const now = held.current;
    if (!now?.moving) return;
    const { box, from, at } = now;
    box.style.transform = `translate(${at.x - from.x - (box.offsetLeft - from.left)}px, ${at.y - from.y - (box.offsetTop - from.top)}px)`;
  };
  // Its own place in the page changes with the order; it stays under the finger.
  useLayoutEffect(place);
  // The boxes can come and go while a section opens and closes. Without
  // this the page scrolls away under the finger, and the drag ends.
  const attach = useCallback((element: HTMLDivElement) => {
    const stay = (event: TouchEvent) => {
      if (held.current?.moving) event.preventDefault();
    };
    group.current = element;
    element.addEventListener("touchmove", stay, { passive: false });
    return () => {
      element.removeEventListener("touchmove", stay);
      window.clearTimeout(timer.current);
      held.current = null;
      group.current = null;
    };
  }, []);

  const lift = (pointer: number) => {
    if (!held.current || !onMove) return;
    held.current.moving = true;
    group.current?.setPointerCapture(pointer);
    setDragged(held.current.word);
  };
  const drop = (keep: boolean) => {
    window.clearTimeout(timer.current);
    const now = held.current;
    held.current = null;
    if (!now?.moving) return;
    now.box.style.transform = "";
    setDragged(null);
    setLive(null);
    if (keep && live && live.join("\n") !== words.join("\n")) store(live);
  };

  return {
    order,
    dragged,
    group: {
      ref: attach,
      onPointerDown: (event: PointerEvent) => {
        const box = (event.target as Element).closest<HTMLElement>("[data-word]");
        if (!onHold || held.current || !box || event.button !== 0 || (event.target as Element).closest(".away")) return;
        const at = { x: event.clientX, y: event.clientY };
        held.current = { word: box.dataset.word!, box, from: { ...at, left: box.offsetLeft, top: box.offsetTop }, at, moving: false };
        const pointer = event.pointerId;
        if (arranging) return lift(pointer);
        timer.current = window.setTimeout(() => {
          onHold();
          lift(pointer);
        }, HOLD_MS);
      },
      onPointerMove: (event: PointerEvent) => {
        const now = held.current;
        if (!now) return;
        const at = { x: event.clientX, y: event.clientY };
        if (!now.moving) {
          if (Math.hypot(at.x - now.from.x, at.y - now.from.y) > STILL_PX) drop(false);
          return;
        }
        now.at = at;
        place();
        const inside = group.current!.getBoundingClientRect();
        const [x, y] = [at.x - inside.left, at.y - inside.top];
        const over = [...group.current!.querySelectorAll<HTMLElement>("[data-word]")].find((box) => box !== now.box && x >= box.offsetLeft && x < box.offsetLeft + box.offsetWidth && y >= box.offsetTop && y < box.offsetTop + box.offsetHeight);
        if (!over) return;
        const rest = order.filter((word) => word !== now.word);
        const to = order.indexOf(over.dataset.word!);
        setLive([...rest.slice(0, to), now.word, ...rest.slice(to)]);
      },
      onPointerUp: () => drop(true),
      onPointerCancel: () => drop(false),
      // Android answers a long press with a menu.
      onContextMenu: (event: { preventDefault: () => void }) => onHold && event.preventDefault(),
    },
  };
}
