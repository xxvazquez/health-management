"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDateLabel } from "@/components/log/logSections";
import { FormGroup } from "@/components/ui/FormGroup";
import { Sheet } from "@/components/ui/Sheet";
import { ChevronIcon } from "@/components/ui/icons";
import type { CareEntry } from "@/lib/supabase/careLog";

const VISITS_HREF = "/medical/#visits";

/** Symptoms noted once in the care log (Health → Visits) rather than
 * tracked day to day: a row on Symptoms that opens them in a sheet. */
export function IsolatedSymptoms({
  observations,
  today,
}: {
  observations: Pick<CareEntry, "id" | "happenedOn" | "title" | "body">[];
  today: string;
}) {
  const [open, setOpen] = useState(false);
  if (observations.length === 0) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="mt-1 flex min-h-11 w-full items-center gap-3 border-t text-left text-sm group-data-[layout=desktop]/log:grid group-data-[layout=desktop]/log:grid-cols-[200px_minmax(0,1fr)_auto] group-data-[layout=desktop]/log:gap-0"
        style={{ color: "var(--text-primary)", borderColor: "var(--log-line)" }}
      >
        <strong className="flex-1 group-data-[layout=desktop]/log:pl-10">Isolated symptoms</strong>
        <span style={{ color: "var(--text-secondary)" }}>{observations.length} in your care log</span>
        <span style={{ color: "var(--text-muted)" }} aria-hidden="true">
          <ChevronIcon dir="right" size={13} />
        </span>
      </button>
      {open && (
        <Sheet title="Isolated symptoms" titleId="isolated-symptoms-title" onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-4">
            <FormGroup footer="One-off things you noticed and logged for a doctor's visit — not tracked day to day.">
              {observations.map((e) => (
                <Link key={e.id} href={VISITS_HREF} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
                      {formatDateLabel(e.happenedOn, today)}
                    </span>
                    <span className="mt-0.5 text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                      {e.title}
                    </span>
                    {e.body && (
                      <span className="mt-0.5 line-clamp-2 text-xs leading-snug" style={{ color: "var(--text-secondary)" }}>
                        {e.body}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0" style={{ color: "var(--text-muted)" }} aria-hidden="true">
                    <ChevronIcon dir="right" size={13} />
                  </span>
                </Link>
              ))}
            </FormGroup>
            <Link
              href={VISITS_HREF}
              className="flex min-h-11 items-center gap-3 grouped-card px-3.5 text-sm"
              style={{ color: "var(--ui-accent)" }}
            >
              <span className="flex-1">Add or edit under Health → Visits</span>
              <span style={{ color: "var(--text-muted)" }} aria-hidden="true">
                <ChevronIcon dir="right" size={13} />
              </span>
            </Link>
          </div>
        </Sheet>
      )}
    </>
  );
}
