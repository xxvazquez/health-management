/** A word as it is kept: no space around it, one between its parts. */
export const tidy = (word: string) => word.trim().replace(/\s+/g, " ");

/** Whether two words are the same to a person, however they are typed. */
export const sameWord = (a: string, b: string) => tidy(a).toLowerCase() === tidy(b).toLowerCase();

/** Writes a word as it is written most often among these, or first if equally often, so that "kitchen" and "Kitchen" are one. */
export function inOneSpelling(words: string[]): (word: string) => string {
  const times = (word: string) => words.filter((other) => other === word).length;
  return (word) => words.filter((other) => sameWord(other, word)).reduce((best, other) => (times(other) > times(best) ? other : best), words.find((other) => sameWord(other, word)) ?? word);
}

const inWords = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
/** From A to Z, by the word each is known by. */
export const sortedBy = <T,>(items: T[], word: (item: T) => string): T[] => [...items].sort((a, b) => inWords.compare(word(a), word(b)));
export const isSortedBy = <T,>(items: T[], word: (item: T) => string): boolean => sortedBy(items, word).every((item, i) => item === items[i]);

/** When something needs the internet and it can't be reached. */
export const NO_CONNECTION = "No connection. Try again once you’re connected.";
