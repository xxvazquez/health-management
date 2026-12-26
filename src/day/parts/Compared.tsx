import type { Fact } from "./Facts";

/** Nothing recorded there. */
const NOTHING = "–";
/** A list longer than this shows only the part that differs. */
const WHOLE = 4;

/** Two long lists from the last word they share before the difference to the first one after it. */
function cut(a: string, b: string): [string, string] {
  const [one, two] = [a.split(", "), b.split(", ")];
  if (Math.max(one.length, two.length) <= WHOLE) return [a, b];
  const shortest = Math.min(one.length, two.length);
  let before = 0;
  while (before < shortest && one[before] === two[before]) before++;
  let after = 0;
  while (after < shortest - before && one.at(-1 - after) === two.at(-1 - after)) after++;
  const part = (words: string[]) => {
    const [from, to] = [Math.max(0, before - 1), Math.min(words.length, words.length - after + 1)];
    return `${from > 0 ? "…\u00a0" : ""}${words.slice(from, to).join(", ")}${to < words.length ? "\u00a0…" : ""}`;
  };
  return [part(one), part(two)];
}

/** Only what isn't the same in both. */
export function differing(one: Fact[], other: Fact[]): { name: string; first: string; second: string }[] {
  const valueIn = (facts: Fact[], name: string) => facts.find((fact) => fact.name === name)?.value ?? NOTHING;
  return [...new Set([...one, ...other].map(({ name }) => name))].flatMap((name) => {
    const [a, b] = [valueIn(one, name), valueIn(other, name)];
    if (a === b) return [];
    const [first, second] = cut(a, b);
    return [{ name, first, second }];
  });
}

/** Two versions of a record beside each other, each as wide as the button under it. */
export function Compared({ sides, rows }: { sides: { name: string; saved: string }[]; rows: ReturnType<typeof differing> }) {
  return (
    <table className="compared">
      <thead>
        <tr>
          {sides.map(({ name, saved }) => (
            <th key={name} scope="col">
              {name}
              {saved && <small>{saved}</small>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, first, second }) => (
          <tr key={name}>
            {[first, second].map((value, i) => (
              <td key={sides[i].name}>
                <span>{name}:</span> {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
