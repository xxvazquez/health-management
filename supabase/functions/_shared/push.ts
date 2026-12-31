import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { isUnread, type Thread, type Told } from "./unread.ts";

const keys = { public: Deno.env.get("VAPID_PUBLIC_KEY"), private: Deno.env.get("VAPID_PRIVATE_KEY") };
/** Without its keys nothing can be sent to a phone. */
export const canPush = Boolean(keys.public && keys.private);
if (canPush) webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:support@lauva.pl", keys.public!, keys.private!);

/** Sends it to every device of one person that has notifications on, and says to how many it went. One that is gone for good is forgotten. */
export async function pushTo(admin: SupabaseClient, person: string, told: Told): Promise<number> {
  const { data, error } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth_key").eq("user_id", person);
  if (error) throw new Error(error.message);
  const sent = await Promise.all(
    (data as { endpoint: string; p256dh: string; auth_key: string }[]).map(async ({ endpoint, p256dh, auth_key }) => {
      try {
        await webpush.sendNotification({ endpoint, keys: { p256dh, auth: auth_key } }, JSON.stringify(told));
        return true;
      } catch (refused) {
        const { statusCode } = refused as { statusCode?: number };
        if (statusCode === 404 || statusCode === 410) await admin.from("push_subscriptions").delete().eq("user_id", person).eq("endpoint", endpoint);
        else console.error("A notification was refused", statusCode);
        return false;
      }
    }),
  );
  return sent.filter(Boolean).length;
}

/** The conversations with something new for a person, the latest first. */
export async function unreadOf(admin: SupabaseClient, person: string): Promise<(Thread & { id: string })[]> {
  const { data, error } = await admin.from("notes").select("id, sender_id, recipient_id, last_message_at, sender_read_at, recipient_read_at").is("thread_root_id", null).or(`sender_id.eq.${person},recipient_id.eq.${person}`).order("last_message_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as (Thread & { id: string })[]).filter((thread) => isUnread(thread, person));
}

/** What `reader` calls the other person, or else the beginning of that one's email. */
export async function nameFor(admin: SupabaseClient, reader: string, other: string): Promise<string> {
  const { data } = await admin.from("user_preferences").select("name:prefs->homeNames->>partner").eq("user_id", reader).maybeSingle();
  const given = (data as { name: string | null } | null)?.name?.trim();
  if (given) return given;
  const { data: found } = await admin.auth.admin.getUserById(other);
  const word = found.user?.email?.split("@")[0] ?? "";
  return word ? word.charAt(0).toUpperCase() + word.slice(1) : "Your partner";
}
