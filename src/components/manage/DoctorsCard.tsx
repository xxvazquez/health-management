"use client";

import { useContext, useState, type FormEvent } from "react";
import { ChevronIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CollapsibleManageCard, SheetAddRow, GROUP_CLS, GROUP_STYLE, GroupNote, ManageNavContext } from "@/components/manage/ManageSection";
import { FormGroup } from "@/components/ui/FormGroup";
import { FormShell } from "@/components/ui/FormShell";
import { Field } from "@/components/ui/Field";
import { AutoGrowTextarea } from "@/components/ui/AutoGrowTextarea";
import { ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";
import { useDoctors } from "@/lib/useDoctors";
import { resolveSpecialtyNames } from "@/lib/doctors";
import type { Doctor, DoctorPatch } from "@/lib/supabase/doctors";
import { ComboBox, DoctorName, LanguageChips, RatingChips } from "@/components/doctors/shared";

export function DoctorsCard({ searchQuery }: { searchQuery: string }) {
  const api = useDoctors();
  const { linkedItem } = useContext(ManageNavContext);
  const [editingId, setEditingId] = useState<string | null>(linkedItem);
  const [adding, setAdding] = useState(false);

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;

  const specialtyOptions = resolveSpecialtyNames(
    api.specialties.data,
    api.appointments.data.map((a) => a.specialty),
    api.doctors.data.map((d) => d.specialty),
  );

  const shown = api.doctors.data.filter((d) => !isSearching || d.name.toLowerCase().includes(query) || d.specialty.toLowerCase().includes(query));
  if (isSearching && shown.length === 0) return null;

  const editing = api.doctors.data.find((d) => d.id === editingId) ?? null;
  const editingVisits = editing ? api.appointments.data.filter((a) => a.doctorId === editing.id).length : 0;

  async function save(doctor: Doctor | null, input: DoctorDraft) {
    if (doctor) {
      const patch: DoctorPatch = {};
      if (input.name !== doctor.name) patch.name = input.name;
      if (input.specialty !== doctor.specialty) patch.specialty = input.specialty;
      if (input.rating !== doctor.rating) patch.rating = input.rating;
      if (input.language !== doctor.language) patch.language = input.language;
      if (input.notes !== doctor.notes) patch.notes = input.notes;
      if (Object.keys(patch).length > 0) await api.doctors.edit(doctor.id, patch);
    } else {
      await api.doctors.create(input);
    }
    if (input.specialty) await api.specialties.ensure([input.specialty]);
  }

  return (
    <CollapsibleManageCard
      title="Doctors"
      subtitle={`${api.doctors.data.length} ${api.doctors.data.length === 1 ? "doctor" : "doctors"}`}
      forceOpen={isSearching}
      bare
    >
      <ul className={GROUP_CLS} style={GROUP_STYLE}>
        {shown.map((doctor) => {
          const visits = api.appointments.data.filter((a) => a.doctorId === doctor.id).length;
          return (
            <li key={doctor.id}>
              <button type="button" onClick={() => setEditingId(doctor.id)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-1 text-left">
                <span className="min-w-0 flex-1">
                  <DoctorName name={doctor.name} rating={doctor.rating} className="text-sm" />
                  <span className="ml-2 text-xs" style={{ color: "var(--text-muted)" }}>
                    {doctor.specialty || "No specialty"}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums" style={{ color: "var(--text-muted)" }}>
                  {visits} visit{visits === 1 ? "" : "s"}
                </span>
                <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                  <ChevronIcon dir="right" size={14} />
                </span>
              </button>
            </li>
          );
        })}
        {!isSearching && <SheetAddRow label="Add doctor" onClick={() => setAdding(true)} />}
      </ul>
      <GroupNote>Visit history lives on Health &rarr; Doctors.</GroupNote>

      {(adding || editing) && (
        <DoctorSheet
          key={editing?.id ?? "new"}
          doctor={adding ? null : editing}
          specialtyOptions={specialtyOptions}
          canDelete={editingVisits === 0}
          onSave={(input) => save(adding ? null : editing, input)}
          onDelete={async () => {
            if (editing) await api.doctors.remove(editing.id);
          }}
          onClose={() => {
            setAdding(false);
            setEditingId(null);
          }}
        />
      )}
    </CollapsibleManageCard>
  );
}

type DoctorDraft = { name: string; specialty: string; rating: number | null; language: Doctor["language"]; notes: string | null };

function DoctorSheet({
  doctor,
  specialtyOptions,
  canDelete,
  onSave,
  onDelete,
  onClose,
}: {
  doctor: Doctor | null;
  specialtyOptions: string[];
  canDelete: boolean;
  onSave: (input: DoctorDraft) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const accent = "var(--ui-accent)";
  const [name, setName] = useState(doctor?.name ?? "");
  const [specialty, setSpecialty] = useState(doctor?.specialty ?? "");
  const [rating, setRating] = useState(doctor?.rating ?? null);
  const [language, setLanguage] = useState(doctor?.language ?? null);
  const [notes, setNotes] = useState(doctor?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (err) {
      console.error("doctor save failed", err);
      setError("Couldn't save that — try again in a moment.");
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    void run(() => onSave({ name: name.trim(), specialty: specialty.trim(), rating, language, notes: notes.trim() || null }));
  }

  return (
    <FormShell title={doctor ? "Edit doctor" : "New doctor"} onSubmit={handleSubmit} onCancel={onClose} submitLabel={doctor ? "Done" : "Add"} submitDisabled={!name.trim() || busy} busy={busy}>
      <div className="flex flex-col gap-4">
        <FormGroup>
          <Field label="Name">
            <input autoFocus={!doctor} value={name} onChange={(e) => setName(e.target.value)} placeholder="Doctor name" maxLength={120} className={ROW_TEXT_CLS} style={ROW_STYLE} />
          </Field>
          <Field label="Specialty" plain>
            <ComboBox value={specialty} onChange={setSpecialty} options={specialtyOptions} placeholder="Specialty" accent={accent} />
          </Field>
          <div className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-1.5">
            <span className="text-sm" style={{ color: "var(--text-primary)" }}>
              Rating
            </span>
            <RatingChips value={rating} onChange={setRating} accent={accent} />
          </div>
          <div className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-1.5">
            <span className="text-sm" style={{ color: "var(--text-primary)" }}>
              Language
            </span>
            <LanguageChips value={language} onChange={setLanguage} accent={accent} />
          </div>
          <Field label="Notes">
            <AutoGrowTextarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Anything worth remembering about them" className={`${ROW_TEXT_CLS} resize-none`} style={ROW_STYLE} />
          </Field>
        </FormGroup>
        {error && (
          <p className="px-3.5 text-sm" style={{ color: "var(--status-critical)" }}>
            {error}
          </p>
        )}
        {doctor && (
          <FormGroup footer={canDelete ? undefined : "Delete their appointments first."}>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={!canDelete || busy}
              className="flex min-h-11 w-full items-center justify-center text-sm disabled:opacity-40"
              style={{ color: "var(--status-critical)" }}
            >
              Delete doctor
            </button>
          </FormGroup>
        )}
      </div>
      {confirming && doctor && (
        <ConfirmDialog
          title={`Delete ${doctor.name}?`}
          message="This can't be undone."
          confirmLabel="Delete"
          destructive
          onConfirm={() => {
            setConfirming(false);
            void run(onDelete);
          }}
          onClose={() => setConfirming(false)}
        />
      )}
    </FormShell>
  );
}

// --- Food products ----------------------------------------------------
