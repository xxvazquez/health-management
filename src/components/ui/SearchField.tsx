"use client";

import { useRef, type MouseEvent } from "react";
import { CloseIcon } from "@/components/ui/icons";

/** `onMouseDown` for a button used while typing (a search result, a send
 * button): tapping it leaves the field focused, so the phone keyboard stays
 * up for the next search or message. */
export function keepFieldFocus(e: MouseEvent) {
  const el = document.activeElement;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) e.preventDefault();
}

/** The one search box used across every filterable list — Journal, Notes,
 * Expiration, Codes, Manage, and the Log page's per-tab item search. A
 * magnifier inside the field on the left, a clear button on the right once
 * there's a value. Footprint is controlled by `className` on the wrapper
 * (defaults to the compact stepped width the list screens use); pass
 * `"w-full"` for the full-width bars on Manage and Log. */
export function SearchField({
  value,
  onChange,
  placeholder,
  className = "w-40 sm:w-56",
  autoFocus = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
  /** For a field opened by a search button. */
  autoFocus?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className={`relative ${className}`}>
      <svg
        width="14"
        height="14"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
        style={{ color: "var(--text-muted)" }}
        aria-hidden="true"
      >
        <circle cx="8.5" cy="8.5" r="5.5" />
        <path d="M16.5 16.5 13 13" />
      </svg>
      <input
        ref={inputRef}
        type="text"
        data-search-field
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="control-surface h-9 w-full rounded-control pr-8 pl-8 text-sm outline-none"
        style={{ color: "var(--text-primary)" }}
      />
      {value && (
        <button
          type="button"
          onMouseDown={keepFieldFocus}
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute top-1/2 right-2.5 -translate-y-1/2"
          style={{ color: "var(--text-muted)" }}
        >
          <CloseIcon size={12} />
        </button>
      )}
    </div>
  );
}
