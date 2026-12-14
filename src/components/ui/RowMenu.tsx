import type { CSSProperties, ReactNode } from "react";
import clsx from "clsx";
import { UpDownChevronIcon } from "@/components/ui/icons";

interface RowMenuOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** A form row's pop-up menu: the current choice in the accent with an
 * up-down chevron, the native picker laid invisibly over it. */
export function RowMenu({
  value,
  options,
  onChange,
  disabled,
  ariaLabel,
  accent = "var(--ui-accent)",
}: {
  value: string;
  options: RowMenuOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  ariaLabel: string;
  accent?: string;
}) {
  const label = options.find((o) => o.value === value)?.label ?? value;
  return (
    <span className="relative flex min-w-0 items-center gap-1 text-sm" style={{ color: accent, opacity: disabled ? 0.4 : 1 }}>
      <span className="truncate">{label}</span>
      <UpDownChevronIcon size={11} />
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} className="absolute inset-x-0 top-1/2 h-11 w-full -translate-y-1/2 cursor-pointer opacity-0">
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}

/** A pick-one menu outside a form row — a toolbar control, a unit beside a
 * field, an "Add …" row: whatever `children` show, then an up-down chevron,
 * with the native picker laid invisibly over the whole thing. The wrapper
 * isolates its stacking so the picker sits above a `.hit-slop` overlay
 * without rising over anything outside it. With `placeholder` the picker
 * starts on an empty choice and only reports real ones (an "Add" menu). */
export function MenuSelect({
  value,
  options,
  onChange,
  ariaLabel,
  placeholder,
  className,
  style,
  chevronSize = 11,
  children,
}: {
  value: string;
  options: RowMenuOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
  chevronSize?: number;
  children: ReactNode;
}) {
  return (
    <label className={clsx("relative isolate", className)} style={style}>
      {children}
      <UpDownChevronIcon size={chevronSize} />
      <select
        value={value}
        onChange={(e) => {
          if (placeholder === undefined || e.target.value) onChange(e.target.value);
        }}
        aria-label={ariaLabel}
        className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
