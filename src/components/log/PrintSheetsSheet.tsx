"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { FormShell } from "@/components/ui/FormShell";
import { FormGroup } from "@/components/ui/FormGroup";
import { Field } from "@/components/ui/Field";
import { MonthPicker } from "@/components/ui/DatePicker";
import { SwitchRow } from "@/components/ui/Switch";
import { CustomIcon } from "@/components/ui/customIcons";
import { CheckIcon } from "@/components/ui/icons";
import { settingsHref } from "@/components/manage/ManageSection";
import { kindSpan, paperPages, sheetFileName, sheetPages, startsIn, type SheetKind, type SheetPageSettings } from "@/lib/homeSheets";
import { loadHolidays } from "@/lib/holidays";
import { usePreferences } from "@/lib/usePreferences";
import type { HomeTask } from "@/lib/supabase/homeTasks";

const GROUPS: { label: string; kinds: SheetKind[] }[] = [
  { label: "Daily", kinds: ["daily"] },
  { label: "Weekly", kinds: ["weekly"] },
  { label: "Monthly and seasonal", kinds: ["monthly", "seasonal"] },
];

/** Hands the PDF to the share sheet on a phone, else downloads it.
 * "blocked" when the browser wants a fresh tap before sharing. */
async function deliver(file: File): Promise<"done" | "blocked"> {
  const phone = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  if (phone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return "done";
    } catch (err) {
      const name = (err as { name?: string }).name;
      if (name === "AbortError") return "done";
      if (name === "NotAllowedError") return "blocked";
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return "done";
}

/** Log → Home → Print sheets: the month's sticker sheets as one A4 PDF. */
export function PrintSheetsSheet({
  tasks,
  sharedPages,
  month: initialMonth,
  accent,
  onClose,
}: {
  tasks: HomeTask[];
  sharedPages: Record<string, SheetPageSettings>;
  month: string;
  accent: string;
  onClose: () => void;
}) {
  const { prefs } = usePreferences();
  const settings = prefs.homeSheets ?? {};
  const started = settings.started;
  const [month, setMonthState] = useState(initialMonth);
  const [fromHalf, setFromHalfState] = useState(false);
  const pages = useMemo(() => sheetPages(tasks, settings.pages, sharedPages), [tasks, settings.pages, sharedPages]);
  // Pages are ticked when a new sheet of their kind starts that month.
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const isPicked = (key: string, kind: SheetKind) => picked[key] ?? (kind === "daily" || (!!started && startsIn(kind, `${month}-01`, started)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A built PDF the share sheet refused (the tap was too long ago): the next tap shares it.
  const [ready, setReady] = useState<File | null>(null);
  const setMonth = (m: string) => {
    setMonthState(m);
    setReady(null);
  };
  const setFromHalf = (on: boolean) => {
    setFromHalfState(on);
    setReady(null);
  };

  const withIcons = pages.some((p) => p.icon);
  const chosen = pages.filter((p) => (p.kind === "daily" || started) && isPicked(p.key, p.kind));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!chosen.length || busy) return;
    if (ready) {
      if ((await deliver(ready)) === "done") onClose();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const options = { started: started ?? `${month}-01`, fromHalf };
      const papers = paperPages(chosen, `${month}-01`, options);
      const holidays = await loadHolidays(settings.country ?? "", [Number(month.slice(0, 4))]);
      const { buildHomeSheetsPdf } = await import("@/lib/homeSheetsPdf");
      const bytes = await buildHomeSheetsPdf(papers, (iso) => holidays.has(iso));
      const file = new File([bytes as BlobPart], sheetFileName(`${month}-01`, fromHalf), { type: "application/pdf" });
      if ((await deliver(file)) === "done") onClose();
      else {
        setReady(file);
        setBusy(false);
      }
    } catch (err) {
      console.error("home sheets failed", err);
      setError("Couldn't make the PDF — try again in a moment.");
      setBusy(false);
    }
  }

  return (
    <FormShell title="Print sheets" onSubmit={handleSubmit} onCancel={onClose} submitLabel={ready ? "Share PDF" : "Save PDF"} submitDisabled={!chosen.length || busy} busy={busy} accent={accent}>
      <div className="flex flex-col gap-4">
        <FormGroup footer="Print on A4, landscape, at 100%.">
          <Field label="Month" inline>
            <MonthPicker value={month} onChange={setMonth} title="Month" ariaLabel="Month" />
          </Field>
          <SwitchRow label="Daily sheets from the 17th" on={fromHalf} onChange={setFromHalf} />
        </FormGroup>

        {GROUPS.map(({ label, kinds }) => {
          const list = pages.filter((p) => kinds.includes(p.kind));
          if (!list.length) return null;
          const needsStart = kinds[0] !== "daily" && !started;
          return (
            <FormGroup key={label} title={label} footer={needsStart || kinds[0] === "daily" ? undefined : kindSpan(kinds[0], `${month}-01`, { started: started ?? `${month}-01`, fromHalf })}>
              {needsStart ? (
                <Link href={settingsHref("Home")} className="flex min-h-11 items-center px-3.5 text-sm" style={{ color: accent }}>
                  Set when the sheets started
                </Link>
              ) : (
                list.map((page) => {
                  const on = isPicked(page.key, page.kind);
                  return (
                    <button
                      key={page.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setPicked((prev) => ({ ...prev, [page.key]: !on }));
                        setReady(null);
                      }}
                      className="flex min-h-11 w-full items-center gap-3 px-3.5 py-1.5 text-left"
                    >
                      {withIcons && (
                        <span className="flex w-4 shrink-0 justify-center" style={{ color: "var(--text-secondary)" }}>
                          {page.icon && <CustomIcon icon={page.icon} size={16} />}
                        </span>
                      )}
                      <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
                        {page.name}
                      </span>
                      <span className="shrink-0" style={{ color: accent, visibility: on ? "visible" : "hidden" }}>
                        <CheckIcon size={16} />
                      </span>
                    </button>
                  );
                })
              )}
            </FormGroup>
          );
        })}
        {error && (
          <p className="px-3.5 text-sm" style={{ color: "var(--status-critical)" }}>
            {error}
          </p>
        )}
      </div>
    </FormShell>
  );
}
