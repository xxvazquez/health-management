"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { Press, Word } from "./Button";
import { Icon } from "./icons";

/** Focus goes to the panel itself: on its first button, a tap would leave a ring there. */
function useOpen(dialog: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.focus();
  }, [dialog]);
}

/** The icons at the left of a sheet: with `onBack`, on a page inside it, Back comes first. */
export const Tools = ({ onBack, children }: { onBack?: () => void; children?: ReactNode }) => (
  <span className="tools">
    {onBack && (
      <button aria-label="Back" onClick={onBack}>
        <Icon name="back" />
      </button>
    )}
    {children}
  </span>
);

/** A panel over Day. Every way out of it (Done, a swipe, Escape, a tap beside
 * it, the phone's Back) asks onClose, which may decide to stay open. Done
 * stands at the right unless something else is given. */
export function Sheet({ title, icon, tone, onClose, left, right = <Word onClick={onClose}>Done</Word>, children }: { title: string; icon: ReactNode; tone: string; left?: ReactNode; right?: ReactNode; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<number | null>(null);
  const heading = useId();
  useOpen(dialog);
  const pull = (by: number) => {
    if (dialog.current) dialog.current.style.transform = by > 0 ? `translateY(${by}px)` : "";
  };
  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className={`sheet c-${tone}`}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <header
        onPointerDown={(event) => {
          if ((event.target as Element).closest("button")) return;
          drag.current = event.clientY;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => drag.current !== null && pull(event.clientY - drag.current)}
        onPointerCancel={() => {
          drag.current = null;
          pull(0);
        }}
        onPointerUp={(event) => {
          if (drag.current === null) return;
          const far = event.clientY - drag.current > 90;
          drag.current = null;
          pull(0);
          if (far) onClose();
        }}
      >
        <div>{left}</div>
        <h2 id={heading}>
          {icon}
          {title}
        </h2>
        <div>{right}</div>
      </header>
      <div className="body">{children}</div>
    </dialog>
  );
}

export function Confirm({ question, note = "This can’t be undone.", action, onYes, onNo }: { question: string; note?: string; action: string; onYes: () => void; onNo: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useOpen(dialog);
  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className="confirm"
      role="alertdialog"
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onNo();
      }}
    >
      <h2 id={heading}>{question}</h2>
      <p>{note}</p>
      <div>
        <Press onClick={onNo}>Cancel</Press>
        <Press bad onClick={onYes}>
          {action}
        </Press>
      </div>
    </dialog>
  );
}

/** Steps back that a closing sheet asked for itself, still on their way. */
let stepping = 0;
const stepBack = () => {
  stepping++;
  window.addEventListener("popstate", () => window.setTimeout(() => stepping--), { once: true });
  window.history.back();
};

/** Lets the phone's Back close what is open, instead of leaving Day. */
export function useBackCloses(open: boolean, close: () => boolean) {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!open) return;
    const mark = () => window.history.pushState({ ...window.history.state, daySheet: true }, "");
    const marking = window.setTimeout(mark);
    const back = () => {
      if (stepping) {
        // The sheet before this one closed, and may have taken this one's mark along.
        if (window.history.state?.daySheet) return;
        window.clearTimeout(marking);
        mark();
      } else if (!latest.current()) mark();
    };
    window.addEventListener("popstate", back);
    return () => {
      window.clearTimeout(marking);
      window.removeEventListener("popstate", back);
      if (window.history.state?.daySheet) stepBack();
    };
  }, [open]);
}
