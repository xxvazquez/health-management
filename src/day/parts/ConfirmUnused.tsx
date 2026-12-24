import { Confirm } from "./Sheet";

/** Asks before something that no record holds is deleted, while there is such a `thing`. */
export function ConfirmUnused<T extends { id: string; name: string }>({ thing, onDelete, onDone }: { thing: T | null; onDelete: (id: string) => void; onDone: () => void }) {
  if (!thing) return null;
  return (
    <Confirm
      question={`Delete “${thing.name}”?`}
      note="Nothing is recorded for it."
      action="Delete"
      onYes={() => {
        onDelete(thing.id);
        onDone();
      }}
      onNo={onDone}
    />
  );
}
