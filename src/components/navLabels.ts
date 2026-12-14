/** Canonical display name for each top-level route. Defined once here so
 * the sidebar (Nav), the mobile tab bar (BottomNav) and the bug-report
 * location field all read the same wording and can't drift apart.
 *
 * Most routes keep their old URLs through the restructure and only the
 * display name changes (`/analytics` → "Trends", `/medical` → "Health",
 * `/personal` → "Notes"). Agenda lives at `/agenda` (`/overview`
 * redirects); the Notes area lives at `/personal` and absorbs `/home`
 * (which redirects). Messages (`/notes`) is a primary nav item, shown only
 * when a partner is linked. */
export const NAV_LABEL: Record<string, string> = {
  "/log": "Log",
  "/agenda": "Agenda",
  "/overview": "Agenda",
  "/analytics": "Trends",
  "/medical": "Health",
  "/personal": "Notes",
  "/home": "Notes",
  "/notes": "Messages",
  "/manage": "Settings",
  "/my-drive": "Google Drive",
  "/help": "Help",
};

/** Each top-level area's own accent, for its create button, menus and
 * badges. Log's sections and Trends' dashboards take theirs from
 * `components/log/logSections.ts` and `TYPE_ACCENT`. */
export const AREA_ACCENT = {
  agenda: "var(--series-berry)",
  messages: "var(--series-magenta)",
  health: "var(--ui-accent)",
  settings: "var(--ui-accent)",
  app: "var(--ui-accent)",
} as const;
