import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { prefsOf, savePrefs } from "./preferences";

/** How a person arranged a sheet made of sections. */
export interface Layout<S extends string> {
  order: S[];
  hidden: S[];
  /** Sections that share a row, the left one first. */
  beside: [S, S][];
  /** Choices left out of a section whose choices are fixed. */
  off: Partial<Record<S, string[]>>;
}

/** One sheet that can be arranged. */
export interface Arrangeable<S extends string> {
  /** Its name in the person's preferences. */
  name: string;
  /** Every section with its heading, in the order anyone starts with. */
  sections: Record<S, string>;
  beside: [S, S][];
  /** Sections that can be moved but never hidden. */
  always?: S[];
}

export function layoutOf<S extends string>(sheet: Arrangeable<S>, preferences: Row | undefined): Layout<S> {
  const known = (value: unknown): value is S => typeof value === "string" && value in sheet.sections;
  const stored = (prefsOf(preferences)[sheet.name] ?? {}) as { order?: unknown[]; hidden?: unknown[]; beside?: unknown[][]; off?: Layout<S>["off"] };
  const order = [...new Set((stored.order ?? []).filter(known))];
  return {
    order: [...order, ...(Object.keys(sheet.sections) as S[]).filter((section) => !order.includes(section))],
    hidden: (stored.hidden ?? []).filter(known).filter((section) => !sheet.always?.includes(section)),
    beside: stored.beside ? stored.beside.filter((pair): pair is [S, S] => pair.length === 2 && pair.every(known)) : sheet.beside,
    off: stored.off ?? {},
  };
}

export const saveLayout = <S extends string>(sheet: Arrangeable<S>, preferences: Row | undefined, layout: Layout<S>): Change[] => [savePrefs(preferences, { [sheet.name]: layout })];

export const FITS_BESIDE = 3;

/** The rows of the sheet: one section, or two that share it. They only do
 * while they follow each other and both are short enough. */
export function rowsOf<S extends string>(sections: S[], beside: [S, S][], short: (section: S) => boolean): S[][] {
  const rows: S[][] = [];
  for (const section of sections) {
    const last = rows.at(-1);
    if (last?.length === 1 && short(section) && short(last[0]) && beside.some(([a, b]) => a === last[0] && b === section)) last.push(section);
    else rows.push([section]);
  }
  return rows;
}

/** Shares or splits the row of two sections. Neither shares another afterwards. */
export function setBeside<S extends string>(layout: Layout<S>, left: S, right: S, on: boolean): Layout<S> {
  const others = layout.beside.filter((pair) => !pair.includes(left) && !pair.includes(right));
  return { ...layout, beside: on ? [...others, [left, right]] : others };
}

/** An arrangement in words. */
export function layoutText<S extends string>(sheet: Arrangeable<S>, layout: Layout<S>): string {
  const names = (sections: S[]) => sections.map((section) => sheet.sections[section]).join(", ");
  const left = (Object.entries(layout.off) as [S, string[]][]).filter(([, words]) => words.length).map(([section, words]) => `${sheet.sections[section]} without ${words.join(", ")}`);
  return [
    `Order: ${names(layout.order.filter((section) => !layout.hidden.includes(section)))}`,
    layout.hidden.length > 0 && `Hidden: ${names(layout.hidden)}`,
    layout.beside.length > 0 && `Side by side: ${layout.beside.map(([a, b]) => `${sheet.sections[a]} and ${sheet.sections[b]}`).join(", ")}`,
    ...left,
  ]
    .filter(Boolean)
    .join(". ");
}
