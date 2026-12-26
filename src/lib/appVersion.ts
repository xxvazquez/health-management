/** Build details baked in by next.config.ts. */
export function appVersion(): { version: string; date: string | null } {
  const hash = process.env.NEXT_PUBLIC_COMMIT_HASH;
  const date = new Date(process.env.NEXT_PUBLIC_COMMIT_DATE ?? "");
  return {
    version: [`v${process.env.NEXT_PUBLIC_APP_VERSION}`, hash].filter(Boolean).join(" · "),
    date: Number.isNaN(date.getTime())
      ? null
      : date.toLocaleString("en-GB", { day: "numeric", month: "short", year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" }),
  };
}
