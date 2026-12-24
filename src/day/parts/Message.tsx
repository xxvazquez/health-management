import type { ReactNode } from "react";

/** Something quiet to know, in the middle of the page. */
export const Quiet = ({ children }: { children: ReactNode }) => <p className="quiet">{children}</p>;

/** What is wrong with something just entered. */
export const Hint = ({ children }: { children: ReactNode }) => (
  <p className="hint" role="alert">
    {children}
  </p>
);
