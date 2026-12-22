"use client";

import clsx from "clsx";
import { useAuth } from "@/lib/supabase/AuthContext";
import { displayNameFromEmail } from "@/components/auth/AccountPanel";

function PersonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="10" cy="7" r="3.2" />
      <path d="M3.8 16.4a6.3 6.3 0 0 1 12.4 0" />
    </svg>
  );
}

/** The main menu's account entry — "Log in" when signed out, the account
 * name when signed in (wrapping rather than cut off when it's long).
 * Styled like the links above it; sync health is in the footer below. Both
 * states open the single shared AccountPanel. */
export function AccountMenuButton({ collapsed, onOpen }: { collapsed?: boolean; onOpen?: () => void }) {
  const { configured, session, loading, openPanel } = useAuth();

  if (!configured || loading) return null;

  const label = session ? displayNameFromEmail(session.user.email ?? "") : "Log in";

  function handleOpen() {
    onOpen?.();
    openPanel();
  }

  return (
    <button
      type="button"
      onClick={handleOpen}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className={clsx(
        "tap-target flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-[var(--page-plane)] lg:py-2",
        collapsed && "justify-center px-0",
      )}
      style={{ color: session ? "var(--text-secondary)" : "var(--ui-accent)" }}
    >
      <span className="shrink-0" style={{ color: session ? "var(--text-muted)" : "var(--ui-accent)" }}>
        <PersonIcon />
      </span>
      {!collapsed && <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>}
    </button>
  );
}
