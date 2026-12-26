"use client";

import type { ReactNode, RefObject } from "react";
import { Field, Fields } from "./Fields";
import { FormSheet } from "./FormSheet";
import { Quiet } from "./Message";
import type { useWord } from "./useWord";

/** The sheet for the name of something, with whatever else it has as `children`. */
export function NameSheet({
  title,
  tone,
  name,
  field,
  ready = true,
  changed = false,
  note,
  onDelete,
  onSave,
  onClose,
  children,
}: {
  title: string;
  tone: string;
  name: ReturnType<typeof useWord>;
  field?: RefObject<HTMLInputElement | null>;
  /** Whether the rest is filled in, and whether it was changed. */
  ready?: boolean;
  changed?: boolean;
  /** Something quiet to know. */
  note?: string | false;
  onDelete?: () => void;
  onSave: () => Promise<boolean> | undefined;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <FormSheet title={title} tone={tone} ready={ready && name.fine} enter changed={() => changed || name.changed} onDelete={onDelete} onSave={onSave} onClose={onClose}>
      <Fields>
        <Field label="Name" wrong={name.wrong}>
          <input ref={field} aria-invalid={name.wrong !== null} value={name.word} enterKeyHint="done" autoComplete="off" onChange={(event) => name.type(event.target.value)} />
        </Field>
        {children}
      </Fields>
      {note && <Quiet>{note}</Quiet>}
    </FormSheet>
  );
}
