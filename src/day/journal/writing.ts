import { baseKeymap } from "prosemirror-commands";
import { closeHistory, history, redo, undo } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import { Fragment, Schema, Slice, type Mark, type Node } from "prosemirror-model";
import { EditorState, TextSelection, type Command } from "prosemirror-state";
import { bodyOf, linesOf, type Kind, type Line, type Piece } from "./signs";

/** The headings among the lines, and the older ones with a box that was ticked or not. */
export const LEVELS: Partial<Record<Kind, number>> = { heading: 4, subheading: 5 };
export const DONE: Partial<Record<Kind, string>> = { open: "Not done", ticked: "Done" };

const schema = new Schema({
  nodes: {
    doc: { content: "line+" },
    line: {
      content: "text*",
      attrs: { kind: { default: "text" }, raw: { default: "" } },
      parseDOM: [{ tag: "p", getAttrs: (p) => ({ kind: p.dataset.kind ?? "text" }) }],
      toDOM: ({ attrs: { kind } }) => {
        const level = LEVELS[kind as Kind];
        const about = { "data-kind": kind, ...(level && { role: "heading", "aria-level": String(level) }) };
        const done = DONE[kind as Kind];
        return done ? ["p", about, ["span", { role: "img", "aria-label": done, contenteditable: "false" }], ["span", 0]] : ["p", about, 0];
      },
    },
    text: {},
  },
  // Words typed right behind these don't join them.
  marks: {
    strong: { inclusive: false, toDOM: () => ["span", { "data-mark": "strong" }, 0], parseDOM: [{ tag: "span[data-mark=strong]" }] },
    soft: { inclusive: false, toDOM: () => ["span", { "data-mark": "soft" }, 0], parseDOM: [{ tag: "span[data-mark=soft]" }] },
    link: { attrs: { href: {} }, inclusive: false, toDOM: ({ attrs }) => ["a", { href: attrs.href }, 0], parseDOM: [{ tag: "a[href]", getAttrs: (a) => ({ href: a.getAttribute("href") }) }] },
  },
});

const marksOf = ({ strong, soft, href }: Piece): Mark[] => [...(strong ? [schema.mark("strong")] : []), ...(soft ? [schema.mark("soft")] : []), ...(href ? [schema.mark("link", { href })] : [])];
const nodesOf = (body: string) => linesOf(body).map(({ kind, pieces, raw }) => schema.node("line", { kind, raw }, pieces.map((piece) => schema.text(piece.text, marksOf(piece)))));

/** What is written, as it is stored. */
export function textOf(doc: Node): string {
  const lines: Line[] = [];
  doc.forEach(({ attrs, content }) => {
    const pieces: Piece[] = [];
    content.forEach(({ text, marks }) => pieces.push({ text: text!, ...Object.fromEntries(marks.map(({ type, attrs: { href } }) => (type.name === "link" ? ["href", href] : [type.name, true]))) }));
    lines.push({ kind: attrs.kind, raw: attrs.raw, pieces });
  });
  return bodyOf(lines);
}

const lineAt = (state: EditorState) => state.selection.$from.parent;
export const kindAt = (state: EditorState): Kind => lineAt(state).attrs.kind ?? "text";

// Each of these is a step of its own to undo.
/** Turns the chosen lines into a heading or points, and back when they all are. */
export const turn = (kind: Kind): Command => (state, dispatch) => {
  const lines: { at: number; node: Node }[] = [];
  state.doc.nodesBetween(state.selection.from, state.selection.to, (node, at) => {
    if (node.type.name === "line") lines.push({ at, node });
  });
  const next = lines.every(({ node }) => node.attrs.kind === kind) ? "text" : kind;
  const tr = state.tr;
  for (const { at, node } of lines) tr.setNodeMarkup(at, null, { ...node.attrs, kind: next });
  dispatch?.(closeHistory(tr).scrollIntoView());
  return true;
};

/** What comes below a line of each kind. */
const BELOW: Record<Kind, Kind> = { text: "text", heading: "text", subheading: "text", point: "point", open: "open", ticked: "open", quote: "quote" };
const enter: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  const kind = kindAt(state);
  // A point without a word ends the list.
  if (empty && kind !== "text" && lineAt(state).content.size === 0) return turn(kind)(state, dispatch);
  const tr = state.tr.deleteSelection();
  const from = tr.selection.from;
  tr.split(from, 1, [{ type: schema.nodes.line, attrs: { kind: BELOW[kind] } }]);
  // At the beginning of a heading the new line comes above it, and it stays one.
  if (BELOW[kind] === "text" && $from.parentOffset === 0 && lineAt(state).content.size > 0) {
    tr.setNodeMarkup(from - 1, null, { kind: "text" });
    tr.setNodeMarkup(from + 1, null, lineAt(state).attrs);
  }
  dispatch?.(closeHistory(tr).scrollIntoView());
  return true;
};
const backspace: Command = (state, dispatch) => {
  const { empty, $from } = state.selection;
  return empty && $from.parentOffset === 0 && kindAt(state) !== "text" ? turn(kindAt(state))(state, dispatch) : false;
};

/** A dash and a space at the beginning of a line begin a list, as in any notes. */
export function dash(state: EditorState, typed: string) {
  const { $from, empty } = state.selection;
  if (typed !== " " || !empty || kindAt(state) !== "text" || !/^[-*•]$/.test($from.parent.textBetween(0, $from.parentOffset))) return null;
  const at = $from.before();
  return closeHistory(state.tr.delete($from.start(), $from.pos).setNodeMarkup(at, null, { kind: "point" }));
}

/** Words from elsewhere, without the look they had there. The first line joins the one it lands in, which stays what it is. */
export function pasted(state: EditorState, text: string) {
  const [first, ...others] = nodesOf(text.replace(/\r\n?/g, "\n"));
  const joined = first.attrs.kind === "text" ? schema.node("line", { kind: kindAt(state) }, first.content) : first;
  return closeHistory(state.tr.replaceSelection(new Slice(Fragment.from([joined, ...others]), 1, 1)).scrollIntoView());
}

export const begin = (body: string) =>
  EditorState.create({
    doc: schema.node("doc", null, nodesOf(body)),
    plugins: [history(), keymap({ Enter: enter, "Shift-Enter": enter, Backspace: backspace, "Mod-z": undo, "Shift-Mod-z": redo }), keymap(baseKeymap)],
  });

/** The same entry with other words, such as those another phone sent. */
export const replaced = (state: EditorState, body: string) => {
  const tr = state.tr.replaceWith(0, state.doc.content.size, nodesOf(body)).setMeta("addToHistory", false);
  return tr.setSelection(TextSelection.atEnd(tr.doc));
};
