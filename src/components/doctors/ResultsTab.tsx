"use client";

import { DatePicker } from "@/components/ui/DatePicker";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { usePreferences } from "@/lib/usePreferences";
import { localizeLabs } from "@/lib/labNames";
import { useLabs } from "@/lib/useLabs";
import { todayLocalISODate } from "@/lib/aggregations/common";
import { todayISO } from "@/components/ui/pickers/dateUtils";
import type { LabMarker, LabResult } from "@/lib/supabase/labs";
import { ErrorState } from "@/components/ui/EmptyState";
import { AddMenu } from "@/components/ui/AddMenu";
import { formatDate } from "./shared";
import { Field } from "@/components/ui/Field";
import { FormGroup } from "@/components/ui/FormGroup";
import { FormShell } from "@/components/ui/FormShell";
import { ROW_INLINE_CLS, ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";
import { parseNum } from "./labStatus";
import { BatchResultsView } from "./BatchResultsView";
import { LabsOverview } from "./LabsOverview";
import { MarkerForm } from "./labForms";

// --- Result form -----------------------------------------------------

function ResultForm({
  labs,
  accent,
  marker,
  initial,
  onDone,
  onCancel,
}: {
  labs: ReturnType<typeof useLabs>;
  accent: string;
  marker: LabMarker;
  initial?: LabResult;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial ? String(initial.value) : "");
  const [measuredOn, setMeasuredOn] = useState(initial?.measuredOn ?? todayLocalISODate());
  const [lab, setLab] = useState(initial?.lab ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = parseNum(value);
  const canSave = parsed != null && measuredOn.length > 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSave || saving) return;
    setSaving(true);
    setError(null);
    try {
      if (initial) {
        await labs.results.edit(marker.id, initial.id, { measuredOn, value: parsed as number, lab, note });
      } else {
        await labs.results.add({ markerId: marker.id, measuredOn, value: parsed as number, lab, note });
      }
      onDone();
    } catch (err) {
      console.error("lab result save failed", err);
      setError("Couldn't save that — try again in a moment.");
      setSaving(false);
    }
  }

  return (
    <FormShell
      title={marker.unit ? `${marker.name} (${marker.unit})` : marker.name}
      onSubmit={handleSubmit}
      onCancel={onCancel}
      submitLabel={initial ? "Done" : "Add"}
      submitDisabled={!canSave || saving}
      busy={saving}
      accent={accent}
    >
      <FormGroup>
        <Field label="Value" inline>
          <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" placeholder="e.g. 2.1" className={`${ROW_INLINE_CLS} w-28 font-medium`} style={ROW_STYLE} />
        </Field>
        <Field label="Date" inline>
          <DatePicker value={measuredOn} onChange={setMeasuredOn} max={todayISO()} />
        </Field>
        <Field label="Lab · optional" inline>
          <input value={lab} onChange={(e) => setLab(e.target.value)} placeholder="Where it was done" maxLength={80} className={`${ROW_INLINE_CLS} w-40`} style={ROW_STYLE} />
        </Field>
      </FormGroup>

      <FormGroup>
        <Field label="Note · optional">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Context worth remembering — fasting, medication change…" maxLength={400} className={`${ROW_TEXT_CLS} resize-none leading-relaxed`} style={ROW_STYLE} />
        </Field>
      </FormGroup>

      <div className="flex items-center gap-3">
        {error && <span className="text-xs" style={{ color: "var(--status-critical)" }}>{error}</span>}
      </div>
    </FormShell>
  );
}

// --- Tab -------------------------------------------------------------

export type ResultsView =
  | { mode: "list" }
  | { mode: "batch" }
  | { mode: "marker-form" }
  | { mode: "result-form"; markerId: string; resultId?: string };

/** The "+" menu for Results — rendered in the Health page's title row. */
export function ResultsAddMenu({ accent, onAdd }: { accent: string; onAdd: (view: ResultsView) => void }) {
  return (
    <AddMenu
      accent={accent}
      round
      options={[
        { label: "Add results", onClick: () => onAdd({ mode: "batch" }) },
        { label: "New marker", onClick: () => onAdd({ mode: "marker-form" }) },
      ]}
    />
  );
}

/** Health → Results: the read/analysis overview (LabsOverview) plus value
 * entry — a single value, or a whole blood draw at once. Markers get a
 * quick-add here (name, unit, panel); their reference and optimal ranges,
 * renames and panels are managed from Settings. `view` lives in the page so
 * `ResultsAddMenu` in the title row can open a form. */
export function ResultsTab({
  accent,
  view: requested,
  setView,
  onDrillDown,
  openMarkerId,
}: {
  accent: string;
  view: ResultsView;
  setView: (view: ResultsView) => void;
  onDrillDown?: (open: boolean) => void;
  openMarkerId?: string | null;
}) {
  const rawLabs = useLabs();
  const { prefs, update } = usePreferences();
  const nameLanguage = prefs.labNameLanguage === "en" ? "en" : "pl";
  // Names shown in the chosen language; forms that write names get `rawLabs`.
  const labs = useMemo(() => localizeLabs(rawLabs, nameLanguage), [rawLabs, nameLanguage]);
  // "Add results" needs markers to fill in; with none yet, start a marker.
  const view: ResultsView = requested.mode === "batch" && !labs.loading && labs.markers.data.length === 0 ? { mode: "marker-form" } : requested;
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 6000);
    return () => clearTimeout(t);
  }, [flash]);

  const findMarker = (id: string) => labs.markers.data.find((m) => m.id === id) ?? null;

  if (labs.error) return <ErrorState what="your results" />;

  const markerFormSheet = view.mode === "marker-form" ? (
    <MarkerForm
      labs={rawLabs}
      accent={accent}
      fields="basic"
      onSaved={() => setView({ mode: "list" })}
      onCancel={() => setView({ mode: "list" })}
    />
  ) : null;

  if (view.mode === "batch") {
    return (
      <BatchResultsView
        labs={labs}
        accent={accent}
        onDone={(summary) => {
          if (summary) {
            setFlash(`${summary.count} ${summary.count === 1 ? "value" : "values"} added · ${formatDate(summary.date)}`);
          }
          setView({ mode: "list" });
        }}
      />
    );
  }

  const editingResultMarker = view.mode === "result-form" ? findMarker(view.markerId) : null;
  const resultFormSheet = view.mode === "result-form" && editingResultMarker ? (
    <ResultForm
      labs={labs}
      accent={accent}
      marker={editingResultMarker}
      initial={view.resultId ? editingResultMarker.results.find((r) => r.id === view.resultId) : undefined}
      onDone={() => setView({ mode: "list" })}
      onCancel={() => setView({ mode: "list" })}
    />
  ) : null;

  return (
    <div className="flex flex-col gap-4">
      {resultFormSheet}
      {markerFormSheet}
      {flash && (
        <p
          className="rounded-control border px-3 py-2 text-xs font-medium"
          style={{ borderColor: accent, background: `color-mix(in oklab, ${accent} 10%, var(--surface-1))`, color: "var(--text-secondary)" }}
        >
          {flash}
        </p>
      )}

      <LabsOverview
        labs={labs}
        nameLanguage={nameLanguage}
        onNameLanguageChange={(lang) => update({ labNameLanguage: lang })}
        onNewMarker={() => setView({ mode: "marker-form" })}
        onAddValue={(markerId) => setView({ mode: "result-form", markerId })}
        onEditValue={(markerId, result) => setView({ mode: "result-form", markerId, resultId: result.id })}
        onDrillDown={onDrillDown}
        initialOpenId={openMarkerId}
      />
    </div>
  );
}
