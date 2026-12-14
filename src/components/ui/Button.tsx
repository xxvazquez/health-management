import type { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";

type ButtonVariant = "primary" | "outline" | "quiet" | "tinted";
type ButtonSize = "xs" | "sm" | "md" | "lg";

// xs: a small inline action ("change", "Log in", "Edit in Settings").
// sm: a compact toolbar button. md: a dialog's submit (AccountPanel,
// BugReportDialog, Reset). lg: a standalone call to action (empty states,
// the 404 page, connecting Google Drive).
const SIZE_CLS: Record<ButtonSize, string> = {
  xs: "min-h-8 px-3 text-xs",
  sm: "min-h-9 px-3 text-sm",
  md: "min-h-10 px-4 text-sm",
  lg: "min-h-11 px-4 text-sm",
};

const BASE_CLS = "hit-slop inline-flex items-center justify-center gap-1.5 rounded-control font-medium whitespace-nowrap transition-colors disabled:opacity-50";

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Fill color for `primary`, ignored otherwise — defaults to the app's
   * neutral accent so a call site only needs this when it wants to match
   * a page's own accent (e.g. a Log tab's color). */
  accent?: string;
  className?: string;
  children: ReactNode;
}

type ButtonAsButton = CommonProps & { href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;
type ButtonAsLink = CommonProps & { href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children">;

function variantStyle(variant: ButtonVariant, accent: string): CSSProperties {
  if (variant === "primary") return { background: accent, color: "var(--on-accent)" };
  if (variant === "outline") return { color: "var(--text-primary)" };
  if (variant === "tinted") return { background: `color-mix(in oklab, ${accent} var(--tint-pct), transparent)`, color: accent };
  return { color: "var(--text-secondary)" };
}

/**
 * The filled, outline, tinted or quiet text button. Renders a `<Link>` when
 * `href` is given, a `<button>` otherwise — the same look either way, since
 * "go somewhere" and "do something" are the same kind of action here.
 * Sheet forms submit from the header instead (`FormShell`, `Sheet`'s `form`).
 */
export function Button({ variant = "primary", size = "md", accent = "var(--ui-accent)", className, children, href, ...rest }: ButtonAsButton | ButtonAsLink) {
  const cls = clsx(BASE_CLS, SIZE_CLS[size], variant === "outline" && "control-surface", className);
  const style = variantStyle(variant, accent);

  if (href !== undefined) {
    return (
      <Link href={href} className={cls} style={style} {...(rest as Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children">)}>
        {children}
      </Link>
    );
  }

  return (
    <button type="button" className={cls} style={style} {...(rest as Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">)}>
      {children}
    </button>
  );
}
