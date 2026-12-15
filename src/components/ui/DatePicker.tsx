"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Sheet } from "@/components/ui/Sheet";
import { usePreferences } from "@/lib/usePreferences";
import { useDialogA11y } from "@/components/ui/useDialogA11y";
import { Calendar, MonthGrid } from "@/components/ui/pickers/Calendar";
import { TimeWheels } from "@/components/ui/pickers/TimeWheels";
import {
  formatDateValue,
  formatMonthValue,
  joinDateTime,
  pad2,
  parseISODate,
  splitDateTime,
  todayISO,
} from "@/components/ui/pickers/dateUtils";

/** The compact value button every picker shows in a row — the iOS "compact
 * date picker": the value in a small grey capsule, muted when empty. */
const TRIGGER_CLS = "control-surface hit-slop inline-flex h-8 max-w-full items-center rounded-lg px-2.5 text-sm tabular-nums transition-opacity active:opacity-60 disabled:opacity-40";

function Trigger({
  display,
  placeholder,
  empty,
  onOpen,
  ariaLabel,
  disabled,
  className,
}: {
  display: string;
  placeholder: string;
  empty: boolean;
  onOpen: () => void;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={disabled}
      aria-haspopup="dialog"
      aria-label={ariaLabel ? `${ariaLabel}: ${empty ? placeholder : display}` : undefined}
      className={`${TRIGGER_CLS} ${className ?? ""}`}
      style={{ color: empty ? "var(--text-muted)" : "var(--text-primary)" }}
    >
      <span className="truncate">{empty ? placeholder : display}</span>
    </button>
  );
}

function PickerActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-3 px-1">{children}</div>;
}

function ActionButton({ onClick, children, strong }: { onClick: () => void; children: ReactNode; strong?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="min-h-9 text-sm" style={{ color: "var(--ui-accent)", fontWeight: strong ? 600 : 500 }}>
      {children}
    </button>
  );
}

/** A picked value reaches an enclosing form `Sheet` as the same `input`
 * event a typed field sends, so its Cancel asks before discarding it. React
 * bubbles it through the portal of a phone picker sheet too. */
function usePicked(onChange: (value: string) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const change = (value: string) => {
    onChange(value);
    ref.current?.dispatchEvent(new Event("input", { bubbles: true }));
  };
  return [ref, change] as const;
}

const POPOVER_BREAKPOINT = "(min-width: 640px)";
/** Gap between the trigger and the popover, and the popover and the window edge. */
const POPOVER_GAP = 6;
const POPOVER_EDGE = 8;

/** Where the popover goes: under the trigger with their right edges lined up,
 * above it when there's no room below, and always inside the window. */
export function popoverPosition(
  anchor: { top: number; bottom: number; right: number },
  panel: { width: number; height: number },
  view: { width: number; height: number },
): { left: number; top: number } {
  const left = Math.max(POPOVER_EDGE, Math.min(anchor.right - panel.width, view.width - panel.width - POPOVER_EDGE));
  const below = anchor.bottom + POPOVER_GAP;
  const above = anchor.top - POPOVER_GAP - panel.height;
  const fitsBelow = below + panel.height + POPOVER_EDGE <= view.height;
  const top = fitsBelow || above < POPOVER_EDGE ? Math.max(POPOVER_EDGE, Math.min(below, view.height - panel.height - POPOVER_EDGE)) : above;
  return { left, top };
}

/** Below `sm`, a picker is `Sheet`'s iOS bottom sheet, same as every other
 * modal. From `sm` up it's a small popover anchored to the trigger instead
 * — a calendar or a couple of wheels doesn't need the whole screen (or a
 * centred backdrop) on a pointer-driven layout, and this matches every
 * other anchored popover in the app (`DateRangeFilter`, the "More" tabs
 * menu). Wraps whatever trigger is passed in, so it works for both the
 * default capsule and a caller's own `renderTrigger`. The popover is
 * portalled to `<body>` and placed with fixed coordinates, like
 * `ContextMenu`, so a form sheet's scroll area can't clip it. */
function PickerShell({
  trigger,
  open,
  onClose,
  title,
  titleId,
  contentRef,
  children,
}: {
  trigger: ReactNode;
  open: boolean;
  onClose: () => void;
  title: string;
  titleId: string;
  contentRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isPopover, setIsPopover] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const panelRef = useDialogA11y(open && isPopover, onClose);

  useEffect(() => {
    const mq = window.matchMedia(POPOVER_BREAKPOINT);
    const update = () => setIsPopover(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Placed once it can be measured, and again whenever the page or a sheet
  // scrolls, the window resizes, or the popover changes size (a month with
  // six weeks).
  useLayoutEffect(() => {
    if (!open || !isPopover) return;
    const place = () => {
      const anchor = rootRef.current?.getBoundingClientRect();
      const panel = panelRef.current;
      if (!anchor || !panel) return;
      setPos(popoverPosition(anchor, { width: panel.offsetWidth, height: panel.offsetHeight }, { width: window.innerWidth, height: window.innerHeight }));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(place);
    if (panelRef.current) observer?.observe(panelRef.current);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      observer?.disconnect();
      setPos(null);
    };
  }, [open, isPopover, panelRef]);

  useEffect(() => {
    if (!open || !isPopover) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, isPopover, onClose, panelRef]);

  if (open && !isPopover) {
    return (
      <>
        {trigger}
        <Sheet title={title} titleId={titleId} onClose={onClose}>
          <div ref={contentRef} className="contents">
            {children}
          </div>
        </Sheet>
      </>
    );
  }

  return (
    <div ref={rootRef} className="relative inline-block">
      {trigger}
      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="menu-surface fixed z-[60] flex max-h-[80vh] w-max flex-col gap-4 overflow-y-auto p-3"
            style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? undefined : "hidden" }}
          >
            <div ref={contentRef} className="contents">
              {children}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

interface CommonProps {
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  /** Shown when there is no value ("None" by default). */
  placeholder?: string;
  /** Sheet title. */
  title?: string;
}

/** A date (`YYYY-MM-DD`) picked from a calendar in a sheet. Tapping a day
 * sets it and closes. `optional` adds a Clear action. */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  optional = false,
  placeholder = "None",
  title = "Date",
  ariaLabel,
  disabled,
  className,
  renderTrigger,
}: CommonProps & {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  optional?: boolean;
  /** Replace the default capsule — e.g. Log's day stepper title. */
  renderTrigger?: (open: () => void, display: string) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const [contentRef, pick] = usePicked(onChange);
  const display = formatDateValue(value);
  const today = todayISO();
  const todayOk = (min == null || today >= min) && (max == null || today <= max);
  return (
    <PickerShell
      title={title}
      titleId={id}
      contentRef={contentRef}
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        renderTrigger ? (
          renderTrigger(() => setOpen(true), display)
        ) : (
          <Trigger display={display} placeholder={placeholder} empty={!value} onOpen={() => setOpen(true)} ariaLabel={ariaLabel} disabled={disabled} className={className} />
        )
      }
    >
      <div className="grouped-card p-3">
        <Calendar
          value={value}
          min={min}
          max={max}
          onPick={(iso) => {
            pick(iso);
            setOpen(false);
          }}
        />
      </div>
      <PickerActions>
        {optional && value ? (
          <ActionButton
            onClick={() => {
              pick("");
              setOpen(false);
            }}
          >
            Clear
          </ActionButton>
        ) : (
          <span />
        )}
        {todayOk && (
          <ActionButton
            onClick={() => {
              pick(today);
              setOpen(false);
            }}
          >
            Today
          </ActionButton>
        )}
      </PickerActions>
    </PickerShell>
  );
}

/** A time (`HH:mm`) set with hour and minute wheels. Changes apply live;
 * Done closes, Now jumps to the current time. */
export function TimePicker({
  value,
  onChange,
  optional = false,
  title = "Time",
  placeholder = "None",
  ariaLabel,
  disabled,
  className,
  renderTrigger,
}: CommonProps & {
  value: string;
  onChange: (value: string) => void;
  /** Adds a Clear action that sets the value to an empty string. */
  optional?: boolean;
  renderTrigger?: (open: () => void, display: string) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const [contentRef, pick] = usePicked(onChange);
  const display = /^\d{1,2}:\d{2}/.test(value) ? value.slice(0, 5) : "";
  // An empty field opens on this time, and Done keeps it.
  const shown = display || "12:00";
  return (
    <PickerShell
      title={title}
      titleId={id}
      contentRef={contentRef}
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        renderTrigger ? (
          renderTrigger(() => setOpen(true), display)
        ) : (
          <Trigger display={display} placeholder={placeholder} empty={!display} onOpen={() => setOpen(true)} ariaLabel={ariaLabel} disabled={disabled} className={className} />
        )
      }
    >
      <div className="grouped-card py-2">
        <TimeWheels value={shown} onChange={pick} />
      </div>
      <PickerActions>
        {optional && display ? (
          <ActionButton
            onClick={() => {
              pick("");
              setOpen(false);
            }}
          >
            Clear
          </ActionButton>
        ) : (
          <ActionButton
            onClick={() => {
              const now = new Date();
              pick(`${pad2(now.getHours())}:${pad2(now.getMinutes())}`);
            }}
          >
            Now
          </ActionButton>
        )}
        <ActionButton
          onClick={() => {
            if (!display) pick(shown);
            setOpen(false);
          }}
          strong
        >
          Done
        </ActionButton>
      </PickerActions>
    </PickerShell>
  );
}

/** A date and time (`YYYY-MM-DDTHH:mm`) — calendar plus wheels in one sheet,
 * confirmed with Done. `optional` adds a Clear action. */
export function DateTimePicker({
  value,
  onChange,
  min,
  max,
  optional = false,
  placeholder = "None",
  title = "Date & time",
  ariaLabel,
  disabled,
  className,
}: CommonProps & {
  value: string;
  onChange: (value: string) => void;
  /** Bounds apply to the date part (`YYYY-MM-DD`). */
  min?: string;
  max?: string;
  optional?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const [contentRef, pick] = usePicked(onChange);
  const { date, time } = splitDateTime(value);
  const display = date ? `${formatDateValue(date)}, ${time || "00:00"}` : "";
  // An unset time starts at the account's default time (Settings →
  // Reminder lists), else the next full hour, as in Reminders/Calendar.
  const { prefs } = usePreferences();
  const nowTime = prefs.defaultTime ?? `${pad2((new Date().getHours() + 1) % 24)}:00`;
  return (
    <PickerShell
      title={title}
      titleId={id}
      contentRef={contentRef}
      open={open}
      onClose={() => setOpen(false)}
      trigger={<Trigger display={display} placeholder={placeholder} empty={!display} onOpen={() => setOpen(true)} ariaLabel={ariaLabel} disabled={disabled} className={className} />}
    >
      <div className="flex flex-col gap-3 grouped-card p-3">
        <Calendar value={date} min={min?.slice(0, 10)} max={max?.slice(0, 10)} onPick={(iso) => pick(joinDateTime(iso, time || nowTime))} />
        <div className="border-t pt-2" style={{ borderColor: "var(--gridline)" }}>
          <TimeWheels value={time || nowTime} onChange={(t) => pick(joinDateTime(date || todayISO(), t))} />
        </div>
      </div>
      <PickerActions>
        {optional && value ? (
          <ActionButton
            onClick={() => {
              pick("");
              setOpen(false);
            }}
          >
            Clear
          </ActionButton>
        ) : (
          <ActionButton onClick={() => pick(joinDateTime(todayISO(), nowTime))}>Now</ActionButton>
        )}
        <ActionButton
          onClick={() => {
            // An empty field shows today at the default time; Done keeps that,
            // unless today is outside the allowed range.
            const today = todayISO();
            const allowed = (!min || today >= min.slice(0, 10)) && (!max || today <= max.slice(0, 10));
            if (!date && allowed) pick(joinDateTime(today, nowTime));
            setOpen(false);
          }}
          strong
        >
          Done
        </ActionButton>
      </PickerActions>
    </PickerShell>
  );
}

/** A month (`YYYY-MM`) chosen from a year-and-months grid. */
export function MonthPicker({
  value,
  onChange,
  max,
  title = "Month",
  ariaLabel,
  className,
  renderTrigger,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Latest selectable month, `YYYY-MM`. */
  max?: string;
  title?: string;
  ariaLabel?: string;
  className?: string;
  renderTrigger?: (open: () => void, display: string) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const [contentRef, pick] = usePicked(onChange);
  const parsed = parseISODate(`${value}-01`);
  const [year, setYear] = useState(parsed?.y ?? new Date().getFullYear());
  const display = formatMonthValue(value);
  return (
    <PickerShell
      title={title}
      titleId={id}
      contentRef={contentRef}
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        renderTrigger ? (
          renderTrigger(() => setOpen(true), display)
        ) : (
          <Trigger display={display} placeholder="None" empty={!display} onOpen={() => setOpen(true)} ariaLabel={ariaLabel} className={className} />
        )
      }
    >
      <div className="grouped-card p-3">
        <MonthGrid
          year={year}
          month={parsed && parsed.y === year ? parsed.m : -1}
          maxYM={max}
          onYear={setYear}
          onPick={(y, m) => {
            pick(`${y}-${pad2(m + 1)}`);
            setOpen(false);
          }}
        />
      </div>
    </PickerShell>
  );
}
