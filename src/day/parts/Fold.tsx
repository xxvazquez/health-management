import type { ReactNode } from "react";
import { Icon } from "./icons";

/** The name of what a tap opens and closes, with an arrow at the right. */
export const Fold = ({ open, onTap, children }: { open: boolean; onTap: () => void; children: ReactNode }) => (
  <button className="fold" aria-expanded={open} onClick={onTap}>
    {children}
    <Icon name="next" size={16} />
  </button>
);
