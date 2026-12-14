import type { ReactNode } from "react";
import clsx from "clsx";
import { MobileMenuButton } from "@/components/MobileMenuButton";

/** The 24px semibold page title. Every page's large title renders through
 * this, inside `PageHeading`, `DrillDownHeader` or a page's own header row. */
export function PageTitle({ children, as: Heading = "h1", className }: { children: ReactNode; as?: "h1" | "h2"; className?: string }) {
  return <Heading className={clsx("min-w-0 text-2xl leading-tight font-semibold tracking-tight text-balance text-ink", className)}>{children}</Heading>;
}

/**
 * The heading block at the top of a page: an `<h1>` (plus an optional
 * subtitle and a trailing actions slot) — a large title flush with the
 * page content, like an iOS large-title navigation bar.
 */
export function PageHeading({
  children,
  subtitle,
  actions,
  actionsBelow = false,
  className,
  as: Heading = "h1",
}: {
  children: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Put `actions` on their own row under the title (for a wide cluster)
   * instead of beside it, so the menu button stays top-right. */
  actionsBelow?: boolean;
  className?: string;
  /** `h2` for a heading nested under a page-level `<h1>` (a dashboard tab
   * inside the "Trends" page). Same size. */
  as?: "h1" | "h2";
}) {
  return (
    <div className={className}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <PageTitle as={Heading}>{children}</PageTitle>
        <div className="flex shrink-0 items-center gap-2">
          {!actionsBelow && actions}
          <MobileMenuButton />
        </div>
        {actionsBelow && actions && <div className="flex basis-full items-center gap-2">{actions}</div>}
      </div>
      {subtitle && (
        <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
          {subtitle}
        </p>
      )}
    </div>
  );
}
