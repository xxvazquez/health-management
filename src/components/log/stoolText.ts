import type { RawStoolLog } from "@/lib/types";

/** The most recent bowel movement on or before `date` — Log reads back
 * the day being viewed, so a past day never shows a later entry. */
export function lastStoolOnOrBefore(stoolLogs: RawStoolLog[], date: string): RawStoolLog | null {
  let last: RawStoolLog | null = null;
  for (const s of stoolLogs) {
    if (s.date > date) continue;
    if (!last || s.date > last.date || (s.date === last.date && s.loggedAt > last.loggedAt)) last = s;
  }
  return last;
}

/** A stored stool value as shown on screen: sentence case, with
 * "Partly floats" for the stored "Partially Floats". The stored words
 * themselves are left as they are. */
export function stoolLabel(value: string): string {
  if (value === "Partially Floats") return "Partly floats";
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

/** Plain words for the standard Bristol bands (1–2 hard, 3–4 normal, 5–7
 * loose), one per band present — a mixed movement reads "Hard, Normal". */
export function bristolHeadline(scores: number[]): string {
  const bands: string[] = [];
  for (const s of [...scores].sort((a, b) => a - b)) {
    const band = s <= 2 ? "Hard" : s <= 4 ? "Normal" : "Loose";
    if (!bands.includes(band)) bands.push(band);
  }
  return `${scores.length > 1 ? "Types" : "Type"} ${scores.join(", ")} · ${bands.join(", ")}`;
}

/** One movement in words: "Type 1, small, 15 min". */
export function stoolLine(entry: RawStoolLog): string {
  const { bristolScores: types } = entry;
  return [
    `${types.length > 1 ? "Types" : "Type"} ${types.join(" and ")}`,
    ...[entry.amount, entry.pieceAmount, entry.size, entry.color].filter((v): v is string => Boolean(v)).map((v) => v.toLowerCase()),
    ...(entry.timeOnToiletMinutes ? [`${entry.timeOnToiletMinutes} min`] : []),
  ].join(", ");
}
