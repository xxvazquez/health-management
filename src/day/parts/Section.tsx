"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { Fold } from "./Fold";
import { turnedParts, turnPart } from "./preferences";
import { useChanges } from "./useSaving";

const Kept = createContext<{ turned: Record<string, boolean | undefined>; turn: (name: string) => void } | null>(null);
/** Keeps which parts inside are open or closed as they were left, on every device of the person. */
export function KeepSections({ children }: { children: ReactNode }) {
  const { rows, read } = useData();
  const { change } = useChanges();
  /** What was turned here, at once and whatever arrives meanwhile. */
  const [here, setHere] = useState<Record<string, boolean>>({});
  const turned = { ...turnedParts(rows("user_preferences")[0]), ...here };
  const turn = (name: string) => {
    const next = !turned[name];
    setHere((now) => ({ ...now, [name]: next }));
    void change(async () => [turnPart((await read("user_preferences"))[0], name, next)]);
  };
  return <Kept value={{ turned, turn }}>{children}</Kept>;
}

/** What the headings of a window are kept by. */
export const InWindow = createContext<string | undefined>(undefined);

/** Whether something is open, and what turns it. It starts as `start`, and with a `name` it stays as it was left. */
export function useKept(name: string | undefined, start: boolean): [boolean, () => void] {
  const kept = useContext(Kept);
  const [open, setOpen] = useState(start);
  if (!name || !kept) return [open, () => setOpen(!open)];
  return [kept.turned[name] ? !start : start, () => kept.turn(name)];
}

/** A group with a band above it, or a `small` one inside another with a paler band. Every one opens and closes with a tap on its name, wherever it is.
 * `end` stands at the right of the name, and only while it is open, or always if it is `steady`. It starts open unless `closed`, or as it was left with a name of its own to `keep` it by. In a window its heading is that name, unless `keep` is null. */
export function Section({ heading, end, steady = false, closed = false, small = false, label, className, keep, children }: { heading: ReactNode; end?: ReactNode; steady?: boolean; closed?: boolean; small?: boolean; label?: string; className?: string; keep?: string | null; children: ReactNode }) {
  const inside = useContext(InWindow);
  const [open, turn] = useKept(keep === undefined && inside && typeof heading === "string" ? `${inside} ${heading}` : (keep ?? undefined), !closed);
  const name = (
    <Fold open={open} onTap={turn}>
      {heading}
    </Fold>
  );
  return (
    <section aria-label={label} className={className}>
      {small ? (
        <h4>
          {name}
          {(open || steady) && end}
        </h4>
      ) : (
        <h3>
          {name}
          {(open || steady) && end}
        </h3>
      )}
      {open && children}
    </section>
  );
}

/** Buttons at the right of a heading, which keep it as slim as it is. */
export const OnBand = ({ children }: { children: ReactNode }) => <span className="on-band">{children}</span>;
