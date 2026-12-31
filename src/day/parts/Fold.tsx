import type { ReactNode } from "react";
import { Icon } from "./icons";

/** The name of what a tap opens and closes, with an arrow at the right. Without `open` it opens a calendar, whose icon stands there. */
export const Fold = ({ open, onTap, children }: { open?: boolean; onTap: () => void; children: ReactNode }) => (
  <button className="fold" aria-expanded={open} aria-haspopup={open === undefined ? "dialog" : undefined} onClick={onTap}>
    {children}
    {open === undefined ? <Icon name="calendar" /> : <Icon name="next" size={16} />}
  </button>
);
