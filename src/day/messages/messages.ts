import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import type { IconName } from "../parts/icons";
import { dayAndMonth, dayOf, clockOf, pastDay, addDays, namedDay } from "../time";

export const KINDS = { note: "General", reminder: "Reminder", appreciation: "Appreciation", question: "Question" } as const;
export type Kind = keyof typeof KINDS;
export const KIND_ICONS: Record<Kind, IconName> = { note: "chat", reminder: "bell", appreciation: "heart", question: "help" };

/** The reactions: what a record holds, the emoji of the phone itself, and what a screen reader says. */
export const FACES = {
  heart: { emoji: "❤️", says: "Heart" },
  like: { emoji: "👍", says: "Like" },
  dislike: { emoji: "👎", says: "Dislike" },
  laugh: { emoji: "😂", says: "Laugh" },
  sad: { emoji: "😢", says: "Sad" },
  kiss: { emoji: "😘", says: "Kiss" },
  cute: { emoji: "🥰", says: "In love" },
} as const;
export type Face = keyof typeof FACES;

export interface Message {
  id: string;
  mine: boolean;
  text: string;
  at: string;
  /** Hasn't reached the database yet. */
  unsent: boolean;
  /** The message it answers. */
  quote?: string;
  myFace?: Face;
  theirFace?: Face;
}

export interface Talk {
  /** That of its first message. */
  id: string;
  kind: Kind;
  /** Empty when none was given. */
  topic: string;
  /** The topic, or else the first message. */
  name: string;
  star: boolean;
  unread: boolean;
  /** The oldest first. */
  said: Message[];
  /** When the partner last looked at it. */
  seen?: string;
}

/** What the person here writes in a record between two, and what the other one does. */
const sides = (row: Row, me: string) => (row.sender_id === me ? (["sender", "recipient"] as const) : (["recipient", "sender"] as const));
const text = (value: unknown) => (typeof value === "string" ? value : "");
const after = (one: string, other: unknown) => !other || Date.parse(one) > Date.parse(String(other));

export const lastOf = (talk: Talk) => talk.said[talk.said.length - 1];

/** The conversations, the one with the latest message first. An answer whose conversation is gone isn't shown. */
export function talksFrom(rows: Row[], me: string, unsent: ReadonlySet<string>): Talk[] {
  const byTalk = Map.groupBy(rows, (row) => text(row.thread_root_id) || text(row.id));
  const talks = [...byTalk].flatMap(([id, all]): Talk[] => {
    const root = all.find((row) => row.id === id);
    if (!root) return [];
    const said = all.map((row): Message => {
      const [mine, theirs] = sides(row, me);
      return { id: text(row.id), mine: mine === "sender", text: text(row.body), at: text(row.created_at), unsent: unsent.has(text(row.id)), quote: text(row.reply_to_id) || undefined, myFace: (row[`${mine}_tapback`] as Face | null) ?? undefined, theirFace: (row[`${theirs}_tapback`] as Face | null) ?? undefined };
    });
    // One on its way has the clock of this phone, and comes after all that arrived.
    said.sort((a, b) => Number(a.unsent) - Number(b.unsent) || Date.parse(a.at) - Date.parse(b.at));
    const [mine, theirs] = sides(root, me);
    const read = root[`${mine}_read_at`];
    return [{
      id,
      kind: text(root.category) in KINDS ? (root.category as Kind) : "note",
      topic: text(root.subject).trim(),
      name: text(root.subject).trim() || text(root.body).trim(),
      star: root.sender_favourited === true || root.recipient_favourited === true,
      unread: said.some((message) => !message.mine && after(message.at, read)),
      said,
      seen: text(root[`${theirs}_read_at`]) || undefined,
    }];
  });
  return talks.sort((a, b) => Date.parse(lastOf(b).at) - Date.parse(lastOf(a).at));
}

/** Whether the partner has seen the last message, when that is one's own: "Sending…", "Sent" or "Read 19:40". */
export function stateOf(talk: Talk, today: string): string | null {
  const last = lastOf(talk);
  if (!last.mine) return null;
  if (last.unsent) return "Sending…";
  if (!talk.seen || after(last.at, talk.seen)) return "Sent";
  const day = dayOf(new Date(talk.seen));
  return `Read ${day === dayOf(new Date(last.at)) ? "" : `${dayName(day, today)}, `}${clockOf(talk.seen)}`;
}

/** "Today", "Yesterday", or the day itself. */
export const dayName = (day: string, today: string) => (day === today ? "Today" : day === addDays(today, -1) ? "Yesterday" : day.slice(0, 4) === today.slice(0, 4) ? namedDay(day) : pastDay(day, today));
/** When the last message came, at the right of its row. */
export function whenOf(at: string, today: string): string {
  const day = dayOf(new Date(at));
  return day === today ? clockOf(at) : day === addDays(today, -1) ? "Yesterday" : day.slice(0, 4) === today.slice(0, 4) ? dayAndMonth(day) : pastDay(day, today);
}

/** What is typed for a new conversation. */
export interface Words {
  topic: string;
  kind: Kind;
  text: string;
}

const message = (me: string, partner: string, more: Row): Change => ({ table: "notes", row: { id: crypto.randomUUID(), sender_id: me, recipient_id: partner, thread_root_id: null, category: "note", subject: null, reply_to_id: null, created_at: new Date().toISOString(), ...more } });

export const begin = (me: string, partner: string, id: string, { topic, kind, text }: Words) => message(me, partner, { id, category: kind, subject: topic.trim() || null, body: text.trim() });
export const answer = (me: string, partner: string, talk: Talk, text: string, quote?: string) => message(me, partner, { thread_root_id: talk.id, body: text.trim(), reply_to_id: quote ?? null });

const root = (rows: Row[], talk: Talk) => rows.find((row) => row.id === talk.id);
/** Everything in it is seen now, or at the hour of the newest message where the clock of this phone is behind. */
export function see(rows: Row[], me: string, talk: Talk): Change[] {
  const row = root(rows, talk);
  if (!row) return [];
  const now = Math.max(Date.now(), ...talk.said.filter(({ mine }) => !mine).map(({ at }) => Date.parse(at) + 1));
  return [{ table: "notes", edit: { id: talk.id, [`${sides(row, me)[0]}_read_at`]: new Date(now).toISOString() } }];
}
/** Both share it, so it is set for both. */
export const favour = (talk: Talk): Change[] => [{ table: "notes", edit: { id: talk.id, sender_favourited: !talk.star, recipient_favourited: !talk.star } }];
/** The same reaction again takes it away. */
export const react = ({ id, mine, myFace }: Message, face: Face): Change[] => [{ table: "notes", edit: { id, [mine ? "sender_tapback" : "recipient_tapback"]: myFace === face ? null : face } }];
/** The database takes the answers along. Those that never got there go from this phone. */
export const removeTalk = (talk: Talk): Change[] => [talk.id, ...talk.said.filter(({ id, unsent }) => unsent && id !== talk.id).map(({ id }) => id)].map((id) => ({ table: "notes", remove: { id } }));

const LINK = /(https?:\/\/[^\s]*[^\s.,;:!?)])/;
/** The words of a message, every second piece a link. */
export const pieces = (text: string) => text.split(LINK);
