"use client";

import { RowMenu } from "@/components/ui/RowMenu";
import { DatePicker } from "@/components/ui/DatePicker";
import { Chip } from "@/components/ui/Chip";
import { Segmented } from "@/components/ui/Segmented";
import { useMemo, useState, type FormEvent } from "react";
import clsx from "clsx";
import type { useDoctors } from "@/lib/useDoctors";
import { todayLocalISODate } from "@/lib/aggregations/common";
import { todayISO } from "@/components/ui/pickers/dateUtils";
import type { CareEntry, CareEntryKind, NewCareEntryInput } from "@/lib/supabase/careLog";
import type { SupplementOption } from "@/lib/useCareLog";
import type { DriveAttachment } from "@/lib/googleDrive/api";
import { useSwipeReveal, SWIPE_REVEAL_CLASS } from "@/lib/useSwipeReveal";
import { FormShell } from "@/components/ui/FormShell";
import { Field } from "@/components/ui/Field";
import { DriveFilePicker } from "@/components/googleDrive/DriveFilePicker";
import { driveFileIcon } from "@/components/icons/DriveFileIcons";
import { IconAction, PencilIcon, TrashIcon, formatDate, formatShortDate } from "./shared";
import { FormGroup } from "@/components/ui/FormGroup";
import { SwitchRow } from "@/components/ui/Switch";
import { ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { DrillDownHeader } from "@/components/ui/DrillDownHeader";

type DoctorsApi = ReturnType<typeof useDoctors>;

export const CARE_KIND_LABEL: Record<CareEntryKind, string> = { observation: "Observation", note: "Note", decision: "Decision" };
const KIND_HINT: Record<CareEntryKind, string> = {
  observation: "Something you noticed — a symptom, a change in how you feel.",
  note: "A reminder to ask, a piece of context, anything else.",
  decision: "A choice you made about your care — a dose change, a treatment started or stopped. Put the reasoning in the detail.",
};
const TITLE_HINT: Record<CareEntryKind, string> = {
  observation: "e.g. Sharp pain, upper-left molar",
  note: "e.g. Ask about taking iron with vitamin C",
  decision: "e.g. Increased magnesium to 400mg at night",
};
const BODY_HINT: Record<CareEntryKind, string> = {
  observation: "Any detail worth remembering — when it started, what makes it better or worse…",
  note: "Any detail worth remembering…",
  decision: "Why you made this change, and anything to watch for.",
};

/** Turn a list of specialty IDs into their names, in the picker's order. */
export function useSpecialtyNames(api: DoctorsApi) {
  return useMemo(() => {
    const byId = new Map(api.specialties.data.map((s) => [s.id, s.name]));
    return (ids: string[]) => ids.map((id) => byId.get(id)).filter((n): n is string => Boolean(n));
  }, [api.specialties.data]);
}

function SpecialtyPicker({ api, selected, onToggle, accent }: { api: DoctorsApi; selected: string[]; onToggle: (id: string) => void; accent: string }) {
  const options = useMemo(
    () => api.specialties.data.filter((s) => !s.isArchived || selected.includes(s.id)).sort((a, b) => a.name.localeCompare(b.name)),
    [api.specialties.data, selected],
  );
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((s) => {
        const on = selected.includes(s.id);
        return (
          <Chip key={s.id} active={on} accent={accent} onClick={() => onToggle(s.id)}>
            {s.name}
          </Chip>
        );
      })}
    </div>
  );
}

export function CareEntryForm({
  api,
  accent,
  initial,
  defaultSpecialtyIds,
  supplements,
  onSave,
  onCancel,
}: {
  api: DoctorsApi;
  accent: string;
  initial?: CareEntry;
  /** Specialties a new entry starts tagged with. */
  defaultSpecialtyIds?: string[];
  supplements: SupplementOption[];
  onSave: (input: NewCareEntryInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [happenedOn, setHappenedOn] = useState(initial?.happenedOn ?? todayLocalISODate());
  const [kind, setKind] = useState<CareEntryKind>(initial?.kind ?? "observation");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [remindOn, setRemindOn] = useState(initial?.remindOn ?? "");
  const [supplementItemId, setSupplementItemId] = useState(initial?.supplementItemId ?? "");
  const [specialtyIds, setSpecialtyIds] = useState<string[]>(initial?.specialtyIds ?? defaultSpecialtyIds ?? []);
  const [attachments, setAttachments] = useState<DriveAttachment[]>(initial?.attachments ?? []);
  const [discussedOn, setDiscussedOn] = useState<string | null>(initial?.discussedOn ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSave = title.trim().length > 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSave || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        happenedOn,
        kind,
        title,
        body,
        remindOn: remindOn || null,
        supplementItemId: kind === "decision" ? supplementItemId || null : null,
        specialtyIds,
        attachments,
        ...(initial ? { discussedOn } : {}),
      });
    } catch (err) {
      console.error("care entry save failed", err);
      setError("Couldn't save that — try again in a moment.");
      setSaving(false);
    }
  }

  return (
    <FormShell title={initial ? "Edit entry" : "New entry"} onSubmit={handleSubmit} onCancel={onCancel} submitLabel={initial ? "Done" : "Add"} submitDisabled={!canSave || saving} busy={saving} accent={accent}>
      <Segmented
        value={kind}
        onChange={setKind}
        accent={accent}
        options={(["observation", "note", "decision"] as const).map((k) => [k, CARE_KIND_LABEL[k]] as const)}
      />
      <p className="-mt-2 px-3.5 text-xs" style={{ color: "var(--text-muted)" }}>
        {KIND_HINT[kind]}
      </p>

      <FormGroup>
        <Field label="Title">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={TITLE_HINT[kind]}
            maxLength={200}
            className={`${ROW_TEXT_CLS} font-medium`}
            style={ROW_STYLE}
          />
        </Field>
        <Field label={<>Detail <span style={{ color: "var(--text-muted)" }}>· optional</span></>}>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={BODY_HINT[kind]}
            rows={3}
            className={`${ROW_TEXT_CLS} resize-none leading-relaxed`}
            style={ROW_STYLE}
          />
        </Field>
      </FormGroup>

      <FormGroup footer="A push on the revisit date — e.g. to recheck a result or how a change is going.">
        {kind === "decision" && supplements.length > 0 && (
          <Field label="Supplement" inline>
            <RowMenu
              value={supplementItemId}
              onChange={setSupplementItemId}
              ariaLabel="Supplement"
              accent={accent}
              options={[{ value: "", label: "None" }, ...supplements.map((s) => ({ value: s.id, label: s.name }))]}
            />
          </Field>
        )}
        <Field label="Date" inline>
          <DatePicker value={happenedOn} onChange={setHappenedOn} max={todayISO()} />
        </Field>
        <Field label="Revisit on" inline>
          <DatePicker value={remindOn} onChange={setRemindOn} min={todayISO()} optional title="Revisit on" />
        </Field>
      </FormGroup>

      {initial && (
        <FormGroup footer={discussedOn ? `Discussed ${formatDate(discussedOn)}` : "Still to raise at the next visit"}>
          <SwitchRow label="Discussed" on={!!discussedOn} onChange={(on) => setDiscussedOn(on ? (initial.discussedOn ?? todayISO()) : null)} />
        </FormGroup>
      )}

      <FormGroup title="Relevant to">
        <div className="px-3.5 py-3">
          <SpecialtyPicker
            api={api}
            selected={specialtyIds}
            onToggle={(id) => setSpecialtyIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))}
            accent={accent}
          />
        </div>
      </FormGroup>

      <FormGroup title="Drive files · optional">
        {attachments.map((f) => (
          <div key={f.driveFileId} className="flex min-h-11 items-center gap-2 px-3.5 text-sm">
            <span className="min-w-0 flex-1 truncate" style={{ color: "var(--text-primary)" }}>
              {f.name}
            </span>
            <button
              type="button"
              onClick={() => setAttachments((prev) => prev.filter((x) => x.driveFileId !== f.driveFileId))}
              aria-label={`Unlink ${f.name}`}
              style={{ color: "var(--text-muted)" }}
            >
              <TrashIcon size={14} />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setPickerOpen(true)} className="flex min-h-11 w-full items-center px-3.5 text-left text-sm font-medium" style={{ color: accent }}>
          Attach a Google Drive file
        </button>
      </FormGroup>

      {pickerOpen && (
        <DriveFilePicker
          onClose={() => setPickerOpen(false)}
          onPick={(file) => {
            setAttachments((prev) => (prev.some((f) => f.driveFileId === file.driveFileId) ? prev : [...prev, file]));
            setPickerOpen(false);
          }}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        {error && (
          <span className="text-xs" style={{ color: "var(--status-critical)" }}>
            {error}
          </span>
        )}
      </div>
    </FormShell>
  );
}

/** Kind label + date + optional revisit date — the metadata line shared by
 * the care-log row and its detail view. */
function CareEntryMeta({ entry, accent }: { entry: CareEntry; accent: string }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
      <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: accent }}>
        {CARE_KIND_LABEL[entry.kind]}
      </span>
      <span className="tabular-nums">{formatDate(entry.happenedOn)}</span>
      {entry.remindOn && (
        <span className="tabular-nums" style={{ color: accent }}>
          · revisit {formatDate(entry.remindOn)}
        </span>
      )}
      {entry.discussedOn && <span className="tabular-nums">· discussed {formatDate(entry.discussedOn)}</span>}
    </span>
  );
}

/** Supplement + specialty tags — shared by the row and the detail view.
 * A `<span>` (not `<div>`) so it stays valid inside the row's button. */
function CareEntryTags({ specialtyNames, supplementName, accent }: { specialtyNames: string[]; supplementName?: string | null; accent: string }) {
  if (specialtyNames.length === 0 && !supplementName) return null;
  return (
    <span className="flex flex-wrap gap-x-1.5 text-xs" style={{ color: "var(--text-muted)" }}>
      {supplementName && (
        <span className="font-medium" style={{ color: accent }}>
          {supplementName}
        </span>
      )}
      {specialtyNames.map((name, i) => (
        <span key={name}>
          {(supplementName || i > 0) && "· "}
          {name}
        </span>
      ))}
    </span>
  );
}

function AttachmentChips({ attachments }: { attachments: CareEntry["attachments"] }) {
  if (attachments.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {attachments.map((f) => {
        const inner = (
          <>
            <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
              {driveFileIcon(f.mimeType ?? "")}
            </span>
            <span className="truncate">{f.name}</span>
          </>
        );
        return f.webViewLink ? (
          <a
            key={f.driveFileId}
            href={f.webViewLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex max-w-full items-center gap-1 rounded-lg px-2 py-1 text-xs"
            style={{ background: "var(--field-fill)", color: "var(--text-secondary)" }}
          >
            {inner}
          </a>
        ) : (
          <span
            key={f.driveFileId}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs"
            style={{ background: "var(--field-fill)", color: "var(--text-muted)" }}
          >
            {inner}
          </span>
        );
      })}
    </div>
  );
}

/** The read view for one care-log entry — opened by tapping a row. Shows
 * the whole body with its line breaks kept, the tags and any Drive files,
 * with Edit and a ⋯ menu (Delete) in the header. */
export function CareEntryDetail({
  entry,
  specialtyNames,
  supplementName,
  accent,
  onBack,
  onEdit,
  onDelete,
}: {
  entry: CareEntry;
  specialtyNames: string[];
  supplementName?: string | null;
  accent: string;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <DrillDownHeader
        back="Visits"
        onBack={onBack}
        title={entry.title}
        accent={accent}
        actions={
          <div className="flex items-center gap-4 text-sm">
            <button type="button" onClick={onEdit} className="min-h-9 font-medium" style={{ color: accent }}>
              Edit
            </button>
            <MoreMenu items={[{ label: "Delete", destructive: true, onClick: () => setConfirmingDelete(true) }]} />
            {confirmingDelete && (
              <ConfirmDialog
                title={`Delete ${entry.title}?`}
                message="This can't be undone."
                confirmLabel="Delete"
                destructive
                onConfirm={() => {
                  setConfirmingDelete(false);
                  onDelete();
                }}
                onClose={() => setConfirmingDelete(false)}
              />
            )}
          </div>
        }
      />

      <div className="flex flex-col gap-3 grouped-card p-4">
        <CareEntryMeta entry={entry} accent={accent} />

        {entry.body && (
          <p className="text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]" style={{ color: "var(--text-secondary)" }}>
            {entry.body}
          </p>
        )}

        <CareEntryTags specialtyNames={specialtyNames} supplementName={supplementName} accent={accent} />
        <AttachmentChips attachments={entry.attachments} />
      </div>
    </div>
  );
}

export function CareEntryRow({
  entry,
  specialtyNames,
  supplementName,
  accent,
  onOpen,
  onEdit,
  onDelete,
}: {
  entry: CareEntry;
  specialtyNames: string[];
  supplementName?: string | null;
  accent: string;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { revealed, onTouchStart, onTouchEnd } = useSwipeReveal();
  return (
    <li
      className="group flex flex-col gap-1.5 px-3.5 py-3"
      style={{ touchAction: "pan-y" }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="flex items-start gap-3">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 text-sm font-medium" style={{ color: "var(--text-primary)" }}>
              {entry.title}
            </span>
            <span className="shrink-0 text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
              {formatShortDate(entry.happenedOn)}
            </span>
          </span>
          {entry.body && (
            <span className="line-clamp-1 text-xs leading-snug" style={{ color: "var(--text-secondary)" }}>
              {entry.body}
            </span>
          )}
          <span className="flex flex-wrap items-center gap-x-1.5 text-xs" style={{ color: "var(--text-muted)" }}>
            <CareEntryTags specialtyNames={specialtyNames} supplementName={supplementName} accent={accent} />
            {entry.remindOn && (
              <span className="tabular-nums" style={{ color: accent }}>
                {specialtyNames.length > 0 || supplementName ? "· " : ""}revisit {formatShortDate(entry.remindOn)}
              </span>
            )}
            {entry.discussedOn && (
              <span className="tabular-nums">
                {specialtyNames.length > 0 || supplementName || entry.remindOn ? "· " : ""}discussed {formatShortDate(entry.discussedOn)}
              </span>
            )}
          </span>
        </button>

        <div
          className={clsx(
            "flex shrink-0 items-center gap-4 self-center transition-opacity",
            revealed ? SWIPE_REVEAL_CLASS.shown : SWIPE_REVEAL_CLASS.hidden,
          )}
        >
          <IconAction onClick={onEdit} label="Edit entry">
            <PencilIcon size={15} />
          </IconAction>
          <IconAction onClick={() => setConfirmingDelete(true)} label="Delete entry" tone="critical">
            <TrashIcon size={15} />
          </IconAction>
          {confirmingDelete && (
            <ConfirmDialog
              title={`Delete ${entry.title}?`}
              message="This can't be undone."
              confirmLabel="Delete"
              destructive
              onConfirm={() => {
                setConfirmingDelete(false);
                onDelete();
              }}
              onClose={() => setConfirmingDelete(false)}
            />
          )}
        </div>
      </div>
      <AttachmentChips attachments={entry.attachments} />
    </li>
  );
}
