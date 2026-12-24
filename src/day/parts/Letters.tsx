import { tidy } from "./words";

/** A name in two letters. */
export function initials(name: string): string {
  const words = tidy(name).split(" ");
  const letters = words.length > 1 ? words.slice(0, 2).map((word) => [...word][0]) : [...words[0]].slice(0, 2);
  return letters.length ? letters[0].toUpperCase() + letters.slice(1).join("").toLowerCase() : "";
}

/** Stands for something without a drawing. */
export const Letters = ({ name }: { name: string }) => <span className="letters">{initials(name)}</span>;
