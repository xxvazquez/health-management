"use client";

import type { ReactNode } from "react";
import { Icon } from "./icons";
import { useRepeat } from "./useRepeat";

/** Less and more, with what they change between them. `by` says what one tap does, such as "1.25 kg". Held, they go on, and `onEnd` follows when they are let go. */
export function Stepper({ by, least, onLess, onMore, onEnd, children }: { by: string; least: boolean; onLess: () => void; onMore: () => void; onEnd: () => void; children: ReactNode }) {
  const less = useRepeat(onLess, onEnd, !least);
  const more = useRepeat(onMore, onEnd);
  return (
    <div className="stepper">
      <button className="icon" aria-label={`${by} less`} disabled={least} {...less}>
        <span className="tile"><Icon name="minus" size={16} /></span>
      </button>
      {children}
      <button className="icon" aria-label={`${by} more`} {...more}>
        <span className="tile"><Icon name="plus" size={16} /></span>
      </button>
    </div>
  );
}
