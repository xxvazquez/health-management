import type { ReactNode } from "react";
import { Hint } from "./Message";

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
