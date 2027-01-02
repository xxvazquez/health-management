"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

/** How near the edge a held row scrolls, and by how much each time. */
const EDGE = 64;
const STEP = 7;
function scrollerOf(element: HTMLElement | undefined): HTMLElement | null {
  for (let one = element?.parentElement; one; one = one.parentElement) {
    if (one.scrollHeight > one.clientHeight && /auto|scroll/.test(getComputedStyle(one).overflowY)) return one;
  }
  return null;
}

/** Drag-to-reorder for a short vertical list, by a grip handle — touch,
 * mouse, or the arrow keys once the grip has focus. The list reorders live
 * while dragging; `onCommit` gets the final order once, on release, and
 * only if it changed. Rows register their element with `rowRef` so the drop
 * position can be measured. Near the top or bottom of what scrolls, a held
 * row scrolls it. `settle` puts a row that can't stay where it is held at
 * the nearest place where it can. */
export function useDragReorder(keys: readonly string[], onCommit: (next: string[]) => void, settle: (next: string[]) => string[] = (next) => next) {
  const [order, setOrderState] = useState<string[]>([...keys]);
  const [dragging, setDragging] = useState<string | null>(null);
  const rows = useRef(new Map<string, HTMLElement>());
  // Pointer moves arrive faster than re-renders; the ref holds the latest.
  const orderRef = useRef(order);
  function setOrder(next: string[]) {
    orderRef.current = next;
    setOrderState(next);
  }

  // Follow the list from outside while nothing is being dragged.
  const keysSignature = keys.join("\u0000");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors the prop list between drags
    if (!dragging) setOrder([...keys]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysSignature]);

  function commit(next: string[]) {
    if (next.join("\u0000") !== keysSignature) onCommit(next);
  }

  function moveTo(key: string, clientY: number) {
    const others = orderRef.current.filter((k) => k !== key);
    // Land just after the last row on screen that the pointer has passed.
    // Keys with no row (a list can hide some, like empty categories) can't
    // be measured, so they keep their place relative to the visible ones
    // instead of throwing the count off.
    let index = 0;
    others.forEach((k, i) => {
      const rect = rows.current.get(k)?.getBoundingClientRect();
      if (rect && clientY > rect.top + rect.height / 2) index = i + 1;
    });
    const next = settle([...others.slice(0, index), key, ...others.slice(index)]);
    if (next.join("\u0000") !== orderRef.current.join("\u0000")) setOrder(next);
  }

  // While a row is held, follow the pointer on the whole window rather than
  // on the grip: reordering moves the grip's element in the page, and a
  // browser can drop pointer capture when that happens, which left a drag
  // stuck after a single step.
  useEffect(() => {
    if (!dragging) return;
    let y: number | null = null;
    const move = (e: globalThis.PointerEvent) => {
      y = e.clientY;
      moveTo(dragging, y);
    };
    const box = scrollerOf(rows.current.get(dragging));
    const scroll = window.setInterval(() => {
      if (!box || y === null) return;
      const { top, bottom } = box.getBoundingClientRect();
      const step = y < top + EDGE ? -STEP : y > Math.min(bottom, window.innerHeight) - EDGE ? STEP : 0;
      const before = box.scrollTop;
      box.scrollTop += step;
      if (box.scrollTop !== before) moveTo(dragging, y);
    }, 16);
    const up = () => {
      setDragging(null);
      commit(orderRef.current);
    };
    const cancel = () => {
      setDragging(null);
      setOrder([...keys]);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.clearInterval(scroll);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rebinds per drag, not per render
  }, [dragging]);

  function handleProps(key: string) {
    return {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        e.preventDefault();
        setDragging(key);
      },
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        e.preventDefault();
        // Step past neighbours that aren't on screen, so one press moves one visible row.
        const i = order.indexOf(key);
        const dir = e.key === "ArrowUp" ? -1 : 1;
        let j = i + dir;
        while (j >= 0 && j < order.length && !rows.current.has(order[j])) j += dir;
        if (j < 0 || j >= order.length) return;
        const others = order.filter((k) => k !== key);
        let at = others.indexOf(order[j]) + (dir > 0 ? 1 : 0);
        const put = () => settle([...others.slice(0, at), key, ...others.slice(at)]);
        // Past a heading it may settle where it was, so it goes on until it has moved.
        while (put().join("\u0000") === order.join("\u0000") && at + dir >= 0 && at + dir <= others.length) at += dir;
        const next = put();
        setOrder(next);
        commit(next);
      },
      style: { touchAction: "none" as const, cursor: dragging === key ? "grabbing" : "grab" },
    };
  }

  function rowRef(key: string) {
    return (el: HTMLElement | null) => {
      if (el) rows.current.set(key, el);
      else rows.current.delete(key);
    };
  }

  return { order, dragging, handleProps, rowRef };
}
