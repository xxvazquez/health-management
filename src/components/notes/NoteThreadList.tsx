"use client";

import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { SWIPE_REVEAL_CLASS, useSwipeReveal } from "@/lib/useSwipeReveal";
import { CategoryIcon, EyeIcon, EyeOffIcon, NOTE_TYPE_COLOR, StarIcon } from "./icons";
import { TrashIcon } from "@/components/ui/Notebook";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CONTEXT_OPEN_STYLE, ContextMenu } from "@/components/ui/ContextMenu";
import { ErrorState, InlineEmpty } from "@/components/ui/EmptyState";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { NOTE_CATEGORY_LABEL, type NoteThread, type NoteView } from "@/lib/supabase/notes";
import { AREA_ACCENT } from "@/components/navLabels";

const ACCENT = AREA_ACCENT.messages;


/** The centred stamp over a burst of messages: "Wed, 29 Sep at 23:50", with
 * the year added once it isn't this year. */
export function formatNoteTimestamp(iso: string): string {
  const d = new Date(iso);
  const otherYear = d.getFullYear() !== new Date().getFullYear();
  return d.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", ...(otherYear ? { year: "numeric" } : {}), hour: "2-digit", minute: "2-digit" });
}

/** Compact, context-relative stamp for the inbox rows, where width is
 * tight: today → time, this week → weekday, this year → day + month,
 * older → short numeric date. The full form above still backs the thread
 * view. */
export function formatNoteTimestampShort(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const dayStart = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const daysAgo = Math.round((dayStart(now) - dayStart(d)) / 86_400_000);
  if (daysAgo <= 0) return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  if (daysAgo < 7) return d.toLocaleDateString(undefined, { weekday: "short" });
  if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return d.toLocaleDateString(undefined, { day: "2-digit", month: "2-digit", year: "2-digit" });
}

/** Compact per-row action, revealed by a swipe or hover. */
function RowAction({
  onClick,
  active,
  destructive,
  label,
  disabled,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  destructive?: boolean;
  label: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="tap-target shrink-0 rounded-lg p-1.5 transition-colors hover:bg-[var(--page-plane)] disabled:opacity-40"
      style={{ color: destructive ? "var(--status-critical)" : active ? ACCENT : "var(--text-muted)" }}
    >
      {children}
    </button>
  );
}

/** One conversation. Favourite, read/unread and delete sit behind a left
 * swipe on a phone and appear on hover from `lg`, and open on long-press or
 * right-click, like Messages' row actions. */
function ThreadRow({
  thread: t,
  selected,
  busy,
  onOpen,
  onToggleFavourite,
  onMarkRead,
  onMarkUnread,
  onDelete,
}: {
  thread: NoteThread;
  /** The conversation open beside the list (desktop). */
  selected: boolean;
  busy: boolean;
  onOpen: (id: string) => void;
  onToggleFavourite: () => void;
  onMarkRead: () => void;
  onMarkUnread: () => void;
  onDelete: () => void;
}) {
  const { revealed, onTouchStart, onTouchEnd } = useSwipeReveal();
  // The type's icon circle, then the latest message, then the favourite star
  // and the time. Unread: a solid circle, primary semibold text and
  // an accent time; read rows drop to secondary text.
  const flagged = t.isUnreadForMe;
  const typeLabel = NOTE_CATEGORY_LABEL[t.category];
  const preview = (t.lastMessage ?? t.body).replace(/\s+/g, " ").trim();
  const favourite = t.isFavourite;

  return (
    <ContextMenu
      items={[
        { label: favourite ? "Remove from Favourites" : "Add to Favourites", icon: <StarIcon filled={favourite} size={14} />, onClick: onToggleFavourite },
        t.isUnreadForMe
          ? { label: "Mark as Read", icon: <EyeIcon size={14} />, onClick: onMarkRead }
          : { label: "Mark as Unread", icon: <EyeOffIcon size={14} />, onClick: onMarkUnread },
        { label: "Delete", icon: <TrashIcon size={14} />, destructive: true, separated: true, onClick: onDelete },
      ]}
    >
      {(bind, menuOpen) => (
        <div
          className={clsx("group flex items-start gap-1 pr-3.5 pl-2.5 transition-colors", !selected && "hover:bg-black/[0.03]")}
          style={{
            touchAction: "pan-y",
            ...(selected ? { background: `color-mix(in oklab, ${ACCENT} var(--tint-pct), transparent)` } : {}),
            ...(menuOpen ? CONTEXT_OPEN_STYLE : {}),
          }}
          onTouchStart={(e) => {
            onTouchStart(e);
            bind.onTouchStart(e);
          }}
          onTouchMove={bind.onTouchMove}
          onTouchEnd={(e) => {
            onTouchEnd(e);
            bind.onTouchEnd();
          }}
          onTouchCancel={bind.onTouchCancel}
          onContextMenu={bind.onContextMenu}
          onClickCapture={bind.onClickCapture}
        >
          <button type="button" onClick={() => onOpen(t.id)} aria-current={selected ? "true" : undefined} className="flex min-w-0 flex-1 items-center gap-2.5 py-2.5 text-left">
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-full"
              style={
                flagged
                  ? { background: NOTE_TYPE_COLOR[t.category], color: "var(--on-accent)" }
                  : { background: `color-mix(in oklab, ${NOTE_TYPE_COLOR[t.category]} var(--tint-pct), transparent)`, color: NOTE_TYPE_COLOR[t.category] }
              }
              role="img"
              aria-label={flagged ? `${typeLabel}, unread` : typeLabel}
            >
              <CategoryIcon category={t.category} size={17} bold={flagged} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-start gap-1.5">
                <span className="line-clamp-2 min-w-0 flex-1 text-sm" style={{ fontWeight: flagged ? 600 : 400, color: flagged ? "var(--text-primary)" : "var(--text-secondary)" }}>
                  {preview}
                </span>
                {/* The favourite star sits just left of the time, on one line. */}
                <span className="flex shrink-0 items-center gap-1 pt-0.5">
                  {favourite && (
                    <span style={{ color: ACCENT }} role="img" aria-label="Favourite">
                      <StarIcon filled size={12} />
                    </span>
                  )}
                  <span className="text-xs whitespace-nowrap tabular-nums" style={flagged ? { color: ACCENT, fontWeight: 600 } : { color: "var(--text-muted)" }}>
                    {formatNoteTimestampShort(t.lastMessageAt)}
                  </span>
                </span>
              </span>
            </span>
          </button>

          <div className={clsx("flex shrink-0 items-center gap-0.5 self-center transition-opacity", revealed ? SWIPE_REVEAL_CLASS.shown : SWIPE_REVEAL_CLASS.hidden)}>
            <RowAction onClick={onToggleFavourite} active={favourite} label={favourite ? "Remove from Favourites" : "Add to Favourites"} disabled={busy}>
              <StarIcon filled={favourite} size={15} />
            </RowAction>
            {t.isUnreadForMe ? (
              <RowAction onClick={onMarkRead} label="Mark as read" disabled={busy}>
                <EyeIcon size={15} />
              </RowAction>
            ) : (
              <RowAction onClick={onMarkUnread} label="Mark as unread" disabled={busy}>
                <EyeOffIcon size={15} />
              </RowAction>
            )}
            <RowAction onClick={onDelete} destructive label="Delete" disabled={busy}>
              <TrashIcon size={15} />
            </RowAction>
          </div>
        </div>
      )}
    </ContextMenu>
  );
}

function ThreadGroup({ flush, children }: { flush: boolean; children: ReactNode }) {
  return (
    <div className={clsx("inset-rows [--row-inset:3.25rem]", !flush && "grouped-card")}>
      {children}
    </div>
  );
}

/** The conversations in a folder (All or Favourites), newest activity first. */
export function NoteThreadList({
  threads,
  loading,
  error,
  partnerLabel,
  onOpen,
  onToggleFavourite,
  onMarkRead,
  onMarkUnread,
  onDelete,
  onChanged,
  view,
  selectedId = null,
  flush = false,
}: {
  threads: NoteThread[];
  loading: boolean;
  error: boolean;
  partnerLabel: string;
  onOpen: (id: string) => void;
  /** Injected (not called directly) for the same demo/real split as NoteThreadView. */
  onToggleFavourite: (threadId: string, isMine: boolean, next: boolean) => Promise<void>;
  onMarkRead: (threadId: string, isMine: boolean) => Promise<void>;
  onMarkUnread: (threadId: string, isMine: boolean) => Promise<void>;
  /** Deletes the whole conversation for both partners. */
  onDelete: (threadId: string) => Promise<void>;
  onChanged: () => void;
  view: NoteView;
  selectedId?: string | null;
  /** Rows only, for a list already inside its own panel (desktop). */
  flush?: boolean;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<NoteThread | null>(null);

  async function run(id: string, fn: () => Promise<void>) {
    setBusyId(id);
    try {
      await fn();
      onChanged();
    } catch (err) {
      console.error("note row action failed", err);
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <ListSkeleton />;

  if (error) {
    return <ErrorState what="your messages" />;
  }

  if (threads.length === 0) {
    return view === "favourites" ? (
      <InlineEmpty title="No favourites yet" description="Swipe a conversation, or long-press it, to add it to Favourites." />
    ) : (
      <InlineEmpty title="No messages yet" description="Tap + to send your partner something." />
    );
  }

  const row = (t: NoteThread) => (
    <ThreadRow
      key={t.id}
      thread={t}
      selected={t.id === selectedId}
      busy={busyId === t.id}
      onOpen={onOpen}
      onToggleFavourite={() => void run(t.id, () => onToggleFavourite(t.id, t.isMine, !t.isFavourite))}
      onMarkRead={() => void run(t.id, () => onMarkRead(t.id, t.isMine))}
      onMarkUnread={() => void run(t.id, () => onMarkUnread(t.id, t.isMine))}
      onDelete={() => setConfirmDelete(t)}
    />
  );
  return (
    <div className="flex flex-col gap-4">
      <ThreadGroup flush={flush}>{threads.map(row)}</ThreadGroup>

      {confirmDelete && (
        <ConfirmDialog
          title="Delete this conversation?"
          message={`Every message in it is removed for you and ${partnerLabel}. This can't be undone.`}
          confirmLabel="Delete"
          destructive
          busy={busyId === confirmDelete.id}
          onConfirm={() => {
            const id = confirmDelete.id;
            void run(id, () => onDelete(id)).then(() => setConfirmDelete(null));
          }}
          onClose={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}
