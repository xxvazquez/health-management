import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { HOLD_MS } from "./useHold";

const EVERY_MS = 110;

/** For a button that does its work once with a tap, and again and again while it is held. `onEnd` follows when it is let go. */
export function useRepeat(work: () => void, onEnd: () => void) {
  const timer = useRef(0);
  const held = useRef(false);
  const latest = useRef(work);
  useEffect(() => {
    latest.current = work;
  });
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);
  const again = () => {
    held.current = true;
    latest.current();
    timer.current = window.setTimeout(again, EVERY_MS);
  };
  const end = () => {
    stop();
    if (held.current) onEnd();
  };
  return {
    onPointerDown: ({ button }: PointerEvent) => {
      stop();
      held.current = false;
      if (button === 0) timer.current = window.setTimeout(again, HOLD_MS);
    },
    onPointerUp: end,
    onPointerLeave: end,
    onPointerCancel: end,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    onClick: () => {
      if (!held.current) {
        latest.current();
        onEnd();
      }
      held.current = false;
    },
  };
}
