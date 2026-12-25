// The project's secret key, as injected into every Edge Function. It arrives
// in a JSON dictionary (SUPABASE_SECRET_KEYS, "default" entry); the legacy
// JWT key is only a fallback for a runtime that doesn't provide it.

function defaultKey(envName: string): string | undefined {
  const raw = Deno.env.get(envName);
  if (!raw) return undefined;
  try {
    const key = JSON.parse(raw)?.default;
    return typeof key === "string" && key ? key : undefined;
  } catch {
    return undefined;
  }
}

/** Server-only key that bypasses RLS. */
export function secretKey(): string | undefined {
  return defaultKey("SUPABASE_SECRET_KEYS") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
}

/** Whether pg_cron sent this: only it has the project's secret key, on the `apikey` header. */
export function isScheduledCall(request: Request): boolean {
  const secret = secretKey();
  return !!secret && request.headers.get("apikey") === secret;
}
