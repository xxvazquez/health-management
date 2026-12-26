"use client";

import type { ReactNode, RefObject } from "react";
import type { useWord } from "./AddWord";
import { Field, Fields } from "./Fields";
import { Icon } from "./icons";
import { Answers, Tools, useDiscard, Window } from "./Sheet";

/** A window for the name of something, with whatever else it has as `children`.
 * With `onDelete` its bin stands at the left of the header. */
export function NameWindow({
  title,
  tone,
  action = "Save",
  name,
  field,
  ready = true,
  note,
  onDelete,
  onSave,
  onCancel,
  children,
}: {
  title: string;
  tone: string;
  action?: string;
  name: ReturnType<typeof useWord>;
  field?: RefObject<HTMLInputElement | null>;
  /** Whether the rest is filled in. */
  ready?: boolean;
  /** Something quiet to know, while nothing is wrong. */
  note?: string | false;
  onDelete?: () => void;
  onSave: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const { leave, asking } = useDiscard(() => name.changed);
  const full = ready && name.fine;
  return (
    <Window
      title={title}
      tone={tone}
      onCancel={() => leave(onCancel)}
      left={
        onDelete && (
          <Tools>
            <button aria-label="Delete" onClick={onDelete}>
              <Icon name="bin" />
            </button>
          </Tools>
        )
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (full) onSave();
        }}
      >
        <Fields>
          <Field label="Name" wrong={name.wrong}>
            <input ref={field} aria-invalid={name.wrong !== null} value={name.word} enterKeyHint="done" autoComplete="off" onChange={(event) => name.type(event.target.value)} />
          </Field>
          {children}
        </Fields>
        {note && <p>{note}</p>}
        <Answers action={action} disabled={!full} onNo={onCancel} />
      </form>
      {asking}
    </Window>
  );
}
