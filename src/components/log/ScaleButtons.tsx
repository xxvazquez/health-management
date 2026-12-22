"use client";

export interface ScaleOption {
  value: number;
  label: string;
  /** Spoken name when the label alone isn't enough. */
  name?: string;
}

/** A row of joined steps with one chosen: the check-in's 1–5 and Sleep's
 * bands. Tapping the chosen step clears it. Drawn 32px high on a phone,
 * 40px on a tablet and 36px on desktop, with a 44px tap area. */
export function ScaleButtons({
  label,
  options,
  value,
  onPick,
  disabled = false,
}: {
  label: string;
  options: readonly ScaleOption[];
  value: number | null;
  onPick: (value: number, isActive: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="grid min-w-0 flex-1 auto-cols-[minmax(max-content,1fr)] grid-flow-col gap-0.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            aria-label={o.name}
            onClick={() => onPick(o.value, on)}
            className="hit-slop h-8 min-w-0 px-1.5 text-center text-sm whitespace-nowrap tabular-nums transition-colors first:rounded-l-lg last:rounded-r-lg group-data-[layout=tablet]/log:h-10 group-data-[layout=desktop]/log:h-9"
            style={on ? { background: "var(--log-step-on)", color: "var(--log-on-step)" } : { background: "var(--log-step)", color: "var(--text-primary)" }}
          >
            {on ? <strong>{o.label}</strong> : o.label}
          </button>
        );
      })}
    </div>
  );
}
