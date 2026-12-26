"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Fold } from "./Fold";

const Kept = createContext<Map<string, boolean> | null>(null);
/** Remembers which groups inside are open for as long as the app is, so that they are as they were left after looking at another place. */
export function KeepSections({ children }: { children: ReactNode }) {
  const [kept] = useState(() => new Map<string, boolean>());
  return <Kept value={kept}>{children}</Kept>;
}

/** A group with a band above it. Every one opens and closes with a tap on its name, wherever it is.
 * `end` stands at the right of the name, and only while it is open, or always if it is `steady`. It starts open unless `closed`, or as it was left with a name of its own to `keep` it by. */
export function Section({ heading, end, steady = false, closed = false, label, className, keep, children }: { heading: ReactNode; end?: ReactNode; steady?: boolean; closed?: boolean; label?: string; className?: string; keep?: string; children: ReactNode }) {
  const kept = useContext(Kept);
  const [open, setOpen] = useState((keep ? kept?.get(keep) : undefined) ?? !closed);
  const turn = () => {
    if (keep) kept?.set(keep, !open);
    setOpen(!open);
  };
  return (
    <section aria-label={label} className={className}>
      <h3>
        <Fold open={open} onTap={turn}>
          {heading}
        </Fold>
        {(open || steady) && end}
      </h3>
      {open && children}
    </section>
  );
}

/** Buttons at the right of a heading, which keep it as slim as it is. */
export const OnBand = ({ children }: { children: ReactNode }) => <span className="on-band">{children}</span>;
