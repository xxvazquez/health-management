/** Build details baked in by next.config.ts. */
export function appVersion(): { version: string; date: string | null } {
  const hash = process.env.NEXT_PUBLIC_COMMIT_HASH;
  const date = new Date(process.env.NEXT_PUBLIC_COMMIT_DATE ?? "");
  return {
    version: [`v${process.env.NEXT_PUBLIC_APP_VERSION}`, hash].filter(Boolean).join(" · "),
    date: Number.isNaN(date.getTime())
      ? null
      : date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" }),
  };
}

/** The same on one line, with the name. */
export function appVersionLabel(): string {
  const { version, date } = appVersion();
  return [`Lauva ${version}`, date].filter(Boolean).join(" · ");
}
