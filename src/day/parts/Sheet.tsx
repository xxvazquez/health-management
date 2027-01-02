"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { useBackCloses } from "./back";
import { Press, Word } from "./Button";
import { Icon } from "./icons";
import { InWindow } from "./Section";
import { isReady } from "./TextBox";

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
        sheet.animate({ transform: "translateY(calc(100% + var(--lift)))" }, { duration: 220, easing: "ease-in", fill: "forwards" }).finished.finally(() => sheet.remove());
      });
  }, [dialog]);
}

/** Keeps a sheet as high as it has been, so a field to search in stays where it is while less is found. */
function useSteady(dialog: RefObject<HTMLDialogElement | null>, on: boolean) {
  useEffect(() => {
    const sheet = dialog.current;
    if (!on || !sheet || typeof ResizeObserver === "undefined") return;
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
  }, [dialog, on]);
}

/** Lifts a sheet that opens lower than half the screen, so that its buttons aren't at the very edge of the phone. It keeps its place while it grows, and goes down once there is more in it than fits above that. */
function useLift(dialog: RefObject<HTMLDialogElement | null>, on: boolean) {
  useEffect(() => {
    const sheet = dialog.current;
    if (!on || !sheet || sheet.offsetHeight > window.innerHeight / 2) return;
    sheet.classList.add("high");
    const lower = () => sheet.classList.remove("high");
    if (typeof ResizeObserver === "undefined") return lower;
    const watch = new ResizeObserver(() => {
      if (sheet.offsetHeight < Math.floor(parseFloat(getComputedStyle(sheet).maxHeight))) return;
      lower();
      watch.disconnect();
    });
    watch.observe(sheet);
    return () => {
      watch.disconnect();
      // One that closes slides out from where it is.
      if (sheet.isConnected) lower();
    };
  }, [dialog, on]);
}

/** Keeps a sheet between the top of what is seen and the keyboard. Where the keyboard makes the page itself lower, there is nothing to do. */
function useAboveKeyboard(dialog: RefObject<HTMLDialogElement | null>, on: boolean) {
  useEffect(() => {
    const seen = window.visualViewport;
    const sheet = dialog.current;
    if (!on || !seen || !sheet) return;
    const at = window.scrollY;
    let covered = false;
    const fit = () => {
      // An iPhone also moves the page up, by `offsetTop`, so less of the sheet is covered, but no more of it is seen.
      const hidden = seen.scale === 1 ? Math.max(0, window.innerHeight - seen.height) : 0;
      sheet.style.setProperty("--keyboard", `${Math.max(0, hidden - seen.offsetTop)}px`);
      sheet.style.setProperty("--seen", hidden ? `${seen.height}px` : "");
      // It scrolls the page behind as well. That goes back once the keyboard is gone, and not while it still opens.
      if (covered && !hidden) window.scrollTo(0, at);
      covered = hidden > 0;
    };
    fit();
    seen.addEventListener("resize", fit);
    seen.addEventListener("scroll", fit);
    return () => {
      seen.removeEventListener("resize", fit);
      seen.removeEventListener("scroll", fit);
    };
  }, [dialog, on]);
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

/** The left of the sheet of one record: Cancel while it is new, then Delete, and Edit while it is only read. A plus after them, as in every header, adds another. */
export const RecordTools = ({ fresh, editing, onCancel, onDelete, onEdit, add }: { fresh: boolean; editing: boolean; onCancel: () => void; onDelete: () => void; onEdit: () => void; add?: { says: string; onAdd: () => void } }) =>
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
      {add && (
        <button aria-label={add.says} onClick={add.onAdd}>
          <Icon name="plus" />
        </button>
      )}
    </Tools>
  );

/** A panel over Day. Every way out of it (Done, a swipe, Escape, a tap beside
 * it, the phone's Back) asks onClose, which may decide to stay open. Done
 * stands at the right unless something else is given, with `also` before it.
 * It is as high as what is in it, a low one stands higher on the screen, and with `steady` never lower than it has been.
 * `foot` stays at its bottom, above the keyboard, and one for `writing` takes all the room there is above that. `onEnter` is what Enter does in a field.
 * With `onBack`, on such a page, the phone's Back leads there instead of closing. */
export function Sheet({ steady = false, writing = false, title, icon, tone, onClose, onBack = onClose, left, also, foot, onEnter, right = <>{also}<Word onClick={onClose}>Done</Word></>, children }: { steady?: boolean; writing?: boolean; title: string; icon: ReactNode; tone: string; left?: ReactNode; also?: ReactNode; foot?: ReactNode; right?: ReactNode; onClose: () => void; onBack?: () => void; onEnter?: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  /** Whether the press began beside the sheet: one that only ends there never closes it. */
  const outside = useRef(true);
  const drag = useRef<number | null>(null);
  const heading = useId();
  useOpen(dialog);
  useSlideOut(dialog);
  useLift(dialog, !steady && !writing && foot === undefined);
  useSteady(dialog, steady);
  useAboveKeyboard(dialog, writing || foot !== undefined);
  useBackCloses(true, onBack);
  const onKey = (event: KeyboardEvent) => {
    if (!onEnter || !isReady(event)) return;
    if (event.target instanceof HTMLTextAreaElement) event.preventDefault();
    onEnter();
  };
  const pull = (by: number) => {
    if (dialog.current) dialog.current.style.transform = by > 0 ? `translateY(${by}px)` : "";
  };
  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className={`sheet c-${tone}${writing ? " writing" : ""}`}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        outside.current = event.target === dialog.current;
      }}
      onClick={(event) => event.target === dialog.current && outside.current && onClose()}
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
      <div className="body" onKeyDown={onKey}>
        <InWindow value={`in ${tone}`}>{children}</InWindow>
      </div>
      {foot && <div className="foot" onKeyDown={onKey}>{foot}</div>}
    </dialog>
  );
}

/** A small window over everything, with a question. */
function Window({ title, role, onCancel, children }: { title: string; role?: "alertdialog"; onCancel: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useOpen(dialog);
  useBackCloses(true, onCancel);
  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className="window"
      role={role}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }}
    >
      <h2 id={heading}>{title}</h2>
      {children}
    </dialog>
  );
}

/** What ends a window: a box that leaves it, and the one it is for. */
function Answers({ action, refuse = "Cancel", danger, onYes, onNo }: { action: string; refuse?: string; danger?: boolean; onYes: () => void; onNo: () => void }) {
  return (
    <div className="answers">
      <Press onClick={onNo}>{refuse}</Press>
      <Press main={!danger} bad={danger} onClick={onYes}>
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

/** Ways out that ask first while something typed or chosen would be lost. `asking` is the question, to stand beside what is being left. */
export function useDiscard(changed: () => boolean) {
  const [next, setNext] = useState<(() => void) | null>(null);
  const leave = (then: () => void) => (changed() ? setNext(() => then) : then());
  const asking = next && (
    <Confirm
      question="Discard your changes?"
      note="They aren’t saved yet."
      action="Discard"
      refuse="Keep editing"
      onYes={() => {
        setNext(null);
        next();
      }}
      onNo={() => setNext(null)}
    />
  );
  return { leave, asking };
}
