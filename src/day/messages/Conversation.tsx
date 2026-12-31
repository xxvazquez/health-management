"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import type { Reminded } from "@/lib/push";
import { useBackCloses } from "../parts/back";
import { Word } from "../parts/Button";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, Sheet, Tools } from "../parts/Sheet";
import { TextBox } from "../parts/TextBox";
import { useLongPress } from "../parts/useLongPress";
import { useChanges } from "../parts/useSaving";
import { dayOf, clockOf } from "../time";
import { answer, dayName, FACES, favour, lastOf, pieces, react, removeTalk, see, stateOf, type Face, type Message, type Talk } from "./messages";
import type { Draft } from "./useDrafts";

/** Two taps this close to each other are one double tap. */
const TWICE_MS = 350;
/** What became of a reminder, beside "Sent". */
const REMINDED: Record<Reminded, string> = { reminded: "Reminded", read: "Just read", nowhere: "Notifications are off there", failed: "Not reminded. Try again later" };

/** One conversation, the newest message at the bottom, with what is typed below it. Without a `partner` it is only read. */
export function Conversation({ talk, partner, today, draft, onDraft, onRemind, onClose }: { talk: Talk; partner?: string; today: string; draft?: Draft; onDraft: (draft: Draft | null) => void; onRemind: () => Promise<Reminded>; onClose: () => void }) {
  const { owner, read } = useData();
  const { failed, change } = useChanges();
  const { change: quietly } = useChanges();
  const [picked, setPicked] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const words = useRef<HTMLDivElement>(null);
  const sending = useRef(false);
  const text = draft?.text ?? "";
  const typed = useRef(text);
  useEffect(() => {
    typed.current = text;
  });
  const quoted = talk.said.find(({ id }) => id === draft?.quote);
  const state = stateOf(talk, today);
  useBackCloses(picked !== null, () => setPicked(null));

  useEffect(() => {
    if (!talk.unread) return;
    const look = () => document.visibilityState === "visible" && void quietly(async () => see(await read("notes"), owner, talk));
    look();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
    // Only another message is a reason to look again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talk]);

  /** Of which message, so that the next one can be reminded of too. */
  const [reminded, setReminded] = useState<{ of: string; went?: Reminded } | null>(null);
  const of = lastOf(talk).id;
  const asked = reminded?.of === of ? reminded : null;
  const remind = async () => {
    setReminded({ of });
    setReminded({ of, went: await onRemind() });
  };
  const reminder =
    partner && state === "Sent" ? (
      <>
        {" · "}
        {asked?.went ? REMINDED[asked.went] : <Word disabled={asked !== null} onClick={() => void remind()}>Remind</Word>}
      </>
    ) : null;

  const type = () => words.current?.closest("dialog")?.querySelector("textarea")?.focus();
  const send = async () => {
    if (sending.current || !partner || !text.trim()) return;
    sending.current = true;
    if (await change(async () => [answer(owner, partner, talk, text, quoted?.id)])) {
      // What was typed while it was being saved is the beginning of the next one.
      const now = typed.current;
      onDraft({ text: now.startsWith(text) ? now.slice(text.length) : now });
      words.current?.parentElement?.scrollTo({ top: 0 });
    }
    sending.current = false;
  };
  const remove = async () => {
    setDeleting(false);
    if (!(await change(async () => removeTalk(talk)))) return;
    onDraft(null);
    onClose();
  };
  return (
    <>
      <Sheet
        title="Messages"
        icon={<Icon name="chat" />}
        tone="messages"
        onClose={onClose}
        onEnter={() => void send()}
        left={
          <Tools>
            <button aria-label="Delete" onClick={() => setDeleting(true)}>
              <Icon name="bin" />
            </button>
            <button aria-label="Favourite" aria-pressed={talk.star} onClick={() => void change(async () => favour(talk))}>
              <Icon name="star" />
            </button>
          </Tools>
        }
        foot={
          partner && (
            <>
              {quoted && (
                <p>
                  <span>Reply to: {quoted.text}</span>
                  <button className="icon" aria-label="Don’t reply to it" onClick={() => onDraft({ text })}>
                    <Icon name="close" size={16} />
                  </button>
                </p>
              )}
              <div>
                <TextBox label="Message" hint="Message" text={text} sends onText={(text) => onDraft({ ...draft, text })} />
                {/* The keyboard stays up. */}
                <button className="icon" aria-label="Send" disabled={!text.trim()} onPointerDown={(event) => event.preventDefault()} onMouseDown={(event) => event.preventDefault()} onClick={() => void send()}>
                  <Icon name="send" />
                </button>
              </div>
            </>
          )
        }
      >
        <div className="talk" ref={words} onClick={() => setPicked(null)}>
          {talk.topic && (
            <div className="topic">
              <Quiet>{talk.topic}</Quiet>
            </div>
          )}
          {failed && <NotSaved />}
          {talk.said.map((message, i) => {
            const day = dayOf(new Date(message.at));
            const first = i === 0 || day !== dayOf(new Date(talk.said[i - 1].at));
            return (
              <div key={message.id}>
                {first && <Quiet>{dayName(day, today)}</Quiet>}
                <Said
                  message={message}
                  quote={message.quote ? talk.said.find(({ id }) => id === message.quote) : undefined}
                  state={i === talk.said.length - 1 && state ? <>{state}{reminder}</> : null}
                  picked={picked === message.id}
                  onPick={picked ? undefined : () => setPicked(message.id)}
                  onFace={(face) => void change(async () => react(message, face))}
                  onReply={
                    partner
                      ? () => {
                          onDraft({ text, quote: message.id });
                          type();
                        }
                      : undefined
                  }
                />
              </div>
            );
          })}
        </div>
      </Sheet>
      {deleting && <Confirm question="Delete this conversation?" note="It goes for both of you, and can’t be undone." action="Delete" onYes={() => void remove()} onNo={() => setDeleting(false)} />}
    </>
  );
}

const placeOf = (id: string) => `message-${id}`;

/** One message. Holding it, or tapping it twice, opens its reactions, with Copy and Reply. A screen reader or a keyboard finds a button for them after it. */
function Said({ message, quote, state, picked, onPick, onFace, onReply }: { message: Message; quote?: Message; state: ReactNode; picked: boolean; onPick?: () => void; onFace: (face: Face) => void; onReply?: () => void }) {
  const { id, mine, text, at, myFace, theirFace } = message;
  const hold = useLongPress(() => onPick?.());
  const tapped = useRef(0);
  const choices = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (picked) choices.current?.scrollIntoView?.({ block: "nearest" });
  }, [picked]);
  const faces = [{ face: theirFace, who: "partner" }, { face: myFace, who: "me" }].filter(({ face }) => face && face in FACES);
  return (
    <div id={placeOf(id)} className={mine ? "said mine c-me" : "said c-partner"}>
      <div
        className="bubble"
        {...hold}
        onClick={(event) => {
          const twice = event.timeStamp - tapped.current < TWICE_MS;
          tapped.current = twice ? 0 : event.timeStamp;
          if (!twice || !onPick) return;
          event.stopPropagation();
          onPick();
        }}
      >
        {faces.length > 0 && (
          <span className="faces">
            {faces.map(({ face, who }) => (
              <span key={who} className={`c-${who}`} role="img" aria-label={FACES[face!].says}>
                {FACES[face!].emoji}
              </span>
            ))}
          </span>
        )}
        {quote && (
          <button className="quote" aria-label={`Reply to: ${quote.text}`} onClick={() => document.getElementById(placeOf(quote.id))?.scrollIntoView({ block: "center", behavior: "smooth" })}>
            {quote.text}
          </button>
        )}
        {pieces(text).map((piece, i) => (i % 2 ? <a key={i} href={piece} aria-label={piece} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}>{piece}</a> : piece))}
        <small>{clockOf(at)}</small>
      </div>
      <button className="reach" aria-label={onReply ? "React, copy or reply" : "React or copy"} aria-expanded={picked}
        onClick={(event) => {
          if (!onPick) return;
          event.stopPropagation();
          onPick();
        }}
      />
      {state && <small className="seen">{state}</small>}
      {picked && (
        <div className="react" ref={choices}>
          {(Object.keys(FACES) as Face[]).map((face) => (
            <button key={face} aria-label={FACES[face].says} aria-pressed={myFace === face} onClick={() => onFace(face)}>
              {FACES[face].emoji}
            </button>
          ))}
          <button className="more" aria-label="Copy" onClick={() => void navigator.clipboard?.writeText(text).catch(() => undefined)}>
            <Icon name="copy" />
          </button>
          {onReply && (
            <button className="more" aria-label="Reply" onClick={onReply}>
              <Icon name="reply" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
