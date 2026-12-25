import type { ReactNode } from "react";
import { Icon } from "./icons";

/** What stands at the right of the header of a card. */
export const Corner = ({ children }: { children: ReactNode }) => <div className="corner">{children}</div>;

/** One kind of record: its header, the way to edit what it offers, with any other icons before it, and what is inside. While it is `busy`, what is inside puts its own answers in the Corner. */
export function Card({ title, icon, tone, tools, busy, onEdit, children }: { title: string; icon: ReactNode; tone: string; tools?: ReactNode; busy?: boolean; onEdit: () => void; children: ReactNode }) {
  return (
    <section className={`card c-${tone}`} aria-labelledby={tone}>
      <h2 id={tone}>
        {icon}
        {title}
      </h2>
      {!busy && (
        <Corner>
          {tools}
          <button className="icon" aria-label={`Edit ${title.toLowerCase()}`} onClick={onEdit}>
            <Icon name="edit" />
          </button>
        </Corner>
      )}
      {children}
    </section>
  );
}
