import type { ReactNode } from "react";
import { Icon } from "./icons";

/** One kind of record on Day: its header, the way to edit what it offers, and what is inside. */
export function Card({ title, icon, tone, onEdit, children }: { title: string; icon: ReactNode; tone: string; onEdit: () => void; children: ReactNode }) {
  return (
    <section className={`card c-${tone}`} aria-labelledby={tone}>
      <h2 id={tone}>
        {icon}
        {title}
      </h2>
      <button className="icon corner" aria-label={`Edit ${title.toLowerCase()}`} onClick={onEdit}>
        <Icon name="edit" />
      </button>
      {children}
    </section>
  );
}
