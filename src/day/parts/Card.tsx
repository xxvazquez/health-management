import { useId, type ReactNode } from "react";
import { Fold } from "./Fold";
import { Icon } from "./icons";
import { useKept } from "./Section";

/** What stands at the right of the header of a card. */
const Corner = ({ children }: { children: ReactNode }) => <div className="corner">{children}</div>;

/** Whether a card is closed, and what a tap on its header does. */
export interface Folding {
  folded?: boolean;
  onFold?: () => void;
}

/** A card on Diary or Home, open or closed as it was left. */
export function useFolding(name: string): Folding {
  const [open, turn] = useKept(`card ${name}`, true);
  return { folded: !open, onFold: turn };
}

/** One kind of record: its header, the way to edit what it offers, with any other icons before it and its trends always last, and what is inside. One that is only read has no way to edit, and can say something at the right in a `note`. With `onFold` a tap on its header opens and closes it, and with `onOpen` it is only a header that opens a calendar. */
export function Card({ title, icon, tone, tools, note, folded = false, onFold, onOpen, onEdit, onTrends, children }: { title: string; icon: ReactNode; tone: string; tools?: ReactNode; note?: ReactNode; onEdit?: () => void; onTrends?: () => void; onOpen?: () => void; children?: ReactNode } & Folding) {
  const heading = useId();
  const header = (
    <>
      {icon}
      {title}
      {note && <small>{note}</small>}
    </>
  );
  return (
    <section className={`card c-${tone}`} aria-labelledby={heading}>
      <h2 id={heading}>
        {onFold || onOpen ? (
          <Fold open={onOpen ? undefined : !folded} onTap={onOpen ?? onFold!}>
            {header}
          </Fold>
        ) : (
          header
        )}
      </h2>
      {(onEdit || tools) && (
        <Corner>
          {tools}
          {onEdit && (
            <button className="icon" aria-label={`Edit ${title.toLowerCase()}`} onClick={onEdit}>
              <Icon name="edit" />
            </button>
          )}
          {onTrends && (
            <button className="icon" aria-label={`${title} trends`} onClick={onTrends}>
              <Icon name="trends" />
            </button>
          )}
        </Corner>
      )}
      {!folded && children}
    </section>
  );
}
