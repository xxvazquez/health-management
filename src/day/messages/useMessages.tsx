import { useCallback, useEffect, useMemo, useState } from "react";
import { useData } from "@/data/DataProvider";
import { remindOf } from "@/lib/push";
import { usFrom } from "../home/home";
import { ShowAll } from "../parts/Button";
import { Card, useFolding } from "../parts/Card";
import { Icon } from "../parts/icons";
import { NewTag } from "../parts/NewTag";
import type { OnDay } from "../parts/onDay";
import { AddRow, Row, Tile, When } from "../parts/Row";
import { Section } from "../parts/Section";
import { useForm } from "../parts/unsaved";
import { useChanges } from "../parts/useSaving";
import { Conversation } from "./Conversation";
import { begin, KIND_ICONS, lastOf, talksFrom, whenOf, type Talk, type Words } from "./messages";
import { NewMessage } from "./NewMessage";
import { useDrafts } from "./useDrafts";
import { calledTo, useNotifying } from "./useNotifying";

/** How often it looks for new messages while a conversation is open, and while none is. */
const OPEN_MS = 10_000;
const CLOSED_MS = 60_000;
/** How many conversations stand on the card before one asks for all. */
const FEW = 3;
const NOTES = ["notes"] as const;

/** What two linked people write to each other: the card on Home, its windows, and how many conversations have something new.
 * Someone without a partner has no card. `onCalled` brings Home up for a tap on a notification. With sample data nobody is notified. */
export function useMessages(today: string, sample: boolean, onCalled: () => void): OnDay & { fresh: number } {
  const { owner, rows, waiting, arrived, look } = useData();
  const [notes, links] = [rows("notes"), rows("partner_links")];
  const { partner } = usFrom(links, owner);
  const talks = useMemo(() => talksFrom(notes, owner, new Set(waiting.flatMap(({ table, base, row }) => (table === "notes" && !base && row ? [String(row.id)] : [])))), [notes, owner, waiting]);
  const fresh = talks.filter((talk) => talk.unread).length;
  const [opened, setOpened] = useState<string | null>(calledTo);
  const close = useCallback(() => setOpened(null), []);
  const open = talks.find((talk) => talk.id === opened);
  const { change } = useChanges();
  const { drafts, write } = useDrafts(useMemo(() => (arrived ? talks.map(({ id }) => id) : null), [arrived, talks]));
  const { left, adding, field, toggle, leave } = useForm<Words, never>("messages", () => undefined);
  const folding = useFolding("messages");
  const [whole, setWhole] = useState(false);

  const active = partner !== undefined;
  const call = (talk: string | null) => {
    onCalled();
    setOpened(talk);
  };
  useNotifying(active && !sample ? owner : undefined, fresh, call, () => void look(NOTES));
  const often = open ? OPEN_MS : CLOSED_MS;
  useEffect(() => {
    if (!active) return;
    // On a slow connection one look may still be under way when the next is due.
    let looking = false;
    const timer = window.setInterval(async () => {
      if (looking || document.visibilityState !== "visible") return;
      looking = true;
      await look(NOTES);
      looking = false;
    }, often);
    return () => window.clearInterval(timer);
  }, [active, often, look]);

  const send = async (words: Words) => {
    const id = crypto.randomUUID();
    const sent = partner !== undefined && (await change(async () => [begin(owner, partner, id, words)]));
    if (sent) {
      leave();
      setOpened(id);
    }
    return sent;
  };
  const row = (talk: Talk) => {
    const last = lastOf(talk);
    const draft = drafts[talk.id]?.text.trim();
    return <Row key={talk.id} fresh={talk.unread} picture={<Tile icon={KIND_ICONS[talk.kind]} />} name={talk.name} note={draft ? `Draft: ${draft}` : `${last.mine ? "You: " : ""}${last.text}`} end={<When>{whenOf(last.at, today)}{talk.unread && <NewTag />}</When>} onClick={() => setOpened(talk.id)} />;
  };
  const [stars, latest] = [talks.filter((talk) => talk.star), talks.filter((talk) => !talk.star)];
  // Something new is never hidden behind All.
  const few = Math.max(FEW, latest.findLastIndex((talk) => talk.unread) + 1);
  return {
    fresh,
    card: (active || talks.length > 0) && (
      <Card
        title="Messages"
        icon={<Icon name="chat" />}
        tone="messages"
        {...folding}
        tools={
          <>
            {fresh > 0 && <NewTag>{fresh} new</NewTag>}
            {active && (
              <button className="icon" aria-label="New message" onClick={toggle}>
                <Icon name="plus" />
              </button>
            )}
          </>
        }
      >
        {latest.length > 0 && (
          <Section heading="Latest" keep="messages Latest" end={<ShowAll count={latest.length} few={few} whole={whole} onTurn={setWhole} />}>
            {(whole ? latest : latest.slice(0, few)).map(row)}
          </Section>
        )}
        {stars.length > 0 && (
          <Section heading="Favourites" keep="messages Favourites">
            {stars.map(row)}
          </Section>
        )}
        {talks.length === 0 && <AddRow name="Write the first message" onClick={toggle} />}
      </Card>
    ),
    sheets: (
      <>
        {open && <Conversation key={open.id} talk={open} partner={partner} today={today} draft={drafts[open.id]} onDraft={(draft) => write(open.id, draft)} onRemind={async () => (sample ? "reminded" : remindOf(open.id))} onClose={close} />}
        {adding && active && <NewMessage unsaved={left} field={field} onSend={send} onClose={leave} />}
      </>
    ),
  };
}
