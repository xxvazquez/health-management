import type { ReactNode } from "react";
import { Name } from "./Name";

/** The top of a page: the name of the app, and what stands at the right of it. A screen reader says the `title` of the page. */
export function Top({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="top">
      <h1 aria-label={title}>
        <Name />
      </h1>
      {children}
    </header>
  );
}
