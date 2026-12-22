"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { ItemMark } from "@/components/log/ItemGrid";
import type { LoggedItem } from "@/components/log/logDerived";
import type { DaySection } from "@/components/log/logSections";
import { TimeField } from "@/components/ui/TimeField";
import { ChevronIcon } from "@/components/ui/icons";

export interface SectionSummary {
  id: DaySection;
  label: string;
  /** "7 logged", "Day 3"; null with nothing logged. */
  figure: string | null;
  /** What's logged, in words, for desktop's one-line rows. */
  text: string;
  /** Symptoms, shown with their levels instead of `text`. */
  levels?: LoggedItem[];
  /** How to use the section, in place of the summary while it's open. */
  hint?: string;
}

/** Desktop: each section on one line, opening in place, one at a time. */
export function SectionAccordion({
  sections,
  openId,
  onToggle,
  children,
}: {
  sections: SectionSummary[];
  openId: DaySection | null;
  onToggle: (id: DaySection) => void;
  /** The open section's content. */
  children: ReactNode;
}) {
  const openRef = useRef<HTMLElement>(null);
  // Closing the section above can leave the one just opened off screen.
  useEffect(() => {
    if (openId && openRef.current && openRef.current.getBoundingClientRect().top < 0) openRef.current.scrollIntoView({ block: "start" });
  }, [openId]);

  return (
    <div>
      {sections.map((s) => {
        const open = s.id === openId;
        return (
          <section key={s.id} ref={open ? openRef : undefined} aria-label={s.label} className="border-b last:border-b-0" style={{ borderColor: "var(--log-line)" }}>
            <button
              type="button"
              onClick={() => onToggle(s.id)}
              aria-expanded={open}
              className="grid min-h-[52px] w-full grid-cols-[132px_100px_minmax(0,1fr)_20px] items-center px-5 py-1.5 text-left text-sm hover:bg-black/[0.02]"
              style={{ color: "var(--text-secondary)" }}
            >
              <strong className="text-base" style={{ color: "var(--text-primary)" }}>
                {s.label}
              </strong>
              <span>{s.figure}</span>
              {open || !s.levels?.length ? (
                <span>{open ? s.hint : s.text}</span>
              ) : (
                <span className="flex flex-wrap gap-x-[18px] gap-y-1.5" style={{ color: "var(--text-primary)" }}>
                  {s.levels.map((i) => (
                    <span key={i.identity} className="inline-flex items-center gap-1.5">
                      <ItemMark level={i.value} />
                      <span className="sr-only">level {i.value}</span>
                      {i.name}
                    </span>
                  ))}
                </span>
              )}
              <ChevronIcon dir={open ? "up" : "down"} size={16} />
            </button>
            {open && <div className="px-5 pb-3.5">{children}</div>}
          </section>
        );
      })}
    </div>
  );
}

export interface SectionRow {
  id: string;
  label: string;
  figure?: string | null;
  active?: boolean;
  href?: string;
  onOpen?: () => void;
}

/** Name, figure and chevron, 44px each: a phone's sections under a divider,
 * or a tablet's section column with the open one filled. */
export function SectionRows({ rows, column = false }: { rows: SectionRow[]; column?: boolean }) {
  const cls = column
    ? "flex min-h-11 w-full items-center gap-2 rounded-lg py-1 pr-2.5 pl-3.5 text-left text-base"
    : "flex min-h-11 w-full items-center gap-2 border-t text-left text-base active:opacity-60";
  return (
    <div>
      {rows.map((r) => {
        const style = { borderColor: "var(--log-line)", background: r.active ? "var(--log-side-on)" : undefined };
        const content = (
          <>
            <span className="min-w-0 flex-1">{r.label}</span>
            <span className="text-sm" style={{ color: r.active ? "var(--text-primary)" : "var(--text-secondary)" }}>
              {r.figure}
            </span>
            <span style={{ color: r.active ? "var(--text-primary)" : "var(--text-secondary)" }} aria-hidden="true">
              <ChevronIcon dir="right" size={15} />
            </span>
          </>
        );
        return r.href ? (
          <Link key={r.id} href={r.href} className={cls} style={style}>
            {content}
          </Link>
        ) : (
          <button key={r.id} type="button" onClick={r.onOpen} aria-current={r.active ? "page" : undefined} className={cls} style={style}>
            {content}
          </button>
        );
      })}
    </div>
  );
}

/** Under a section's items: its Trends and Settings links, and the time new entries get. */
export function SectionFooter({
  trends,
  manageHref,
  time,
}: {
  trends?: { href: string; label: string };
  manageHref?: string;
  time?: { value: string; onChange: (time: string) => void; explicit: boolean };
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-2 text-sm" style={{ borderColor: "var(--log-line)", color: "var(--ui-accent)" }}>
      {trends && (
        <Link href={trends.href} className="hit-slop">
          {trends.label}
        </Link>
      )}
      {manageHref && (
        <Link href={manageHref} className="hit-slop">
          Manage items
        </Link>
      )}
      {time && (
        <span className="ml-auto flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
          Time logged
          <TimeField value={time.value} onChange={time.onChange} explicit={time.explicit} />
        </span>
      )}
    </div>
  );
}
