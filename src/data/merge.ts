import type { Row } from "./tables";

const isMap = (value: unknown): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);

/** The same content, in whatever order a map's names are written. */
export function equal(a: unknown, b: unknown): boolean {
  if (isMap(a) && isMap(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((name) => equal(a[name], b[name]));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value, i) => equal(value, b[i]));
  return (a ?? null) === (b ?? null);
}

/** Both sides' changes since `base`, or null when they changed the same value
 * into different ones. Maps are taken apart; anything else counts as a whole. */
export function merge(base: unknown, mine: unknown, theirs: unknown): { value: unknown } | null {
  if (equal(mine, theirs) || equal(mine, base)) return { value: theirs };
  if (equal(theirs, base)) return { value: mine };
  if (!isMap(mine) || !isMap(theirs)) return null;
  const from = isMap(base) ? base : {};
  const value: Row = {};
  for (const name of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const part = merge(from[name], mine[name], theirs[name]);
    if (!part) return null;
    if (part.value !== undefined) value[name] = part.value;
  }
  return { value };
}
