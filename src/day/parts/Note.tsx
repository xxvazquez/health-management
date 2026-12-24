import type { ReactNode } from "react";
import { Heading } from "./Heading";

/** A note in the person's own words, the same for every record. `most` is how many letters there is room for.
 * `end` stands at the right of its heading. */
export const Note = ({ note, most, end, onNote, onLeft }: { note: string; most?: number; end?: ReactNode; onNote: (note: string) => void; onLeft?: () => void }) => (
  <section>
    <Heading end={end}>Note</Heading>
    <textarea className="note" aria-label="Note" rows={1} value={note} maxLength={most} onChange={(event) => onNote(event.target.value)} onBlur={onLeft} />
  </section>
);
