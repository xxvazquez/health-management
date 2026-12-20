"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ChevronIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormGroup } from "@/components/ui/FormGroup";
import { FormShell } from "@/components/ui/FormShell";
import { Field } from "@/components/ui/Field";
import { SectionHeader } from "@/components/ui/ListSection";
import { ROW_INLINE_CLS, ROW_STYLE } from "@/components/ui/formField";
import { dailyDaysInMonth, totalsByItem } from "@/lib/aggregations/supplementTotals";
import { monthLabel } from "@/lib/aggregations/home";
import type { SupplementMonthTotal } from "@/lib/supabase/supplementTotals";
import type { RawItem, RawLog } from "@/lib/types";

/** Log → Supplements in Paper log: one row per supplement with the month's
 * total counted off the printed sheet. Daily entries stay their own record
 * and are only shown beside it. */
export function SupplementMonthTotals({
  items,
  logs,
  totals,
  month,
  today,
  accent,
  readOnly,
  onSetTotal,
}: {
  items: RawItem[];
  logs: RawLog[];
  totals: SupplementMonthTotal[];
  month: string;
  today: string;
  accent: string;
  readOnly: boolean;
  onSetTotal: (itemId: string, month: string, doses: number | null) => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const byItem = useMemo(() => totalsByItem(totals), [totals]);
  const daily = useMemo(() => dailyDaysInMonth(logs, month), [logs, month]);
  const rows = useMemo(
    () =>
      items
        .filter((i) => i.itemType === "supplement" && (!i.isArchived || byItem.get(i.identity)?.has(month)))
        .sort((a, b) => a.rawName.localeCompare(b.rawName)),
    [items, byItem, month],
  );
  const editing = rows.find((i) => i.identity === editingId) ?? null;
  const monthName = monthLabel(month, today);

  return (
    <div className="flex flex-col gap-1.5">
      <SectionHeader className="px-4">Monthly totals · {monthName}</SectionHeader>
      {rows.length === 0 ? (
        <p className="px-4 text-sm" style={{ color: "var(--text-muted)" }}>
          No supplements yet.
        </p>
      ) : (
        <ul className="inset-rows grouped-card">
          {rows.map((item) => {
            const total = byItem.get(item.identity)?.get(month);
            const days = daily.get(item.identity) ?? 0;
            return (
              <li key={item.identity}>
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => setEditingId(item.identity)}
                  className="flex min-h-11 w-full items-center gap-3 px-3.5 py-1.5 text-left"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm" style={{ color: "var(--text-primary)" }}>
                      {item.rawName}
                    </span>
                    {days > 0 && (
                      <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                        Logged daily on {days} {days === 1 ? "day" : "days"}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-sm tabular-nums" style={{ color: total == null ? "var(--text-muted)" : accent }}>
                    {total == null ? "Not entered" : `${total} ${total === 1 ? "dose" : "doses"}`}
                  </span>
                  <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                    <ChevronIcon dir="right" size={14} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="px-4 text-xs" style={{ color: "var(--text-muted)" }}>
        Counted from your printed sheet. Daily entries stay in your history.
      </p>
      {editing && (
        <TotalSheet
          key={`${editing.identity}-${month}`}
          name={editing.rawName}
          monthName={monthName}
          total={byItem.get(editing.identity)?.get(month) ?? null}
          dailyDays={daily.get(editing.identity) ?? 0}
          accent={accent}
          onSave={(doses) => onSetTotal(editing.identity, month, doses)}
          onClose={() => setEditingId(null)}
        />
      )}
    </div>
  );
}

function TotalSheet({
  name,
  monthName,
  total,
  dailyDays,
  accent,
  onSave,
  onClose,
}: {
  name: string;
  monthName: string;
  total: number | null;
  dailyDays: number;
  accent: string;
  onSave: (doses: number | null) => Promise<void>;
  onClose: () => void;
}) {
  const [value, setValue] = useState(total == null ? "" : String(total));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const trimmed = value.trim();
  const doses = trimmed === "" ? null : Number(trimmed);
  const valid = doses === null || (Number.isInteger(doses) && doses >= 0 && doses <= 999);

  async function save(next: number | null) {
    setBusy(true);
    setError(false);
    try {
      await onSave(next);
      onClose();
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || !valid) return;
    if (doses === total) return onClose();
    if (doses === null) return setConfirmClear(true);
    void save(doses);
  }

  return (
    <FormShell title={name} onSubmit={handleSubmit} onCancel={onClose} submitLabel="Done" submitDisabled={busy || !valid} busy={busy} accent={accent}>
      <div className="flex flex-col gap-4">
        <FormGroup title="Monthly total" footer={`Doses counted on your printed sheet for ${monthName}.`}>
          <Field label="Doses" inline>
            <input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
              inputMode="numeric"
              placeholder="Not entered"
              aria-label={`Doses in ${monthName}`}
              className={ROW_INLINE_CLS}
              style={ROW_STYLE}
            />
          </Field>
        </FormGroup>
        {dailyDays > 0 && (
          <FormGroup title="Daily log" footer="Kept as daily entries, not added to this total.">
            <div className="flex min-h-11 items-center justify-between px-3.5 text-sm">
              <span style={{ color: "var(--text-primary)" }}>Logged in the app</span>
              <span className="tabular-nums" style={{ color: "var(--text-secondary)" }}>
                {dailyDays} {dailyDays === 1 ? "day" : "days"}
              </span>
            </div>
          </FormGroup>
        )}
        {error && (
          <p className="px-4 text-sm" style={{ color: "var(--status-critical)" }}>
            Couldn&rsquo;t save. Try again.
          </p>
        )}
      </div>
      {confirmClear && (
        <ConfirmDialog
          title="Remove this total?"
          message={`${name} goes back to not entered for ${monthName}.`}
          confirmLabel="Remove"
          destructive
          busy={busy}
          onConfirm={() => void save(null)}
          onClose={() => setConfirmClear(false)}
        />
      )}
    </FormShell>
  );
}
