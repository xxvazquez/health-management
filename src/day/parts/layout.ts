import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { prefsOf, savePrefs } from "./preferences";

/** How a person arranged a sheet made of sections. */
export interface Layout<S extends string> {
  order: S[];
  /** The archived ones. */
  hidden: S[];
  /** The archived choices of a section whose choices are fixed. */
  off: Partial<Record<S, string[]>>;
}

/** One sheet that can be arranged. */
export interface Arrangeable<S extends string> {
  /** Its name in the person's preferences. */
  name: string;
  /** Every section with its heading, in the order anyone starts with. */
  sections: Record<S, string>;
  /** Sections that start closed, unless there is something in them. */
  folded: S[];
}

export function layoutOf<S extends string>(sheet: Arrangeable<S>, preferences: Row | undefined): Layout<S> {
  const known = (value: unknown): value is S => typeof value === "string" && value in sheet.sections;
  const stored = (prefsOf(preferences)[sheet.name] ?? {}) as { order?: unknown[]; hidden?: unknown[]; off?: Layout<S>["off"] };
  const order = [...new Set((stored.order ?? []).filter(known))];
  return {
    order: [...order, ...(Object.keys(sheet.sections) as S[]).filter((section) => !order.includes(section))],
    hidden: (stored.hidden ?? []).filter(known),
    off: stored.off ?? {},
  };
}

export const saveLayout = <S extends string>(sheet: Arrangeable<S>, preferences: Row | undefined, layout: Layout<S>): Change[] => [savePrefs(preferences, { [sheet.name]: layout })];

export const FITS_BESIDE = 3;

/** The rows of the sheet: one section, or two short ones that follow each other. */
export function rowsOf<S extends string>(sections: S[], short: (section: S) => boolean): S[][] {
  const rows: S[][] = [];
  for (const section of sections) {
    const last = rows.at(-1);
    if (last?.length === 1 && short(section) && short(last[0])) last.push(section);
    else rows.push([section]);
  }
  return rows;
}

/** An arrangement in words. */
export function layoutText<S extends string>(sheet: Arrangeable<S>, layout: Layout<S>): string {
  const names = (sections: S[]) => sections.map((section) => sheet.sections[section]).join(", ");
  const left = (Object.entries(layout.off) as [S, string[]][]).filter(([, words]) => words.length).map(([section, words]) => `${sheet.sections[section]} without ${words.join(", ")}`);
  return [
    `Order: ${names(layout.order.filter((section) => !layout.hidden.includes(section)))}`,
    layout.hidden.length > 0 && `Archived: ${names(layout.hidden)}`,
    ...left,
  ]
    .filter(Boolean)
    .join(". ");
}
