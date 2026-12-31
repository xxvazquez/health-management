"use client";

import { useState, type RefObject } from "react";
import { Field, Fields } from "../parts/Fields";
import { FormSheet } from "../parts/FormSheet";
import { Icon } from "../parts/icons";
import { Section } from "../parts/Section";
import { TextBox } from "../parts/TextBox";
import { useKeepUnsaved } from "../parts/unsaved";
import { KINDS, type Kind, type Words } from "./messages";

const NEW: Words = { topic: "", kind: "note", text: "" };

/** Begins a conversation. Without a topic its first message says what it is about. `unsaved` is what was left of it when the app closed. */
export function NewMessage({ unsaved, field, onSend, onClose }: { unsaved?: Words; field?: RefObject<HTMLInputElement | null>; onSend: (words: Words) => Promise<boolean>; onClose: () => void }) {
  const [words, setWords] = useState<Words>({ ...NEW, ...unsaved });
  const set = (changed: Partial<Words>) => setWords((now) => ({ ...now, ...changed }));
  const changed = Boolean(words.topic.trim() || words.text.trim());
  useKeepUnsaved("messages", undefined, changed ? words : null);
  return (
    <FormSheet title="New message" tone="messages" action="Send" enter ready={words.text.trim() !== ""} changed={() => changed} onSave={() => onSend(words)} onClose={onClose}>
      <Fields>
        <Field label="Topic">
          <input ref={field} value={words.topic} autoComplete="off" onChange={(event) => set({ topic: event.target.value })} />
        </Field>
        <Field label="Type">
          <select value={words.kind} onChange={(event) => set({ kind: event.target.value as Kind })}>
            {Object.entries(KINDS).map(([kind, says]) => (
              <option key={kind} value={kind}>
                {says}
              </option>
            ))}
          </select>
          <Icon name="choose" size={16} />
        </Field>
      </Fields>
      <Section heading="Message" keep={null}>
        <TextBox label="Message" rows={3} text={words.text} sends onText={(text) => set({ text })} />
      </Section>
    </FormSheet>
  );
}
