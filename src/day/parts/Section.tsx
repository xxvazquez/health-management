"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "./icons";

/** A group with a band above it. Every one opens and closes with a tap on its name, wherever it is.
 * `end` stands at the right of the name, and only while it is open. It starts open unless `closed`. */
export function Section({ heading, end, closed = false, label, className, children }: { heading: ReactNode; end?: ReactNode; closed?: boolean; label?: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(!closed);
  return (
    <section aria-label={label} className={className}>
      <h3>
        <button className="fold" aria-expanded={open} onClick={() => setOpen(!open)}>
          {heading}
          <Icon name="next" size={16} />
        </button>
        {open && end}
      </h3>
      {open && children}
    </section>
  );
}

/** Buttons at the right of a heading, which keep it as slim as it is. */
export const OnBand = ({ children }: { children: ReactNode }) => <span className="on-band">{children}</span>;
