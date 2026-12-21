import type { ReactNode } from "react";
import { ChevronIcon } from "@/components/ui/icons";

/** A grouped-list row that opens its detail: name on the left, its current
 * value and a chevron on the right. Sits inside a `.inset-rows` group. */
export function ValueRow({ label, value, dim = false, onClick }: { label: ReactNode; value?: ReactNode; dim?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-1.5 text-left">
      <span className="min-w-0 flex-1 text-sm" style={{ color: dim ? "var(--text-secondary)" : "var(--text-primary)" }}>
        {label}
      </span>
      {value !== undefined && (
        <span className="shrink-0 text-sm" style={{ color: "var(--text-muted)" }}>
          {value}
        </span>
      )}
      <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
        <ChevronIcon dir="right" size={14} />
      </span>
    </button>
  );
}
