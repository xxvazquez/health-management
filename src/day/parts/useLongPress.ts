import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { HOLD_MS, STILL_PX } from "./useHold";

/** For a button that does something else when it is held. The click that ends it is swallowed.
 * Without a finger the menu key or a right click does the same. */
export function useLongPress(onHold: () => void) {
  const timer = useRef(0);
  const from = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);
  return {
    onPointerDown: ({ button, clientX: x, clientY: y }: PointerEvent) => {
      stop();
      held.current = false;
      if (button !== 0) return;
      from.current = { x, y };
      timer.current = window.setTimeout(() => {
        held.current = true;
        onHold();
      }, HOLD_MS);
    },
    onPointerMove: ({ clientX, clientY }: PointerEvent) => {
      if (Math.hypot(clientX - from.current.x, clientY - from.current.y) > STILL_PX) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault();
      stop();
      if (!held.current) onHold();
    },
    onClickCapture: (event: MouseEvent) => {
      if (held.current) event.stopPropagation();
      held.current = false;
    },
  };
}
