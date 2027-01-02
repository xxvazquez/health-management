// Emails two linked people the home tasks that are due, at the hour chosen in
// each task. Runs every 15 minutes through pg_cron: see "Home reminders" at the
// end of supabase/schema.sql. When a task is due: ../_shared/homeDue.ts.
//
// A task is marked as reminded only once everyone's email was accepted. If one
// fails, the next run sends again, and Resend drops what someone already got:
// the same email to the same person has the same Idempotency-Key.
//
// On Mondays it also emails the results of the week before, to whoever turned that
// on in Settings and recorded something in an area chosen there. Nothing notes that
// it was sent: it goes out only within an hour, where one key for the whole day
// keeps it to one, also when a record of that week changes in between.
//
// Once a day, from 9 in the morning, it also reminds the phones of whoever still
// has an unread message. notes_digest_state keeps the day that was looked at.
//
// Called with {"example": "<address>"}, it only sends that address the email
// with made-up tasks, and with "weekly": true the one of Mondays. It needs the same key as the scheduled call.

import { database as supabase } from "../_shared/client.ts";
import { isScheduledCall } from "../_shared/keys.ts";
import { canPush, nameFor, pushTo, unreadOf } from "../_shared/push.ts";
import { unreadTold } from "../_shared/unread.ts";
import { dueNow, emailOf, exampleOf, localNow, possible, type Due, type EntryRow, type TaskRow } from "./due.ts";
import { STEPS } from "../_shared/records.ts";
import { feelingsWeek, homeWeek, isWeekly, lastOfEach, mealsWeek, routinesWeek, shownTo, stoolWeek, supplementsWeek, symptomsWeek, weekBefore, weeklyEmail, weeklyExample, workoutWeek, type CheckinRow, type DoneRow, type ExerciseRow, type FeelingGroups, type ItemRow, type LeftOut, type LiftRow, type LogRow, type MealRows, type Result } from "./weekly.ts";

/** From when on the phones are reminded of unread messages. */
const UNREAD_AT = "09:00";
const timeZone = Deno.env.get("DIGEST_TIMEZONE") || "Europe/Warsaw";

function read<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}

async function hash(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Sends it once: what is the `same` goes to one person only once a day. */
async function send(to: string, day: string, email: ReturnType<typeof emailOf>, same = email.html): Promise<boolean> {
  const from = Deno.env.get("REMINDERS_FROM") ?? Deno.env.get("NOTES_FROM") ?? "Lauva <onboarding@resend.dev>";
  const answer = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json", "Idempotency-Key": await hash([to, day, same].join("\n")) },
    body: JSON.stringify({ from, to, ...email }),
  });
  if (!answer.ok) console.error("home-reminders: an email was refused", answer.status, await answer.text());
  return answer.ok;
}

async function remind(): Promise<number> {
  const now = localNow(timeZone);
  const tasks = read(await supabase.from("home_tasks").select("id, owner_id, name, repeat, every, remind_from, remind_at, reminded_on").eq("is_shared", true).eq("is_archived", false).eq("print_only", false).lte("remind_from", now.day).order("sort_order")) as TaskRow[];
  const entries = await Promise.all(
    possible(tasks, now).map(async ({ id }) => read(await supabase.from("home_task_entries").select("task_id, date, covers").eq("task_id", id).lte("date", now.day).order("date", { ascending: false }).limit(20)) as EntryRow[]),
  );
  const due = dueNow(tasks, entries.flat(), now);
  if (!due.length) return 0;

  // Those of two linked people go out together, whoever added them.
  const links = read(await supabase.from("partner_links").select("user_a_id, user_b_id")) as { user_a_id: string; user_b_id: string }[];
  const homes = new Map<string, { people: string[]; due: Due[] }>();
  for (const one of due) {
    const owner = one.task.owner_id;
    const link = links.find(({ user_a_id, user_b_id }) => user_a_id === owner || user_b_id === owner);
    const people = link ? [link.user_a_id, link.user_b_id] : [owner];
    const home = homes.get(people.join()) ?? { people, due: [] as Due[] };
    home.due.push(one);
    homes.set(people.join(), home);
  }

  let sent = 0;
  for (const home of homes.values()) {
    const email = emailOf(home.due, now.day);
    const accepted = await Promise.all(home.people.map((person) => sendTo(person, now.day, email)));
    if (!accepted.every(Boolean)) continue;
    read(await supabase.from("home_tasks").update({ reminded_on: now.day }).in("id", home.due.map(({ task }) => task.id)).select("id"));
    sent += accepted.length;
  }
  return sent;
}

async function sendTo(person: string, day: string, email: ReturnType<typeof emailOf>, same?: string): Promise<boolean> {
  const { data, error } = await supabase.auth.admin.getUserById(person);
  if (error || !data.user?.email) return false;
  return send(data.user.email, day, email, same);
}

interface Wanted {
  user_id: string;
  at: string;
  hidden: LeftOut;
  without: LeftOut;
  order: string[] | null;
  symptoms: string[] | null;
  feelings: FeelingGroups;
  /** The group of symptoms that happened once. Their number of days says nothing. */
  oneOffs: string | null;
  partner: string | null;
}

/** What was recorded on those days, for each area that counts for them and has a record. What is archived isn't there either. */
async function resultsOf({ user_id: person, hidden, without, order, symptoms, feelings, oneOffs, partner }: Wanted, { from, to }: { from: string; to: string }): Promise<Result[]> {
  const links = read(await supabase.from("partner_links").select("user_a_id, user_b_id").or(`user_a_id.eq.${person},user_b_id.eq.${person}`)) as { user_a_id: string; user_b_id: string }[];
  const both = links.flatMap(({ user_a_id, user_b_id }) => [user_a_id, user_b_id]);
  const doneOf = async (tasks: { id: string }[]) => (tasks.length ? (read(await supabase.from("home_task_entries").select("task_id, date, covers, amount, person_id").in("task_id", tasks.map(({ id }) => id)).gte("date", from).lte("date", to)) as DoneRow[]) : []);
  const own = (supplement: boolean) => supabase.from("home_tasks").select("id, name, repeat").eq("owner_id", person).eq("is_shared", false).eq("is_supplement", supplement).eq("is_archived", false).eq("print_only", false).order("sort_order").order("id");
  const items = async () => (read(await supabase.from("symptom_items").select("id, name, category_id").eq("user_id", person).eq("is_archived", false)) as ItemRow[]).filter(({ category_id }) => category_id !== oneOffs);
  const logs = async () => read(await supabase.from("symptom_logs").select("item_id, date, value, updated_at").eq("user_id", person).gte("date", from).lte("date", to)) as LogRow[];
  const those: Record<ReturnType<typeof shownTo>[number], () => Promise<Result | null>> = {
    stool: async () => stoolWeek(read(await supabase.from("stool_logs").select("bristol_scores").eq("user_id", person).gte("date", from).lte("date", to)) as { bristol_scores: number[] }[]),
    symptoms: async () => symptomsWeek(await items(), await logs(), feelings, symptoms),
    feelings: async () => feelingsWeek(read(await supabase.from("checkins").select("date, mood, energy, overwhelm").eq("user_id", person).gte("date", from).lte("date", to)) as CheckinRow[], await items(), await logs(), feelings, symptoms),
    workout: async () => {
      const exercises = read(await supabase.from("workout_items").select("id, name, unit, extra_units").eq("user_id", person).eq("is_archived", false).neq("unit", STEPS)) as ExerciseRow[];
      const logs = () => supabase.from("workout_logs").select("item_id, date, weight_kg, extras, updated_at").eq("user_id", person);
      const lifts = read(await logs().gte("date", from).lte("date", to)) as LiftRow[];
      const before = await Promise.all(lastOfEach(lifts).map(async ({ item_id, date }) => read(await logs().eq("item_id", item_id).lt("date", date).order("date", { ascending: false }).order("updated_at", { ascending: false }).limit(1)) as LiftRow[]));
      return workoutWeek(exercises, lifts, before.flat(), order);
    },
    meals: async () => {
      const inWeek = (table: string, columns: string) => supabase.from(table).select(columns).eq("user_id", person).gte("date", from).lte("date", to);
      return mealsWeek({
        foods: read(await supabase.from("food_items").select("id, name, is_archived").eq("user_id", person)) as MealRows["foods"],
        logs: read(await inWeek("food_logs", "item_id, date, meal_tag")) as unknown as MealRows["logs"],
        about: read(await inWeek("meals", "date, meal_tag, rating")) as unknown as MealRows["about"],
      });
    },
    supplements: async () => {
      const supplements = read(await own(true)) as { id: string; name: string }[];
      return supplementsWeek(supplements, await doneOf(supplements));
    },
    routines: async () => {
      const routines = read(await own(false)) as Parameters<typeof routinesWeek>[0];
      return routinesWeek(routines, await doneOf(routines));
    },
    home: async () => {
      const tasks = read(await supabase.from("home_tasks").select("id").in("owner_id", both).eq("is_shared", true).eq("print_only", false)) as { id: string }[];
      const settings = read(await supabase.from("home_settings").select("owner_id").in("owner_id", both).order("created_at").order("owner_id").limit(1)) as { owner_id: string }[];
      return homeWeek(await doneOf(tasks), person, partner?.trim() || "Partner", settings[0]?.owner_id ?? null);
    },
  };
  const found = await Promise.all(shownTo(hidden, without, links.length > 0).map((area) => those[area]()));
  return found.filter((result) => result !== null);
}

async function tellOfWeek(): Promise<number> {
  const now = localNow(timeZone);
  const all = read(await supabase.from("user_preferences").select("user_id, at:prefs->>weeklyEmail, hidden:prefs->hiddenOnDay, without:prefs->weeklyWithout, order:prefs->orders->workout, symptoms:prefs->orders->symptoms, feelings:prefs->feelingGroups, oneOffs:prefs->>oneOffs, partner:prefs->homeNames->>partner").not("prefs->>weeklyEmail", "is", null)) as Wanted[];
  const sent = await Promise.all(
    all.filter(({ at }) => isWeekly(at, now)).map(async (wanted) => {
      const results = await resultsOf(wanted, weekBefore(now.day));
      return results.length > 0 && sendTo(wanted.user_id, now.day, weeklyEmail(now.day, results), "the week");
    }),
  );
  return sent.filter(Boolean).length;
}

/** Looks once a day, so a message of the afternoon waits until the next morning. */
async function remindOfUnread(): Promise<number> {
  const now = localNow(timeZone);
  if (!canPush || now.clock < UNREAD_AT) return 0;
  const phones = read(await supabase.from("push_subscriptions").select("user_id")) as { user_id: string }[];
  const looked = read(await supabase.from("notes_digest_state").select("user_id").eq("last_sent_date", now.day)) as { user_id: string }[];
  const people = [...new Set(phones.map(({ user_id }) => user_id))].filter((person) => !looked.some(({ user_id }) => user_id === person));
  const sent = await Promise.all(
    people.map(async (person) => {
      const unread = await unreadOf(supabase, person);
      // Noted first: a reminder too few is better than one every 15 minutes.
      read(await supabase.from("notes_digest_state").upsert({ user_id: person, last_sent_date: now.day, updated_at: new Date().toISOString() }).select("user_id"));
      if (!unread.length) return 0;
      const [{ sender_id, recipient_id }] = unread;
      return pushTo(supabase, person, unreadTold(await nameFor(supabase, person, sender_id === person ? recipient_id : sender_id), unread.map(({ id }) => id)));
    }),
  );
  return sent.reduce((sum, n) => sum + n, 0);
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!isScheduledCall(request)) return new Response("Unauthorized", { status: 401 });
  if (!Deno.env.get("RESEND_API_KEY")) return new Response("RESEND_API_KEY is missing", { status: 500 });
  try {
    const { example, weekly } = await request.json().catch(() => ({}));
    if (example) {
      const { day } = localNow(timeZone);
      return Response.json({ sent: Number(await send(example, day, weekly ? weeklyExample(day) : exampleOf(day))) });
    }
    // One that fails doesn't keep the other from going out.
    const runs = await Promise.allSettled([remind(), tellOfWeek(), remindOfUnread()]);
    const failed = runs.find((run) => run.status === "rejected");
    if (failed) throw failed.reason;
    return Response.json({ sent: runs.reduce((sum, run) => sum + (run.status === "fulfilled" ? run.value : 0), 0) });
  } catch (error) {
    console.error("home-reminders failed", error);
    return new Response("Failed", { status: 500 });
  }
});
