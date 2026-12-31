import type { ReactNode, RefObject } from "react";
import { Hint } from "./Message";
import type { useWord } from "./useWord";

/** Rows to fill in: what each asks for at the left, the field beside it. */
export function Fields({ children }: { children: ReactNode }) {
  return <div className="fields">{children}</div>;
}

/** `end` is written after what is typed, and `wrong` right below it. */
export function Field({ label, end, wrong, children }: { label: string; end?: string; wrong?: string | null; children: ReactNode }) {
  return (
    <>
      <label data-end={end}>
        <span>{label}</span>
        {children}
      </label>
      {wrong && <Hint>{wrong}</Hint>}
    </>
  );
}

/** The name of something, the first thing asked for in a form. */
export function NameField({ name, field }: { name: ReturnType<typeof useWord>; field?: RefObject<HTMLInputElement | null> }) {
  return (
    <Field label="Name" wrong={name.wrong}>
      <input ref={field} placeholder="Type a name" aria-invalid={name.wrong !== null} value={name.word} enterKeyHint="done" autoComplete="off" onChange={(event) => name.type(event.target.value)} />
    </Field>
  );
}
