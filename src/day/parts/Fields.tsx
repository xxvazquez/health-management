import type { MouseEvent, ReactNode, RefObject } from "react";
import { Hint } from "./Message";
import type { useWord } from "./useWord";

/** Rows to fill in: what each asks for at the left, the field beside it. */
export function Fields({ children }: { children: ReactNode }) {
  return <div className="fields">{children}</div>;
}

/** A tap anywhere in a row with a menu opens it, also beside the menu itself. Where a browser can't do that, the row does what it does by itself. */
const openMenu = (event: MouseEvent<HTMLLabelElement>) => {
  const menu = event.currentTarget.querySelector("select");
  if (!menu?.showPicker || (event.target as Element).closest("select, input, button")) return;
  event.preventDefault();
  menu.focus();
  if (!menu.disabled) menu.showPicker();
};

/** `note` is something quiet to know, below what is asked for. `end` is written after what is typed, and `wrong` right below it. */
export function Field({ label, note, end, wrong, children }: { label: string; note?: string | false; end?: string; wrong?: string | null; children: ReactNode }) {
  return (
    <>
      <label data-end={end} onClick={openMenu}>
        <span>{label}</span>
        {children}
      </label>
      {note && <small>{note}</small>}
      {wrong && <Hint>{wrong}</Hint>}
    </>
  );
}

/** The name of something, the first thing asked for in a form. */
export function NameField({ name, note, field }: { name: ReturnType<typeof useWord>; note?: string | false; field?: RefObject<HTMLInputElement | null> }) {
  return (
    <Field label="Name" note={note} wrong={name.wrong}>
      <input ref={field} placeholder="Type a name" aria-invalid={name.wrong !== null} value={name.word} enterKeyHint="done" autoComplete="off" onChange={(event) => name.type(event.target.value)} />
    </Field>
  );
}
