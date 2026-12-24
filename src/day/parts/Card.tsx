import type { ReactNode } from "react";
import { Icon } from "./icons";

/** One kind of record: its header, the way to edit what it offers, with any other icons before it, and what is inside. */
export function Card({ title, icon, tone, tools, onEdit, children }: { title: string; icon: ReactNode; tone: string; tools?: ReactNode; onEdit: () => void; children: ReactNode }) {
  return (
    <section className={`card c-${tone}`} aria-labelledby={tone}>
      <h2 id={tone}>
        {icon}
        {title}
      </h2>
      <div className="corner">
        {tools}
        <button className="icon" aria-label={`Edit ${title.toLowerCase()}`} onClick={onEdit}>
          <Icon name="edit" />
        </button>
      </div>
      {children}
    </section>
  );
}
