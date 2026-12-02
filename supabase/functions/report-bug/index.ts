// Sends a bug report by email via Resend. Deployed by
// .github/workflows/deploy-functions.yml, which also syncs BUG_EMAIL and
// RESEND_API_KEY from GitHub Actions secrets into this function's Supabase
// secrets — neither value is ever part of the static site build.
// Only for a signed-in user: the public key alone passes the platform's JWT
// gate, so the caller's session is checked here.

import { createClient } from "npm:@supabase/supabase-js@2";
import { publishableKey } from "../_shared/keys.ts";

const BUG_TYPES = new Set(["Wrong data", "Sync issue", "Display / layout", "Crash / error", "Idea", "Other"]);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = publishableKey();
  if (!supabaseUrl || !anonKey) return json({ error: "Server not configured" }, 500);
  const caller = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: callerUser } = await caller.auth.getUser();
  if (!callerUser?.user) return json({ error: "Not authenticated" }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const text = (value: unknown, max: number, fallback = "") => (typeof value === "string" ? value.trim().slice(0, max) : fallback);
  const bugType = text(body.bugType, 40);
  const location = text(body.location, 200);
  const comment = text(body.comment, 5000);
  const page = text(body.page, 200, "unknown");
  const timestamp = text(body.timestamp, 40) || new Date().toISOString();
  const userAgent = text(body.userAgent, 300, "unknown");
  const version = text(body.version, 100, "unknown");

  if (!BUG_TYPES.has(bugType) || !location) {
    return json({ error: "bugType and location are required" }, 400);
  }

  const bugEmail = Deno.env.get("BUG_EMAIL");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!bugEmail || !resendApiKey) {
    console.error("report-bug: BUG_EMAIL or RESEND_API_KEY not set");
    return json({ error: "Server not configured" }, 500);
  }

  const message = [
    `From: ${callerUser.user.email ?? callerUser.user.id}`,
    `Type: ${bugType}`,
    `Location: ${location}`,
    `Page: ${page}`,
    `Version: ${version}`,
    `Reported: ${timestamp}`,
    `User agent: ${userAgent}`,
    "",
    comment ? `Comment:\n${comment}` : "No additional comment.",
  ].join("\n");

  const resendRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: Deno.env.get("BUG_REPORT_FROM") ?? "Lauva Bug Reports <onboarding@resend.dev>",
      to: bugEmail,
      subject: `[Lauva bug report] ${bugType} — ${location}`,
      text: message,
    }),
  });

  if (!resendRes.ok) {
    console.error("report-bug: Resend request failed", resendRes.status, await resendRes.text());
    return json({ error: "Failed to send report" }, 502);
  }

  return json({ ok: true });
});
