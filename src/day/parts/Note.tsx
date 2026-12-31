import type { ReactNode } from "react";
import { Section } from "./Section";
import { TextBox } from "./TextBox";

/** A note in the person's own words, the same for every record. `most` is how many letters there is room for.
 * `end` stands at the right of its heading. */
export const Note = ({ note, most, end, onNote, onLeft }: { note: string; most?: number; end?: ReactNode; onNote: (note: string) => void; onLeft?: () => void }) => (
  <Section heading="Note" end={end}>
    <TextBox label="Note" text={note} most={most} onText={onNote} onLeft={onLeft} />
  </Section>
);
