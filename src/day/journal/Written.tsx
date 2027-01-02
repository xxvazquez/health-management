"use client";

import { undo, undoDepth } from "prosemirror-history";
import type { Command } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type RefObject } from "react";
import { Icon, type IconName } from "../parts/icons";
import { linesOf, type Kind } from "./signs";
import { begin, dash, DONE, kindAt, LEVELS, pasted, replaced, textOf, turn } from "./writing";

/** An entry to read. */
export const Written = ({ body }: { body: string }) => (
  <div className="written">
    {linesOf(body.trim()).map(({ kind, pieces }, i) => {
      const words = pieces.map(({ text, href }, n) =>
        href ? (
          <a key={n} href={href} aria-label={text} target="_blank" rel="noopener noreferrer">
            {text}
          </a>
        ) : (
          text
        ),
      );
      return (
        <p key={i} data-kind={kind} role={LEVELS[kind] ? "heading" : undefined} aria-level={LEVELS[kind]}>
          {DONE[kind] && <span role="img" aria-label={DONE[kind]} />}
          {words}
        </p>
      );
    })}
  </div>
);

/** What the buttons below the box know of it: the kind of the line it is in, whether there is something to undo, and how to change it. */
export interface Writer {
  kind: Kind;
  changed: boolean;
  run: (command: Command) => void;
}

/** The box an entry is written in, which looks as it does to read. `field` is what takes the focus. */
export function WritingBox({ text, field, onText, onLeft, onWriter }: { text: string; field?: RefObject<HTMLDivElement | null>; onText: (text: string) => void; onLeft: () => void; onWriter: (writer: Writer) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const said = useRef(text);
  const tell = useRef({ onText, onLeft, onWriter });
  useEffect(() => {
    tell.current = { onText, onLeft, onWriter };
  });
  useLayoutEffect(() => {
    const show = (shown: EditorView) =>
      tell.current.onWriter({
        kind: kindAt(shown.state),
        changed: undoDepth(shown.state) > 0,
        run: (command) => {
          command(shown.state, shown.dispatch);
          shown.focus();
        },
      });
    const made = new EditorView(
      { mount: box.current! },
      {
        state: begin(said.current),
        dispatchTransaction(change) {
          made.updateState(made.state.apply(change));
          show(made);
          const next = change.docChanged ? textOf(made.state.doc) : said.current;
          if (next === said.current) return;
          said.current = next;
          tell.current.onText(next);
        },
        handleTextInput(shown, from, to, typed) {
          const list = from === to && dash(shown.state, typed);
          if (list) shown.dispatch(list);
          return Boolean(list);
        },
        clipboardTextSerializer: ({ content }) => content.textBetween(0, content.size, "\n"),
        handleDOMEvents: {
          blur: () => tell.current.onLeft(),
          paste: (shown, event) => {
            event.preventDefault();
            shown.dispatch(pasted(shown.state, event.clipboardData?.getData("text/plain") ?? ""));
            return true;
          },
          // The phone's own undo, such as a shake.
          beforeinput: (shown, event) => {
            if (event.inputType !== "historyUndo") return false;
            event.preventDefault();
            return undo(shown.state, shown.dispatch);
          },
        },
      },
    );
    view.current = made;
    show(made);
    return () => {
      view.current = null;
      made.destroy();
    };
  }, []);
  useImperativeHandle(field, () => box.current!, []);
  useEffect(() => {
    if (text === said.current || !view.current) return;
    said.current = text;
    view.current.dispatch(replaced(view.current.state, text));
  }, [text]);
  return <div ref={box} className="writes written" role="textbox" aria-multiline aria-label="Entry" />;
}

const LINES: { kind: Kind; icon: IconName; says: string }[] = [
  { kind: "heading", icon: "heading", says: "Heading" },
  { kind: "point", icon: "list", says: "List" },
];

/** What the line being written is, and a step back. The keyboard stays while they are tapped. */
export const WritingButtons = ({ kind, changed, run }: Writer) => (
  <div onPointerDown={(event) => event.preventDefault()} onMouseDown={(event) => event.preventDefault()}>
    {LINES.map((line) => (
      <button key={line.kind} className="icon" aria-label={line.says} aria-pressed={kind === line.kind} onClick={() => run(turn(line.kind))}>
        <Icon name={line.icon} />
      </button>
    ))}
    <button className="icon" aria-label="Undo" disabled={!changed} onClick={() => run(undo)}>
      <Icon name="restore" />
    </button>
  </div>
);
