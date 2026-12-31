"use client";

import { useRef, useState, type ReactNode } from "react";
import { Word } from "./Button";
import { Icon } from "./icons";
import { NotSaved } from "./NotSaved";
import { Sheet, Tools, useDiscard } from "./Sheet";

/** The sheet that adds or changes anything on a list, always the same: Cancel at the left, or Back and the bin while it can be deleted, and Save at the right.
 * `onSave` says whether it was stored, and closes the sheet itself. Until then everything typed stays, with a warning if it failed. It gives nothing when a field is wrong.
 * With `enter` the key for it saves too, where there is little to fill in. `action` is another word for Save. */
export function FormSheet({ title, tone, action = "Save", ready, enter, changed, onDelete, onSave, onClose, children }: { title: string; tone: string; action?: string; ready: boolean; enter?: boolean; changed: () => boolean; onDelete?: () => void; onSave: () => Promise<boolean> | undefined; onClose: () => void; children: ReactNode }) {
  const [failed, setFailed] = useState(false);
  // A second tap before it is stored belongs to the first.
  const saving = useRef(false);
  const { leave, asking } = useDiscard(changed);
  const close = () => leave(onClose);
  const save = async () => {
    if (saving.current || !ready) return;
    const stored = onSave();
    if (!stored) return;
    saving.current = true;
    setFailed(!(await stored));
    saving.current = false;
  };
  return (
    <>
      <Sheet
        title={title}
        onEnter={enter ? () => void save() : undefined}
        icon={null}
        tone={tone}
        onClose={close}
        left={
          onDelete ? (
            <Tools onBack={close}>
              <button aria-label="Delete" onClick={onDelete}>
                <Icon name="bin" />
              </button>
            </Tools>
          ) : (
            <Word onClick={close}>Cancel</Word>
          )
        }
        right={
          <Word disabled={!ready} onClick={() => void save()}>
            {action}
          </Word>
        }
      >
        {failed && <NotSaved onRetry={() => void save()} />}
        {children}
      </Sheet>
      {asking}
    </>
  );
}
