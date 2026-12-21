"use client";

import { useVisualViewportInsets } from "@/lib/useVisualViewport";
import { DatePicker } from "@/components/ui/DatePicker";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useDrillDown } from "@/lib/useDrillDown";
import { useFillWindow } from "@/lib/useFillWindow";
import { navTransition } from "@/lib/navTransition";
import { todayLocalISODate } from "@/lib/aggregations/common";
import { todayISO } from "@/components/ui/pickers/dateUtils";
import { createJournalEntry, deleteJournalEntry, fetchJournalEntries, updateJournalEntry, type JournalEntry } from "@/lib/supabase/journal";
import { buildDemoJournalEntries } from "@/lib/demoJournal";
import { useAuth } from "@/lib/supabase/AuthContext";
import { useSnapshotCache } from "@/lib/useSnapshotCache";
import { NoteList, NoteRow } from "@/components/ui/Notebook";
import { Field } from "@/components/ui/Field";
import { FormGroup } from "@/components/ui/FormGroup";
import { MarkdownContent, MarkdownField, stripMarkdown } from "@/components/ui/Markdown";
import { Button } from "@/components/ui/Button";
import { SearchField } from "@/components/ui/SearchField";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ErrorState, InlineEmpty } from "@/components/ui/EmptyState";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { DemoNotice } from "@/components/ui/DemoNotice";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { useJournalLock } from "@/lib/journalLock";
import { useScrollEdge } from "@/lib/useScrollEdge";
import { SectionHeader } from "@/components/ui/ListSection";
import { PageHeading } from "@/components/ui/PageHeading";

function journalMonthLabel(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function journalRowDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric" });
}

function journalFullDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function matchesSearch(entry: JournalEntry, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return (entry.title ?? "").toLowerCase().includes(q) || entry.body.toLowerCase().includes(q);
}

/**
 * Writing sheet for a Journal entry — a per-entry date, a plain title, and
 * a markdown body with a formatting toolbar. Shared between "new entry"
 * (`editing` null) and "edit an existing one".
 */
function readDraft(key: string): { date: string; title: string; body: string } | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw) as Record<string, unknown>;
    return typeof d.date === "string" && typeof d.title === "string" && typeof d.body === "string" ? { date: d.date, title: d.title, body: d.body } : null;
  } catch {
    return null;
  }
}

function JournalEntryForm({
  editing,
  defaultDate,
  accent,
  onSave,
  onSaved,
  onDelete,
  onCancel,
  pane = false,
}: {
  editing: JournalEntry | null;
  defaultDate: string;
  accent: string;
  /** Desktop: fills the panel beside the list, its fields scrolling under
   * a fixed bar. */
  pane?: boolean;
  onSave: (fields: { editing: JournalEntry | null; date: string; title: string; body: string }) => Promise<JournalEntry>;
  onSaved: (entry: JournalEntry) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  // Kept on this device while writing, so an entry survives the phone
  // closing the app in the background; cleared on save or discard.
  const draftKey = `lauva:journal-draft:${editing?.id ?? "new"}`;
  const [restored] = useState(() => readDraft(draftKey));
  const [date, setDate] = useState(restored?.date ?? editing?.date ?? defaultDate);
  const [title, setTitle] = useState(restored?.title ?? editing?.title ?? "");
  const [body, setBody] = useState(restored?.body ?? editing?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const viewport = useVisualViewportInsets();
  const headerEdge = useScrollEdge<HTMLDivElement>();
  const changed = date !== (editing?.date ?? defaultDate) || title !== (editing?.title ?? "") || body !== (editing?.body ?? "");
  useEffect(() => {
    try {
      if (changed) localStorage.setItem(draftKey, JSON.stringify({ date, title, body }));
      else localStorage.removeItem(draftKey);
    } catch {
      // Storage unavailable: the draft just isn't kept.
    }
  }, [draftKey, changed, date, title, body]);
  const clearDraft = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // Nothing to clear.
    }
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await onSave({ editing, date, title, body });
      clearDraft();
      onSaved(saved);
    } catch (err) {
      console.error("journal save failed", err);
      setError("Couldn't save that — try again in a moment.");
      setSaving(false);
    }
  }

  const heading = editing ? "Edit entry" : "New entry";
  const cancel = (
    <button type="button" onClick={() => (changed ? setConfirmingDiscard(true) : onCancel())} className="min-h-9 text-sm font-medium" style={{ color: "var(--ui-accent)" }}>
      Cancel
    </button>
  );
  const save = (
    <Button type="submit" size="sm" accent={accent} disabled={saving || !body.trim()}>
      {saving ? "Saving…" : "Save"}
    </Button>
  );
  const discardDialog = confirmingDiscard && (
    <ConfirmDialog
      title="Discard changes?"
      confirmLabel="Discard"
      cancelLabel="Keep Editing"
      destructive
      onConfirm={() => {
        setConfirmingDiscard(false);
        clearDraft();
        onCancel();
      }}
      onClose={() => setConfirmingDiscard(false)}
    />
  );
  const fields = (
    <>
      {error && (
        <p className="-mt-2 px-0.5 text-xs" style={{ color: "var(--status-critical)" }}>
          {error}
        </p>
      )}

      <FormGroup>
        <Field label="Date" inline>
          <DatePicker value={date} onChange={setDate} max={todayISO()} title="Entry date" ariaLabel="Entry date" />
        </Field>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          maxLength={150}
          aria-label="Title"
          className="row-control min-h-11 w-full bg-transparent px-3.5 text-sm font-semibold outline-none placeholder:font-normal placeholder:text-[color:var(--text-muted)]"
          style={{ color: "var(--text-primary)" }}
        />
        <MarkdownField value={body} onChange={setBody} placeholder="Write whatever's on your mind…" autoFocus={!editing} />
      </FormGroup>

      {onDelete && (
        <FormGroup>
          <button type="button" onClick={() => setConfirmingDelete(true)} className="flex min-h-11 w-full items-center justify-center text-sm font-medium" style={{ color: "var(--status-critical)" }}>
            Delete entry
          </button>
          {confirmingDelete && (
            <ConfirmDialog
              title="Delete this entry?"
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
        </FormGroup>
      )}
    </>
  );

  if (pane) {
    return (
      <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-col">
        <PaneBar left={cancel} title={heading} right={save} />
        {discardDialog}
        {/* Grouped fields on the grouped background, like a form sheet. */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4" style={{ background: "var(--page-backdrop)" }}>
          {fields}
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {/* Pinned while writing, so Save stays in reach in a long entry. */}
      <div
        ref={headerEdge}
        className="sticky z-10 -mx-4 -my-2 flex items-center justify-between gap-3 px-4.5 py-2 sm:-mx-6 sm:px-6.5 lg:mx-0 lg:px-0.5"
        style={{ background: "var(--page-backdrop)", top: `calc(env(safe-area-inset-top) + ${viewport.top}px)` }}
      >
        <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
          {heading}
        </h3>
        <div className="flex shrink-0 items-center gap-3">
          {cancel}
          {save}
          {discardDialog}
        </div>
      </div>
      {fields}
    </form>
  );
}

/** The bar across the top of the desktop panel: its 16px title centred
 * between a leading and a trailing control, over a hairline. */
function PaneBar({ left, title, right }: { left?: ReactNode; title: string; right: ReactNode }) {
  return (
    <div className="grid min-h-13 shrink-0 grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-2 px-4" style={{ borderBottom: "1px solid var(--border-hairline)" }}>
      <div className="justify-self-start">{left}</div>
      <h2 className="truncate text-base font-semibold" style={{ color: "var(--text-primary)" }}>
        {title}
      </h2>
      <div className="flex items-center gap-4 justify-self-end">{right}</div>
    </div>
  );
}

/** Reading view for one entry — the rendered markdown in a white card, with
 * a back link, Edit and a ⋯ menu (Delete) in the header. Tapping a row opens this; Edit
 * swaps in the form. */
function JournalEntryView({
  entry,
  onEdit,
  onDelete,
  onBack,
  pane = false,
}: {
  entry: JournalEntry;
  onEdit: () => void;
  onDelete: () => void;
  onBack: () => void;
  /** Desktop: fills the panel beside the list, with no Back. */
  pane?: boolean;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const deleteDialog = confirmingDelete && (
    <ConfirmDialog
      title="Delete this entry?"
      message="This can't be undone."
      confirmLabel="Delete"
      destructive
      onConfirm={() => {
        setConfirmingDelete(false);
        onDelete();
      }}
      onClose={() => setConfirmingDelete(false)}
    />
  );

  if (pane) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <PaneBar
          title={entry.title || journalFullDate(entry.date)}
          right={
            <>
              <button type="button" onClick={onEdit} className="min-h-9 text-sm font-medium" style={{ color: "var(--ui-accent)" }}>
                Edit
              </button>
              <MoreMenu items={[{ label: "Delete", destructive: true, onClick: () => setConfirmingDelete(true) }]} />
            </>
          }
        />
        {deleteDialog}
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-6 py-5">
          {entry.title && (
            <p className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
              {journalFullDate(entry.date)}
            </p>
          )}
          <MarkdownContent>{entry.body}</MarkdownContent>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 px-0.5">
        <button type="button" onClick={onBack} className="min-h-9 text-sm font-medium" style={{ color: "var(--ui-accent)" }}>
          ‹ All entries
        </button>
        <div className="flex items-center gap-4 text-sm">
          <button type="button" onClick={onEdit} className="min-h-9 font-medium" style={{ color: "var(--ui-accent)" }}>
            Edit
          </button>
          <MoreMenu items={[{ label: "Delete", destructive: true, onClick: () => setConfirmingDelete(true) }]} />
          {deleteDialog}
        </div>
      </div>

      <div className="flex flex-col gap-3 grouped-card p-4">
        <div className="flex flex-col gap-0.5">
          <p className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
            {journalFullDate(entry.date)}
          </p>
          {entry.title && (
            <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              {entry.title}
            </h2>
          )}
        </div>
        <MarkdownContent>{entry.body}</MarkdownContent>
      </div>
    </div>
  );
}

const JOURNAL_TABLES = ["journal_entries"] as const;

/** What a locked Journal shows instead of the entries, like a locked note. */
function JournalLocked({ accent, onUnlock }: { accent: string; onUnlock: (fresh: boolean) => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function unlock(fresh: boolean) {
    if (busy) return;
    setBusy(true);
    const ok = await onUnlock(fresh);
    setBusy(false);
    setFailed(!ok);
  }

  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full" style={{ color: accent, background: `color-mix(in oklab, ${accent} var(--tint-pct), transparent)` }} aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      </span>
      <p className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
        Journal is locked
      </p>
      <Button variant="tinted" accent={accent} onClick={() => void unlock(false)} disabled={busy}>
        Unlock
      </Button>
      {failed && (
        <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
          Couldn&apos;t confirm it&apos;s you.{" "}
          <button type="button" onClick={() => void unlock(true)} disabled={busy} className="font-medium" style={{ color: accent }}>
            Set up again
          </button>
        </p>
      )}
    </div>
  );
}

export function JournalTab({
  isDemoData,
  accent,
  split,
}: {
  isDemoData: boolean;
  accent: string;
  /** Desktop: the page's title and board tabs, which Journal lays out
   * itself so the entries keep a column beside the open entry, as in Notes
   * on the Mac. */
  split?: { title: string; tabs: ReactNode };
}) {
  const lock = useJournalLock();
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const [entries, setEntries] = useState<JournalEntry[]>(() => (isDemoData ? buildDemoJournalEntries() : []));
  const [loading, setLoading] = useState(() => !isDemoData);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [oldestFirst, setOldestFirst] = useState(false);
  const [composing, setComposing] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Reset whenever isDemoData flips (e.g. signing in while example data was
  // showing) — adjusted directly during render, same pattern
  // PushNotificationsToggle uses for its own reset-on-user-change, rather
  // than in the effect below (which would fire an extra post-mount render).
  const [knownIsDemoData, setKnownIsDemoData] = useState(isDemoData);
  if (isDemoData !== knownIsDemoData) {
    setKnownIsDemoData(isDemoData);
    setLoading(!isDemoData);
    setEntries(isDemoData ? buildDemoJournalEntries() : []);
  }

  async function handleSave({ editing, date, title, body }: { editing: JournalEntry | null; date: string; title: string; body: string }): Promise<JournalEntry> {
    if (isDemoData) {
      const nowIso = new Date().toISOString();
      return editing
        ? { ...editing, date, title: title.trim() || null, body: body.trim(), updatedAt: nowIso }
        : { id: `demo-journal-${Date.now()}`, date, title: title.trim() || null, body: body.trim(), createdAt: nowIso, updatedAt: nowIso };
    }
    return editing ? updateJournalEntry(editing, { date, title, body }) : createJournalEntry({ date, title, body });
  }

  async function handleDelete(id: string) {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    setComposing(false);
    setViewingId(null);
    setEditingId(null);
    if (isDemoData) return;
    try {
      await deleteJournalEntry(id);
    } catch (err) {
      console.error("deleteJournalEntry failed", err);
      // Put it back by re-fetching — the local removal was optimistic.
      fetchJournalEntries()
        .then(setEntries)
        .catch((e) => console.error("fetchJournalEntries failed", e));
    }
  }

  const { persist } = useSnapshotCache<JournalEntry[]>({
    feature: "journal",
    tables: JOURNAL_TABLES,
    userId,
    isDemo: isDemoData,
    seeded: false,
    fetcher: fetchJournalEntries,
    apply: (rows) => {
      setEntries(rows);
      setLoadError(false);
    },
    onSettled: () => setLoading(false),
    onError: () => setLoadError(true),
  });

  useEffect(() => {
    if (!isDemoData && userId && !loading) persist(entries);
  }, [entries, isDemoData, userId, loading, persist]);

  const visibleEntries = useMemo(() => {
    const filtered = entries.filter((e) => matchesSearch(e, search));
    const sorted = [...filtered].sort((a, b) => {
      const cmp = a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date);
      return oldestFirst ? cmp : -cmp;
    });
    return sorted;
  }, [entries, search, oldestFirst]);

  // Group the (already sorted) entries by calendar month so the list reads
  // as a timeline rather than one long undivided stack.
  const monthGroups = useMemo(() => {
    const groups: { label: string; entries: JournalEntry[] }[] = [];
    for (const entry of visibleEntries) {
      const label = journalMonthLabel(entry.date);
      const current = groups[groups.length - 1];
      if (current && current.label === label) current.entries.push(entry);
      else groups.push({ label, entries: [entry] });
    }
    return groups;
  }, [visibleEntries]);

  const editingEntry = editingId ? (entries.find((e) => e.id === editingId) ?? null) : null;
  const viewingEntry = viewingId ? (entries.find((e) => e.id === viewingId) ?? null) : null;
  useDrillDown(viewingEntry !== null, () => setViewingId(null), "/personal");
  const splitShown = split !== undefined && !lock.checking && !lock.locked;
  const { ref: splitRef, height: splitHeight } = useFillWindow(splitShown);

  function handleSaved(entry: JournalEntry) {
    setEntries((prev) => {
      const exists = prev.some((e) => e.id === entry.id);
      return exists ? prev.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...prev];
    });
    setComposing(false);
    setEditingId(null);
    setViewingId(entry.id);
  }

  const openEntry = (id: string) =>
    navTransition("forward", () => {
      setComposing(false);
      setEditingId(null);
      setViewingId(id);
    });
  const newEntryButton = <PrimaryAction label="New entry" accent={accent} round={split !== undefined} onClick={() => setComposing(true)} />;
  const searchRow = (
    <div className="flex items-center gap-2">
      <SearchField value={search} onChange={setSearch} placeholder="Search entries…" className="min-w-0 flex-1" />
      <button
        type="button"
        onClick={() => setOldestFirst((v) => !v)}
        aria-label={oldestFirst ? "Oldest first — tap for newest first" : "Newest first — tap for oldest first"}
        title={oldestFirst ? "Oldest first" : "Newest first"}
        className="control-surface flex h-9 w-9 shrink-0 items-center justify-center rounded-control"
        style={{ color: "var(--text-secondary)" }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{ transform: oldestFirst ? "rotate(180deg)" : undefined }}
        >
          <path d="M6 4v12M3 13l3 3 3-3M14 16V4M11 7l3-3 3 3" />
        </svg>
      </button>
      {!split && <div className="sm:ml-auto">{newEntryButton}</div>}
    </div>
  );
  const listBody = (flush: boolean) =>
    loading ? (
      <ListSkeleton />
    ) : loadError ? (
      <ErrorState what="your journal" />
    ) : visibleEntries.length === 0 ? (
      <InlineEmpty
        title={entries.length === 0 ? "No entries yet" : "Nothing matches that search"}
        description={entries.length === 0 ? "Tap New entry to write your first one." : "Try a different search term."}
      />
    ) : (
      <div className={flush ? "flex flex-col gap-2 py-2" : "flex flex-col gap-5"}>
        {monthGroups.map((group) => (
          <section key={group.label} className={flush ? "flex flex-col gap-1" : "flex flex-col gap-2"}>
            <SectionHeader className={flush ? "px-3.5 pt-1.5" : "px-3.5"}>{group.label}</SectionHeader>
            <NoteList flush={flush}>
              {group.entries.map((entry) => (
                <NoteRow
                  key={entry.id}
                  title={entry.title}
                  meta={journalRowDate(entry.date)}
                  body={stripMarkdown(entry.body)}
                  selected={flush && !composing && (editingId ?? viewingId) === entry.id}
                  accent={accent}
                  onOpen={() => openEntry(entry.id)}
                  onEdit={() => setEditingId(entry.id)}
                  onDelete={() => void handleDelete(entry.id)}
                />
              ))}
            </NoteList>
          </section>
        ))}
      </div>
    );

  if (split) {
    const head = <PageHeading actions={splitShown ? newEntryButton : undefined}>{split.title}</PageHeading>;
    if (!splitShown) {
      return (
        <div className="flex flex-col gap-4">
          {head}
          {split.tabs}
          {lock.locked && <JournalLocked accent={accent} onUnlock={lock.unlock} />}
        </div>
      );
    }
    return (
      <div ref={splitRef} className="grid gap-x-6" style={{ gridTemplateColumns: "20rem minmax(0, 1fr)", gridTemplateRows: "minmax(0, 1fr)", height: splitHeight ?? undefined }}>
        <div className="flex min-h-0 flex-col gap-4">
          {head}
          {split.tabs}
          {isDemoData && <DemoNotice />}
          {searchRow}
          {/* Like the Mac's Notes list, the panel runs to the bottom of the window. */}
          <div className="grouped-card min-h-0 flex-1 overflow-y-auto overscroll-contain">{listBody(true)}</div>
        </div>
        <div className="grouped-card flex min-h-0 min-w-0 flex-col overflow-hidden">
          {composing || editingEntry ? (
            <JournalEntryForm
              key={editingEntry?.id ?? "new"}
              pane
              editing={editingEntry}
              defaultDate={todayLocalISODate()}
              accent={accent}
              onSave={handleSave}
              onSaved={handleSaved}
              onDelete={editingEntry ? () => void handleDelete(editingEntry.id) : undefined}
              onCancel={() => {
                setComposing(false);
                setEditingId(null);
              }}
            />
          ) : viewingEntry ? (
            <JournalEntryView
              pane
              entry={viewingEntry}
              onEdit={() => setEditingId(viewingEntry.id)}
              onDelete={() => void handleDelete(viewingEntry.id)}
              onBack={() => setViewingId(null)}
            />
          ) : (
            <p className="m-auto text-sm" style={{ color: "var(--text-muted)" }}>
              No entry selected
            </p>
          )}
        </div>
      </div>
    );
  }

  if (lock.checking) return null;
  if (lock.locked) return <JournalLocked accent={accent} onUnlock={lock.unlock} />;

  if (composing || editingEntry) {
    return (
      <JournalEntryForm
        key={editingEntry?.id ?? "new"}
        editing={editingEntry}
        defaultDate={todayLocalISODate()}
        accent={accent}
        onSave={handleSave}
        onSaved={handleSaved}
        onDelete={editingEntry ? () => void handleDelete(editingEntry.id) : undefined}
        onCancel={() => {
          setComposing(false);
          setEditingId(null);
        }}
      />
    );
  }

  if (viewingEntry) {
    return (
      <JournalEntryView
        entry={viewingEntry}
        onEdit={() => setEditingId(viewingEntry.id)}
        onDelete={() => void handleDelete(viewingEntry.id)}
        onBack={() => navTransition("back", () => setViewingId(null))}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {isDemoData && <DemoNotice />}
      {searchRow}
      {listBody(false)}
    </div>
  );
}
