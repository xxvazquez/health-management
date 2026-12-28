import type { ReactNode } from "react";
import { Value } from "./Row";

/** One part of a whole, in its colour, and what to write inside when there is room. */
export interface Slice {
  tone: string;
  n: number;
  text?: string;
  /** Steps back behind the others, without its text. */
  quiet?: boolean;
}

/** From this share on its text fits. */
export const ROOM = 0.08;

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

/** The name of a whole. At its right stands the answer, its `value`, and what is only said about it, its `end`. */
export const Titled = ({ name, value, end }: { name: ReactNode; value?: ReactNode; end?: ReactNode }) => (
  <p>
    {name}
    <span>
      {value && <Value>{value}</Value>} {end && <small>{end}</small>}
    </span>
  </p>
);

/** What a whole and its parts stand in. */
export const Whole = ({ look = "", children }: { look?: string; children: ReactNode }) => <div className={`shares ${look}`}>{children}</div>;

/** A whole split into parts, under what it is about. `says` reads all of it aloud. */
export const Shares = ({ name, value, end, note, says, slices, tall }: { name?: ReactNode; value?: ReactNode; end?: ReactNode; note?: ReactNode; says: string; slices: Slice[]; tall?: boolean }) => (
  <Whole>
    {name && <Titled name={name} value={value} end={end} />}
    <Split says={says} slices={slices} tall={tall} />
    {note && <small>{note}</small>}
  </Whole>
);
