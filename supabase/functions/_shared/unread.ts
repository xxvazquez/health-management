/** The first message of a conversation, with when each of the two last looked. */
export interface Thread {
  sender_id: string;
  recipient_id: string;
  last_message_at: string;
  sender_read_at: string | null;
  recipient_read_at: string | null;
}

/** Whether this person hasn't seen the last message of a conversation yet. */
export function isUnread(thread: Thread, person: string): boolean {
  const seen = thread.sender_id === person ? thread.sender_read_at : thread.recipient_read_at;
  return !seen || Date.parse(seen) < Date.parse(thread.last_message_at);
}

/** What a notification says. Never the words of a message: a locked phone shows it to anyone. */
export interface Told {
  title: string;
  body: string;
  /** Another one with the same tag takes its place. */
  tag: string;
  /** The conversation a tap opens. */
  talk?: string;
  /** How many conversations have something new, for the app's icon. */
  badge: number;
}

export const messageTag = (talk: string) => `message ${talk}`;

/** The reminder of the morning, for conversations that are still unread. */
export function unreadTold(from: string, talks: string[]): Told {
  const n = talks.length;
  return { title: from, body: n === 1 ? "A message you haven’t read yet" : `${n} conversations you haven’t read yet`, tag: "unread", talk: n === 1 ? talks[0] : undefined, badge: n };
}
