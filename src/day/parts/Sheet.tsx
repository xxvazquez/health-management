"use client";

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { Press, Word } from "./Button";
import { Icon } from "./icons";

/** Focus goes to the panel itself: on its first button, a tap would leave a ring there. */
function useOpen(dialog: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.focus();
  }, [dialog]);
}

/** Slides a closed sheet out from where the finger left it. It is gone by then: this is only its picture. */
function useSlideOut(dialog: RefObject<HTMLDialogElement | null>) {
  useLayoutEffect(() => {
    const sheet = dialog.current;
    const home = sheet?.parentElement;
    return () =>
      queueMicrotask(() => {
        if (!sheet?.animate || !home?.isConnected || sheet.isConnected || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        sheet.inert = true;
        sheet.ariaHidden = "true";
        sheet.classList.add("leaving");
        home.append(sheet);
        sheet.animate({ transform: "translateY(100%)" }, { duration: 220, easing: "ease-in", fill: "forwards" }).finished.finally(() => sheet.remove());
      });
  }, [dialog]);
}

/** Keeps a sheet as high as it has been, so its buttons stay where they are when something in it closes. Another `page` starts afresh. */
function useSteady(dialog: RefObject<HTMLDialogElement | null>, page?: string) {
  useEffect(() => {
    const sheet = dialog.current;
    if (!sheet || typeof ResizeObserver === "undefined") return;
    let highest = 0;
    const watch = new ResizeObserver(([{ borderBoxSize }]) => {
      const height = borderBoxSize[0].blockSize;
      if (height <= highest) return;
      highest = height;
      sheet.style.setProperty("--least", `${highest}px`);
    });
    watch.observe(sheet);
    return () => {
      watch.disconnect();
      sheet.style.removeProperty("--least");
    };
  }, [dialog, page]);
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

/** The left of the sheet of one record: Cancel while it is new, then Delete, and Edit while it is only read. */
export const RecordTools = ({ fresh, editing, onCancel, onDelete, onEdit }: { fresh: boolean; editing: boolean; onCancel: () => void; onDelete: () => void; onEdit: () => void }) =>
  fresh ? (
    <Word onClick={onCancel}>Cancel</Word>
  ) : (
    <Tools>
      <button aria-label="Delete" onClick={onDelete}>
        <Icon name="bin" />
      </button>
      {!editing && (
        <button aria-label="Edit" onClick={onEdit}>
          <Icon name="pencil" />
        </button>
      )}
    </Tools>
  );

/** A panel over Day. Every way out of it (Done, a swipe, Escape, a tap beside
 * it, the phone's Back) asks onClose, which may decide to stay open. Done
 * stands at the right unless something else is given, with `also` before it.
 * One that shows a page of its own in the same sheet names it in `page`, and gets the height of each. */
export function Sheet({ page, title, icon, tone, onClose, left, also, right = <>{also}<Word onClick={onClose}>Done</Word></>, children }: { page?: string; title: string; icon: ReactNode; tone: string; left?: ReactNode; also?: ReactNode; right?: ReactNode; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<number | null>(null);
  const heading = useId();
  useOpen(dialog);
  useSlideOut(dialog);
  useSteady(dialog, page);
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

/** A small window over everything, with a question or something to fill in.
 * With a `tone` its title stands on a band of that colour, as on a sheet, with room for icons at its `left`. */
export function Window({ title, tone, left, role, onCancel, children }: { title: string; tone?: string; left?: ReactNode; role?: "alertdialog"; onCancel: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useOpen(dialog);
  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className={`window${tone ? ` headed c-${tone}` : ""}`}
      role={role}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }}
    >
      {left}
      <h2 id={heading}>{title}</h2>
      {children}
    </dialog>
  );
}

/** The two buttons that end a window. Without `onYes` the second sends its form. */
export function Answers({ action, refuse = "Cancel", danger, disabled, onYes, onNo }: { action: string; refuse?: string; danger?: boolean; disabled?: boolean; onYes?: () => void; onNo: () => void }) {
  return (
    <div className="answers">
      <Press onClick={onNo}>{refuse}</Press>
      <Press main={!danger} bad={danger} submit={!onYes} disabled={disabled} onClick={onYes}>
        {action}
      </Press>
    </div>
  );
}

/** Asks before something happens. In red, unless it can be undone. */
export function Confirm({ question, note = "This can’t be undone.", action, refuse, undoable, onYes, onNo }: { question: string; note?: string; action: string; refuse?: string; undoable?: boolean; onYes: () => void; onNo: () => void }) {
  return (
    <Window title={question} role="alertdialog" onCancel={onNo}>
      <p>{note}</p>
      <Answers action={action} refuse={refuse} danger={!undoable} onYes={onYes} onNo={onNo} />
    </Window>
  );
}

/** Asks before something is archived, wherever that is done. */
export const ConfirmArchive = ({ name, onYes, onNo }: { name: string; onYes: () => void; onNo: () => void }) => (
  <Confirm question={`Archive “${name}”?`} note="Your records keep it, and you can bring it back." action="Archive" undoable onYes={onYes} onNo={onNo} />
);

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
