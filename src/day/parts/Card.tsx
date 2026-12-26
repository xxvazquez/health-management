import type { ReactNode } from "react";
import { Icon } from "./icons";

/** What stands at the right of the header of a card. */
export const Corner = ({ children }: { children: ReactNode }) => <div className="corner">{children}</div>;

/** One kind of record: its header, the way to edit what it offers, with any other icons before it and its trends always last, and what is inside. One that is only read has no way to edit, and can say something at the right in a `note`. While it is `busy`, what is inside puts its own answers in the Corner. */
export function Card({ title, icon, tone, tools, note, busy, onEdit, onTrends, children }: { title: string; icon: ReactNode; tone: string; tools?: ReactNode; note?: ReactNode; busy?: boolean; onEdit?: () => void; onTrends?: () => void; children: ReactNode }) {
  return (
    <section className={`card c-${tone}`} aria-labelledby={tone}>
      <h2 id={tone}>
        {icon}
        {title}
        {note && <small>{note}</small>}
      </h2>
      {!busy && onEdit && (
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
      {children}
    </section>
  );
}
