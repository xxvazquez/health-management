import type { ReactNode } from "react";
import clsx from "clsx";

/** Hover wash for a sidebar row, a faint mix of the text colour so it shows in every theme. */
const HOVER_CLS = "hover:bg-[color-mix(in_oklab,var(--text-primary)_5%,transparent)]";

/**
 * One row of a desktop secondary sidebar (Settings' sections, a Log
 * section's categories): plain on the page background, the open one tinted
 * in `accent`, never a card. A leading icon, the label (its semibold width
 * reserved so the column never shifts when the selection moves) and an
 * optional trailing figure.
 */
export function SidebarItem({
  label,
  icon,
  trailing,
  active,
  accent = "var(--ui-accent)",
  current = "page",
  onClick,
}: {
  label: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  active: boolean;
  accent?: string;
  /** What `aria-current` names: a page of sections, or the chosen item of a list. */
  current?: "page" | "true";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? current : undefined}
      className={clsx("flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm transition-colors pointer-fine:min-h-9", !active && HOVER_CLS)}
      style={{
        background: active ? `color-mix(in oklab, ${accent} var(--tint-pct), transparent)` : "transparent",
        color: "var(--text-primary)",
        fontWeight: active ? 600 : 400,
      }}
    >
      {icon}
      <SidebarLabel label={label} />
      {trailing}
    </button>
  );
}

/** The label with a hidden semibold copy holding its width. */
export function SidebarLabel({ label }: { label: string }) {
  return (
    <span className="grid min-w-0 flex-1">
      <span className="truncate">{label}</span>
      <span className="invisible h-0 truncate font-semibold" aria-hidden="true">
        {label}
      </span>
    </span>
  );
}

export const SIDEBAR_LINK_CLS = clsx("flex min-h-11 items-center gap-2.5 rounded-lg px-2 text-sm transition-colors pointer-fine:min-h-9", HOVER_CLS);
