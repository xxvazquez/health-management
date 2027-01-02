"use client";

import type { ReactNode, RefObject } from "react";
import { Fields, NameField } from "./Fields";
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
  more,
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
  /** What stands below all that, under a heading of its own. */
  more?: ReactNode;
}) {
  return (
    <FormSheet title={title} tone={tone} ready={ready && name.fine} enter changed={() => changed || name.changed} onDelete={onDelete} onSave={onSave} onClose={onClose}>
      <Fields>
        <NameField name={name} field={field} />
        {children}
      </Fields>
      {note && <Quiet>{note}</Quiet>}
      {more}
    </FormSheet>
  );
}
