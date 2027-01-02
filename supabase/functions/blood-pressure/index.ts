// Saves the blood pressure readings a Shortcut on an iPhone sends from Apple Health.
// It can't sign in, so it sends the key its owner made in Settings, which only
// lets readings in. It answers in plain words, which the phone shows.

import { database as admin } from "../_shared/client.ts";
import { DELETED, newFrom, readSent, saidOf, type Sent } from "../_shared/pressure.ts";

/** Far more than a lifetime of readings. */
const MOST = 4_000_000;
/** How many rows the database gives at once. */
const PAGE = 1000;
const say = (words: string, status = 200) => new Response(words, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

async function storedOf(owner: string) {
  const all: (Sent & { id: string })[] = [];
  for (;;) {
    const { data, error } = await admin.from("blood_pressure").select("id, measured_at, systolic, diastolic").eq("user_id", owner).order("id").range(all.length, all.length + PAGE - 1);
    if (error) throw new Error(error.message);
    all.push(...data);
    if (data.length < PAGE) return all;
  }
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return say("Only the Shortcut can use this.", 405);
  try {
    const token = request.headers.get("x-lauva-key")?.trim();
    const { data: key, error } = token ? await admin.from("health_import_tokens").select("owner_id").eq("token", token).maybeSingle() : { data: null, error: null };
    if (error) throw new Error(error.message);
    if (!key) return say("Lauva doesn’t know this key. Copy it again in Lauva: Settings, Apple Health.", 401);
    const owner: string = key.owner_id;

    if (Number(request.headers.get("content-length")) > MOST) return say("That is too much at once.", 413);
    const sent = readSent(await request.text());
    if (typeof sent === "string") return say(sent, 400);

    const [stored, settings] = await Promise.all([storedOf(owner), admin.from("user_preferences").select("prefs").eq("user_id", owner).maybeSingle()]);
    if (settings.error) throw new Error(settings.error.message);
    const fresh = await newFrom(sent.readings, stored, settings.data?.prefs?.[DELETED] ?? {}, owner);
    if (fresh.length) {
      const saved = await admin.from("blood_pressure").upsert(fresh.map((reading) => ({ ...reading, user_id: owner })), { onConflict: "id", ignoreDuplicates: true });
      if (saved.error) throw new Error(saved.error.message);
    }
    // Only says when it last came, so that it can fail without losing anything.
    await admin.from("health_import_tokens").update({ last_used_at: new Date().toISOString() }).eq("token", token);
    return say(saidOf(fresh.length, sent.single, sent.odd));
  } catch (failure) {
    console.error("blood-pressure failed", failure);
    return say("Lauva couldn’t save them. Nothing is lost: run the Shortcut again later.", 500);
  }
});
