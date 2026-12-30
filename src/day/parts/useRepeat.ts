import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { HOLD_MS } from "./useHold";

const EVERY_MS = 110;

/** For a button that does its work once with a tap, and again and again while it is held. `onEnd` follows when it is let go, or can go no further. */
export function useRepeat(work: () => void, onEnd: () => void, able = true) {
  const timer = useRef(0);
  const held = useRef(false);
  const latest = useRef(work);
  const ended = useRef(onEnd);
  useEffect(() => {
    latest.current = work;
    ended.current = onEnd;
  });
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);
  // A button that is off may never hear that it was let go.
  useEffect(() => {
    if (able) return;
    stop();
    if (held.current) ended.current();
  }, [able]);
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
