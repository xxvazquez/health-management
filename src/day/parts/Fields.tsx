import type { ReactNode } from "react";

/** Rows to fill in: what each asks for at the left, the field beside it. */
export function Fields({ children }: { children: ReactNode }) {
  return <div className="fields">{children}</div>;
}

/** `end` is written after what is typed. */
export function Field({ label, end, children }: { label: string; end?: string; children: ReactNode }) {
  return (
    <label data-end={end}>
      <span>{label}</span>
      {children}
    </label>
  );
}
