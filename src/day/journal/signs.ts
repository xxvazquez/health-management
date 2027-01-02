/** What a line of an entry is. The last three stand only in older ones. */
export type Kind = "text" | "heading" | "point" | "subheading" | "open" | "ticked" | "quote";

/** Words of a line that belong together: `strong` or `soft` ones look like the others in Lauva, and some lead to a page. */
export interface Piece {
  text: string;
  strong?: boolean;
  soft?: boolean;
  href?: string;
}

/** A line to show, and how it is stored. */
export interface Line {
  kind: Kind;
  pieces: Piece[];
  raw: string;
}

/** How each kind begins where it is stored. A point stored as "• " is one wherever it stands. */
const SIGNS: [Exclude<Kind, "text">, RegExp, string][] = [
  ["heading", /^# +(?=\S)/, "# "],
  ["subheading", /^## +(?=\S)/, "## "],
  ["open", /^- \[ \] +(?=\S)/, "- [ ] "],
  ["ticked", /^- \[[xX]\] +(?=\S)/, "- [x] "],
  ["point", /^[-•] +(?=\S)/, "- "],
  ["quote", /^> ?/, "> "],
];
const SURE_POINT = "• ";

const LINK = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/;
// A sign with a space inside it, as in "2 ** 3", is none.
const STRONG = /\*\*([^\s*](?:[^*]*[^\s*])?)\*\*/;
const SOFT = /(^|[^\p{L}\p{N}_])_([^\s_](?:[^_]*[^\s_])?)_(?![\p{L}\p{N}_])/u;

export function piecesOf(text: string, marks: Omit<Piece, "text"> = {}): Piece[] {
  const found = [
    { at: LINK.exec(text), as: ([, inside, href]: RegExpExecArray) => ({ before: "", inside, more: { href } }) },
    { at: STRONG.exec(text), as: ([, inside]: RegExpExecArray) => ({ before: "", inside, more: { strong: true } }) },
    { at: SOFT.exec(text), as: ([, before, inside]: RegExpExecArray) => ({ before, inside, more: { soft: true } }) },
  ].flatMap(({ at, as }) => {
    if (!at) return [];
    const { before, ...rest } = as(at);
    return [{ ...rest, from: at.index + before.length, to: at.index + at[0].length }];
  });
  if (found.length === 0) return text ? [{ text, ...marks }] : [];
  const { from, to, inside, more } = found.reduce((a, b) => (b.from < a.from ? b : a));
  return [...(from ? [{ text: text.slice(0, from), ...marks }] : []), ...piecesOf(inside, { ...marks, ...more }), ...piecesOf(text.slice(to), marks)];
}

const isPoint = (line: string | undefined) => line !== undefined && /^[-•] +\S/.test(line);

/** An entry line by line. What only looks like a sign stays as it was typed. */
export function linesOf(body: string): Line[] {
  const all = body.split("\n");
  return all.map((raw, i) => {
    const sign = SIGNS.find(([, begins]) => begins.test(raw));
    const before = all[i - 1]?.trim();
    // A single dash right below a sentence goes on with it, unless that one leads to a list.
    const goesOn = sign?.[0] === "point" && raw.startsWith("-") && before && !before.endsWith(":") && !isPoint(before) && !isPoint(all[i + 1]) && !SIGNS.some(([, begins]) => begins.test(before));
    if (!sign || goesOn) return { kind: "text", pieces: piecesOf(raw), raw };
    return { kind: sign[0], pieces: piecesOf(raw.replace(sign[1], "")), raw };
  });
}

export const wordsIn = (pieces: Piece[]) => pieces.map(({ text }) => text).join("");

/** Only the words of an entry, for its first line in the list and for the search. */
export const wordsOf = (body: string) => linesOf(body.trim()).map(({ pieces }) => wordsIn(pieces)).join("\n");

const WRAPS: [(piece: Piece) => unknown, (inside: string, piece: Piece) => string][] = [
  [(piece) => piece.strong, (inside) => `**${inside}**`],
  [(piece) => piece.soft, (inside) => `_${inside}_`],
  [(piece) => piece.href, (inside, { href }) => `[${inside}](${href})`],
];
function signed(pieces: Piece[], [wrap, ...rest] = WRAPS): string {
  if (!wrap) return wordsIn(pieces);
  const [is, around] = wrap;
  let text = "";
  for (let i = 0; i < pieces.length; ) {
    let end = i + 1;
    while (end < pieces.length && is(pieces[end]) === is(pieces[i])) end++;
    const inside = signed(pieces.slice(i, end), rest);
    // The signs stand right against the words, with the spaces outside them.
    text += is(pieces[i]) ? inside.replace(/^(\s*)([^]*?)(\s*)$/, (_, a: string, words: string, b: string) => a + (words && around(words, pieces[i])) + b) : inside;
    i = end;
  }
  return text;
}

const same = (a: Piece[], b: Piece[]) => JSON.stringify(a) === JSON.stringify(b);

/** How lines are stored. One that wasn’t changed stays exactly as it was. */
export function bodyOf(lines: Line[]): string {
  const stored = lines.map(({ kind, pieces, raw }) => {
    const [, begins, sign] = SIGNS.find(([of]) => of === kind) ?? [];
    if ((!begins || begins.test(raw)) && same(piecesOf(begins ? raw.replace(begins, "") : raw), pieces)) return raw;
    const words = wordsIn(pieces);
    if (!words.trim()) return "";
    const withSigns = signed(pieces);
    return (sign ?? "") + (wordsIn(piecesOf(withSigns)) === words ? withSigns : words).replace(sign ? /^\s+/ : "", "");
  });
  const read = linesOf(stored.join("\n"));
  return stored.map((line, i) => (lines[i].kind === "point" && line && read[i].kind !== "point" ? line.replace(/^- +/, SURE_POINT) : line)).join("\n");
}
