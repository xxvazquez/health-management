"use client";

import { useSetAppearance } from "@/components/ThemeManager";
import { useThemePref, type ThemePref } from "@/lib/theme";

const NEXT: Record<ThemePref, ThemePref> = { light: "dark", dark: "system", system: "light" };
const PREF_LABEL: Record<ThemePref, string> = { light: "Light", dark: "Dark", system: "System" };

function ThemeIcon({ pref }: { pref: ThemePref }) {
  if (pref === "light") {
    return (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <circle cx="10" cy="10" r="3.6" />
        <path d="M10 2.6v1.8M10 15.6v1.8M17.4 10h-1.8M4.4 10H2.6M15.2 4.8l-1.3 1.3M6.1 13.9l-1.3 1.3M15.2 15.2l-1.3-1.3M6.1 6.1 4.8 4.8" />
      </svg>
    );
  }
  if (pref === "dark") {
    return (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" stroke="none">
        <path d="M15.8 12.4A6.6 6.6 0 0 1 7.6 4.2a6.6 6.6 0 1 0 8.2 8.2Z" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="10" cy="10" r="6.6" />
      <path d="M10 3.4a6.6 6.6 0 0 1 0 13.2Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** One-tap appearance cycle (Light → Dark → System → …) as an icon button in
 * the menu's header; the icon shows the current mode. The fuller picker lives
 * on Settings → Appearance. */
export function ThemeToggleButton({ className = "size-8" }: { className?: string }) {
  const pref = useThemePref();
  const { setTheme } = useSetAppearance();
  const label = `Appearance: ${PREF_LABEL[pref]}`;
  return (
    <button
      type="button"
      onClick={() => setTheme(NEXT[pref])}
      aria-label={`${label}. Tap to change.`}
      title={label}
      className={`tap-target flex shrink-0 items-center justify-center rounded-control transition-colors hover:bg-[color-mix(in_oklab,var(--text-primary)_6%,transparent)] ${className}`}
      style={{ color: "var(--text-muted)" }}
    >
      <ThemeIcon pref={pref} />
    </button>
  );
}
