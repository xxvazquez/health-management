// Tells the other person's devices that a message arrived, at once. The app calls
// it with {"id": "<message>"} when the database has the message, and with
// {"id": "<conversation>", "remind": true} for Remind under a message not read yet.
// It says who wrote, never what. The reminder of every morning is in home-reminders.

import { createClient } from "npm:@supabase/supabase-js@2";
import { secretKey } from "../_shared/keys.ts";
import { canPush, nameFor, pushTo, unreadOf } from "../_shared/push.ts";
import { isUnread, messageTag } from "../_shared/unread.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, secretKey()!);
const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };
const answer = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return answer({ error: "Method not allowed" }, 405);
  if (!canPush) return answer({ error: "The keys for notifications are missing" }, 500);
  try {
    const { data: caller } = await admin.auth.getUser((request.headers.get("Authorization") ?? "").replace(/^Bearer /i, ""));
    const me = caller.user?.id;
    if (!me) return answer({ error: "Not signed in" }, 401);

    const { id, remind } = await request.json().catch(() => ({}));
    if (typeof id !== "string") return answer({ error: "No message" }, 400);
    const { data: message, error } = await admin.from("notes").select("id, sender_id, recipient_id, thread_root_id, last_message_at, sender_read_at, recipient_read_at").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    // Whoever isn't part of it learns nothing, not even that it exists.
    if (!message || (remind ? message.thread_root_id || ![message.sender_id, message.recipient_id].includes(me) : message.sender_id !== me)) return answer({ error: "No message" }, 404);

    const other = message.sender_id === me ? message.recipient_id : message.sender_id;
    if (remind && !isUnread(message, other)) return answer({ read: true });
    const talk = message.thread_root_id ?? message.id;
    const [title, unread] = await Promise.all([nameFor(admin, other, me), unreadOf(admin, other)]);
    const body = remind ? "Reminded you of a message" : message.thread_root_id ? "Replied to you" : "Sent you a message";
    return answer({ sent: await pushTo(admin, other, { title, body, tag: messageTag(talk), talk, badge: unread.length }) });
  } catch (failure) {
    console.error("notify-message failed", failure);
    return answer({ error: "Failed" }, 500);
  }
});
