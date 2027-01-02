import type { RefObject } from "react";

/** The field at the top of a list, which shows less of it with every letter. */
export const SearchBox = ({ label, text, field, onText }: { label: string; text: string; field?: RefObject<HTMLInputElement | null>; onText: (text: string) => void }) => (
  <div className="search">
    <input ref={field} type="search" aria-label={label} placeholder="Search" value={text} enterKeyHint="search" autoComplete="off" onChange={(event) => onText(event.target.value)} />
  </div>
);
