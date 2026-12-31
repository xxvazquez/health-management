import type { ReactNode } from "react";

/** Says that something is new, or how many are. */
export const NewTag = ({ children = "New" }: { children?: ReactNode }) => <small className="new-tag">{children}</small>;
