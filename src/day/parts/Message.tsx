import type { ReactNode } from "react";
import { Icon } from "./icons";

/** Something quiet to know, in the middle of the page. */
export const Quiet = ({ children }: { children: ReactNode }) => <p className="quiet">{children}</p>;

/** Every warning in the app: what is happening, in one short line beside what it is about. */
export const Hint = ({ children }: { children: ReactNode }) => (
  <p className="hint" role="alert">
    <Icon name="warning" size={16} />
    <span>{children}</span>
  </p>
);
