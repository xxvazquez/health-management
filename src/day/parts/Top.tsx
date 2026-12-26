import type { ReactNode } from "react";

/** The top of a page: its title, and what stands at the right of it. */
export function Top({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <header className="top">
      <h1>{title}</h1>
      {children}
    </header>
  );
}
