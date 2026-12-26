import type { ReactNode } from "react";

/** One part of a whole, in its colour, and what to write inside when there is room. */
export interface Slice {
  tone: string;
  n: number;
  text?: string;
  /** Steps back behind the others, without its text. */
  quiet?: boolean;
}

/** From this share on its text fits. */
const ROOM = 0.08;

/** The parts side by side. */
export const Split = ({ says, slices, tall }: { says?: string; slices: Slice[]; tall?: boolean }) => (
  <span className={tall ? "split-bar tall" : "split-bar"} {...(says ? { role: "img", "aria-label": says } : { "aria-hidden": true })}>
    {slices
      .filter(({ n }) => n > 0)
      .map(({ tone, n, text, quiet }) => (
        <i key={tone} className={quiet ? `${tone} behind` : tone} style={{ flexGrow: n }}>
          {n / slices.reduce((sum, slice) => sum + slice.n, 0) >= ROOM && !quiet && text}
        </i>
      ))}
  </span>
);

/** A whole split into parts, under what it is about. `says` reads all of it aloud. */
export const Shares = ({ name, end, note, says, slices, tall }: { name?: ReactNode; end?: ReactNode; note?: ReactNode; says: string; slices: Slice[]; tall?: boolean }) => (
  <div className="shares">
    {name && (
      <p>
        {name}
        <small>{end}</small>
      </p>
    )}
    <Split says={says} slices={slices} tall={tall} />
    {note && <small>{note}</small>}
  </div>
);
