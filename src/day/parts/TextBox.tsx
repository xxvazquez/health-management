import type { KeyboardEvent } from "react";

/** A box for words of any length, which grows with them. In one that `sends`, Enter does what it does in a field, and with Shift it begins a new line. `onEnter` comes before anything can be typed. */
export const TextBox = ({ label, text, most, rows = 1, hint, sends, onText, onEnter, onLeft }: { label: string; text: string; most?: number; rows?: number; hint?: string; sends?: boolean; onText: (text: string) => void; onEnter?: (box: HTMLTextAreaElement) => void; onLeft?: () => void }) => (
  <textarea className="note" aria-label={label} placeholder={hint} rows={rows} value={text} maxLength={most} enterKeyHint={sends ? "send" : undefined} data-sends={sends || undefined} onChange={(event) => onText(event.target.value)} onFocus={onEnter && ((event) => onEnter(event.target))} onBlur={onLeft} />
);

/** Whether the key says that what was typed is ready, and isn't only choosing a word or beginning a line. */
export const isReady = ({ key, shiftKey, nativeEvent, target }: KeyboardEvent) => key === "Enter" && !nativeEvent.isComposing && (target instanceof HTMLInputElement || (target instanceof HTMLTextAreaElement && target.dataset.sends !== undefined && !shiftKey));
