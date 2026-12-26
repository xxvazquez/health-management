import { useState, type ReactNode } from "react";
import { Fold } from "./Fold";
import { Icon } from "./icons";

/** What stands at the right of the header of a card. */
const Corner = ({ children }: { children: ReactNode }) => <div className="corner">{children}</div>;

/** Whether a card is closed, and what a tap on its header does. */
export interface Folding {
  folded?: boolean;
  onFold?: () => void;
}

/** A card on Day or Shared, open until its header is tapped. It stays closed while the app is open. */
export function useFolding(): Folding {
  const [folded, setFolded] = useState(false);
  return { folded, onFold: () => setFolded((now) => !now) };
}

/** One kind of record: its header, the way to edit what it offers, with any other icons before it and its trends always last, and what is inside. One that is only read has no way to edit, and can say something at the right in a `note`. With `onFold` a tap on its header opens and closes it. */
export function Card({ title, icon, tone, tools, note, folded = false, onFold, onEdit, onTrends, children }: { title: string; icon: ReactNode; tone: string; tools?: ReactNode; note?: ReactNode; onEdit?: () => void; onTrends?: () => void; children: ReactNode } & Folding) {
  const header = (
    <>
      {icon}
      {title}
      {note && <small>{note}</small>}
    </>
  );
  return (
    <section className={`card c-${tone}`} aria-labelledby={tone}>
      <h2 id={tone}>
        {onFold ? (
          <Fold open={!folded} onTap={onFold}>
            {header}
          </Fold>
        ) : (
          header
        )}
      </h2>
      {onEdit && (
        <Corner>
          {tools}
          <button className="icon" aria-label={`Edit ${title.toLowerCase()}`} onClick={onEdit}>
            <Icon name="edit" />
          </button>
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
