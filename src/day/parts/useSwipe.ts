import { useRef, type MouseEvent, type PointerEvent } from "react";

/** How far a finger goes sideways before it is a swipe and no longer a tap. */
const FAR = 48;

/** A swipe sideways: to the right `onSwipe` gets -1, for what came before, and to the left 1. What is under the finger isn't tapped by it. The element needs `touch-action: pan-y`. */
export function useSwipe(onSwipe: (way: -1 | 1) => void) {
  const from = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  return {
    onPointerDown: ({ isPrimary, clientX: x, clientY: y }: PointerEvent) => {
      from.current = isPrimary ? { x, y } : null;
      swiped.current = false;
    },
    onPointerUp: ({ clientX, clientY }: PointerEvent) => {
      if (!from.current) return;
      const across = clientX - from.current.x;
      const down = clientY - from.current.y;
      from.current = null;
      if (Math.abs(across) < FAR || Math.abs(across) < 2 * Math.abs(down)) return;
      swiped.current = true;
      onSwipe(across > 0 ? -1 : 1);
    },
    onPointerCancel: () => {
      from.current = null;
    },
    onClickCapture: (event: MouseEvent) => {
      if (swiped.current) event.stopPropagation();
      swiped.current = false;
    },
  };
}
