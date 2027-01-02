import type { ReactNode } from "react";
import { Section } from "./Section";
import { TextBox } from "./TextBox";

/** A note in the person's own words, the same for every record. `most` is how many letters there is room for.
 * `end` stands at the right of its heading, and on a card `keep` is the name it stays open or closed by. With `closed` it always starts closed. */
export const Note = ({ note, most, end, keep, closed, onNote, onEnter, onLeft }: { note: string; most?: number; end?: ReactNode; keep?: string; closed?: boolean; onNote: (note: string) => void; onEnter?: (box: HTMLTextAreaElement) => void; onLeft?: () => void }) => (
  <Section heading="Note" end={end} closed={closed} keep={closed ? null : keep}>
    <TextBox label="Note" text={note} most={most} onText={onNote} onEnter={onEnter} onLeft={onLeft} />
  </Section>
);
