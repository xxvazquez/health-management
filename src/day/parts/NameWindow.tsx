"use client";

import type { ReactNode, RefObject } from "react";
import type { useWord } from "./AddWord";
import { Field, Fields } from "./Fields";
import { Icon } from "./icons";
import { Answers, Tools, Window } from "./Sheet";

/** A window for the name of something, with whatever else it has as `children`.
 * With `onDelete` its bin stands at the left of the header. */
export function NameWindow({
  title,
  tone,
  action = "Save",
  name,
  field,
  ready = true,
  wrong = name.wrong,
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
  wrong?: string | null;
  /** Something quiet to know, while nothing is wrong. */
  note?: string | false;
  onDelete?: () => void;
  onSave: () => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const full = ready && name.word.trim() !== "";
  return (
    <Window
      title={title}
      tone={tone}
      onCancel={onCancel}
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
          <Field label="Name">
            <input ref={field} aria-invalid={name.wrong !== null} value={name.word} enterKeyHint="done" autoComplete="off" onChange={(event) => name.type(event.target.value)} />
          </Field>
          {children}
        </Fields>
        {wrong ? <p role="alert">{wrong}</p> : note && <p>{note}</p>}
        <Answers action={action} disabled={!full} onNo={onCancel} />
      </form>
    </Window>
  );
}
