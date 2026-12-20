"use client";

import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { ChevronIcon } from "@/components/ui/icons";

/** The small uppercase caption above a group of rows (iOS section header).
 * Muted by default; `color` tints it when the group needs emphasis. Its
 * horizontal inset comes from `className`, matching the rows below it. */
export function SectionHeader({
  as: Tag = "h3",
  color,
  className,
  children,
}: {
  as?: "h2" | "h3" | "h4" | "p" | "span";
  color?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag className={clsx("text-xs font-semibold tracking-wide uppercase", className)} style={{ color: color ?? "var(--text-muted)" }}>
      {children}
    </Tag>
  );
}

/** A section header that folds its group away: chevron, caption, and the
 * group's row count while folded. The caller decides what `open` shows. */
export function CollapsibleHeader({
  label,
  count,
  open,
  onToggle,
  as: Tag = "h3",
}: {
  label: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  as?: "h2" | "h3" | "h4";
}) {
  return (
    <Tag className="flex">
      <button type="button" onClick={onToggle} aria-expanded={open} className="hit-slop flex min-h-8 flex-1 items-center gap-1.5 px-3.5 text-left">
        <span className="shrink-0" style={{ color: "var(--text-muted)" }} aria-hidden="true">
          <ChevronIcon dir={open ? "down" : "right"} size={13} />
        </span>
        <SectionHeader as="span">{label}</SectionHeader>
        {!open && (
          <span className="ml-auto text-xs font-medium tabular-nums" style={{ color: "var(--text-muted)" }}>
            {count}
          </span>
        )}
      </button>
    </Tag>
  );
}

/** A titled group inside a list screen (Expiration's date buckets,
 * Reminders' per-list groups, the Agenda urgency buckets): an iOS-style
 * section header — small uppercase label and count — above a white card of
 * rows. `accent` colours the label when a group needs emphasis (e.g. an
 * overdue bucket).
 *
 * Pass `collapsible` to make the header a toggle (a chevron replaces the
 * icon); `defaultOpen` sets its initial state. */
export function ListSection({
  icon,
  label,
  count,
  accent,
  collapsible = false,
  defaultOpen = true,
  children,
}: {
  icon?: ReactNode;
  label: string;
  count?: number;
  accent?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const shown = !collapsible || open;
  const headColor = accent ?? "var(--text-muted)";

  const head = (
    <>
      {collapsible ? (
        <span className="shrink-0" style={{ color: headColor }} aria-hidden="true">
          <ChevronIcon dir={open ? "down" : "right"} size={13} />
        </span>
      ) : (
        icon && (
          <span className="shrink-0" style={{ color: headColor }} aria-hidden="true">
            {icon}
          </span>
        )
      )}
      <SectionHeader color={headColor}>{label}</SectionHeader>
      {count != null && (
        <span className="ml-auto text-xs font-medium tabular-nums" style={{ color: "var(--text-muted)" }}>
          {count}
        </span>
      )}
    </>
  );

  return (
    <section className="flex flex-col gap-1.5">
      {collapsible ? (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="hit-slop flex min-h-8 items-center gap-1.5 px-3.5 text-left">
          {head}
        </button>
      ) : (
        <div className="flex min-h-8 items-center gap-1.5 px-3.5">{head}</div>
      )}
      {shown && (
        <div className="grouped-card px-3">
          {children}
        </div>
      )}
    </section>
  );
}
