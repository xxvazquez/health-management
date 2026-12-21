"use client";

import { usePathname } from "next/navigation";
import clsx from "clsx";
import type { ReactNode } from "react";

/** The one place a page's content width is set, by route. Every page
 * starts at the same left edge beside the sidebar, whatever its width, so
 * the title never shifts sideways when switching pages; the page itself
 * never sets its own outer width.
 *
 * - **720px** — Agenda's list.
 * - **max-w-3xl** — plain documentation: Help.
 * - **max-w-5xl** — a list beside what's open: Messages' conversations,
 *   Notes' journal entries.
 * - **max-w-6xl** — the page genuinely uses the width: Log's tap-grid, the
 *   Trends dashboards and Settings (Home's two columns beside the section
 *   list; other sections keep a 3xl reading measure inside it).
 * - **max-w-4xl** (default) — everything else: one readable column of
 *   cards, lists, a chart or a board.
 */
const WIDTH_BY_PREFIX: { prefix: string; cls: string }[] = [
  { prefix: "/notes", cls: "max-w-5xl" },
  { prefix: "/help", cls: "max-w-3xl" },
  { prefix: "/log", cls: "max-w-6xl" },
  { prefix: "/agenda", cls: "max-w-[720px]" },
  { prefix: "/analytics", cls: "max-w-6xl" },
  { prefix: "/manage/nutrition-evidence", cls: "max-w-4xl" },
  { prefix: "/manage", cls: "max-w-6xl" },
  { prefix: "/personal", cls: "max-w-5xl" },
];

export function ContentContainer({ children }: { children: ReactNode }) {
  const pathname = (usePathname() ?? "").replace(/\/+$/, "");
  const match = WIDTH_BY_PREFIX.find((w) => pathname === w.prefix || pathname.startsWith(`${w.prefix}/`));
  return <div className={clsx("nav-content w-full", match?.cls ?? "max-w-4xl")}>{children}</div>;
}
