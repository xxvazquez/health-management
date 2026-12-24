/** A note in the person's own words, the same for every record. `most` is how many letters there is room for. */
export const Note = ({ note, most, onNote, onLeft }: { note: string; most?: number; onNote: (note: string) => void; onLeft?: () => void }) => (
  <section>
    <h3>Note</h3>
    <textarea className="note" aria-label="Note" rows={1} value={note} maxLength={most} placeholder="Add a note" onChange={(event) => onNote(event.target.value)} onBlur={onLeft} />
  </section>
);
