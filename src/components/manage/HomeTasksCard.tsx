"use client";

import { useContext, useMemo, useState, type FormEvent } from "react";
import { ChevronIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CollapsibleManageCard, GROUP_CLS, GROUP_STYLE, ManageNavContext, SheetAddRow } from "@/components/manage/ManageSection";
import { FormGroup } from "@/components/ui/FormGroup";
import { FormShell } from "@/components/ui/FormShell";
import { Field } from "@/components/ui/Field";
import { RowMenu } from "@/components/ui/RowMenu";
import { Segmented } from "@/components/ui/Segmented";
import { SwitchRow } from "@/components/ui/Switch";
import { ComboBox } from "@/components/doctors/shared";
import { ROW_INLINE_CLS, ROW_STYLE, ROW_TEXT_CLS } from "@/components/ui/formField";
import { HOME_ACCENT } from "@/components/log/logSections";
import { repeatLabel } from "@/lib/aggregations/home";
import { HOME_REPEATS, type HomeRepeat, type HomeTask, type NewHomeTask } from "@/lib/supabase/homeTasks";
import { useHomeTasks } from "@/lib/useHomeTasks";
import { usePreferences } from "@/lib/usePreferences";

type Scope = "shared" | "personal";

/** Settings → Home: the names shown for the two of you, and the tasks
 * counted on Log → Home. */
export function HomeTasksCard({ searchQuery }: { searchQuery: string }) {
  const home = useHomeTasks();
  const { prefs, update } = usePreferences();
  const { linkedItem } = useContext(ManageNavContext);
  const [scope, setScope] = useState<Scope>("shared");
  const [editingId, setEditingId] = useState<string | null>(linkedItem);
  const [adding, setAdding] = useState(false);

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;
  const categories = useMemo(() => [...new Set(home.tasks.map((t) => t.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [home.tasks]);

  const shown = home.tasks.filter((t) => (isSearching ? t.name.toLowerCase().includes(query) || t.category.toLowerCase().includes(query) : t.shared === (scope === "shared")));
  if (isSearching && shown.length === 0) return null;

  const groups = new Map<string, HomeTask[]>();
  for (const t of shown.filter((t) => !t.archived)) groups.set(t.category || "Other", [...(groups.get(t.category || "Other") ?? []), t]);
  const hidden = shown.filter((t) => t.archived);
  const editing = home.tasks.find((t) => t.id === editingId) ?? null;
  const counted = (task: HomeTask) => home.counts.some((c) => c.taskId === task.id);

  function saveName(key: "me" | "partner", value: string) {
    const next = value.trim();
    if ((prefs.homeNames?.[key] ?? "") === next) return;
    update({ homeNames: { ...prefs.homeNames, [key]: next || undefined } });
  }

  const row = (task: HomeTask) => (
    <li key={task.id}>
      <button type="button" onClick={() => setEditingId(task.id)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-1.5 text-left">
        <span className="min-w-0 flex-1 text-sm" style={{ color: task.archived ? "var(--text-secondary)" : "var(--text-primary)" }}>
          {task.name}
        </span>
        <span className="shrink-0 text-sm" style={{ color: "var(--text-muted)" }}>
          {repeatLabel(task)}
        </span>
        <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
          <ChevronIcon dir="right" size={14} />
        </span>
      </button>
    </li>
  );

  const groupList = [...groups];

  return (
    <CollapsibleManageCard title="Home" subtitle={`${home.tasks.filter((t) => !t.archived).length} tasks`} forceOpen={isSearching} bare>
      {!isSearching && (
        <FormGroup title="Names">
          <Field label="You" inline>
            <input
              defaultValue={prefs.homeNames?.me ?? ""}
              key={`me:${prefs.homeNames?.me ?? ""}`}
              onBlur={(e) => saveName("me", e.target.value)}
              placeholder="You"
              maxLength={40}
              className={ROW_INLINE_CLS}
              style={ROW_STYLE}
            />
          </Field>
          {home.partner && (
            <Field label="Partner" inline>
              <input
                defaultValue={prefs.homeNames?.partner ?? ""}
                key={`partner:${prefs.homeNames?.partner ?? ""}`}
                onBlur={(e) => saveName("partner", e.target.value)}
                placeholder="Partner"
                maxLength={40}
                className={ROW_INLINE_CLS}
                style={ROW_STYLE}
              />
            </Field>
          )}
        </FormGroup>
      )}

      {!isSearching && (
        <Segmented
          value={scope}
          onChange={setScope}
          options={[
            ["shared", "Shared"],
            ["personal", "Personal"],
          ]}
          accent={HOME_ACCENT}
          fill
        />
      )}

      {groupList.map(([category, list], i) => (
        <section key={category} className="flex flex-col gap-1.5">
          <h4 className="px-3.5 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
            {category}
          </h4>
          <ul className={GROUP_CLS} style={GROUP_STYLE}>
            {list.map(row)}
            {!isSearching && i === groupList.length - 1 && <SheetAddRow label="New task" onClick={() => setAdding(true)} />}
          </ul>
        </section>
      ))}
      {!isSearching && groupList.length === 0 && (
        <ul className={GROUP_CLS} style={GROUP_STYLE}>
          <SheetAddRow label="New task" onClick={() => setAdding(true)} />
        </ul>
      )}

      {hidden.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h4 className="px-3.5 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
            Hidden
          </h4>
          <ul className={GROUP_CLS} style={GROUP_STYLE}>
            {hidden.map(row)}
          </ul>
        </section>
      )}

      {(adding || editing) && (
        <TaskSheet
          key={editing?.id ?? "new"}
          task={adding ? null : editing}
          defaultShared={scope === "shared"}
          categories={categories}
          canDelete={editing ? !counted(editing) : false}
          onSave={async (input) => {
            if (adding || !editing) await home.addTask(input);
            else await home.editTask(editing, input);
          }}
          onToggleHidden={async () => {
            if (editing) await home.editTask(editing, { archived: !editing.archived });
          }}
          onDelete={async () => {
            if (editing) await home.removeTask(editing);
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

const PER_PERIOD = [
  { value: "1", label: "Once" },
  { value: "2", label: "Twice" },
  { value: "3", label: "3 times" },
  { value: "4", label: "4 times" },
];

function TaskSheet({
  task,
  defaultShared,
  categories,
  canDelete,
  onSave,
  onToggleHidden,
  onDelete,
  onClose,
}: {
  task: HomeTask | null;
  defaultShared: boolean;
  categories: string[];
  canDelete: boolean;
  onSave: (input: NewHomeTask) => Promise<void>;
  onToggleHidden: () => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(task?.name ?? "");
  const [category, setCategory] = useState(task?.category ?? "");
  const [shared, setShared] = useState(task?.shared ?? defaultShared);
  const [repeat, setRepeat] = useState<HomeRepeat>(task?.repeat ?? "daily");
  const [perPeriod, setPerPeriod] = useState(task?.perPeriod ?? 1);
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
      console.error("home task save failed", err);
      setError("Couldn't save that — try again in a moment.");
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    void run(() => onSave({ name: name.trim(), category: category.trim(), shared, repeat, perPeriod }));
  }

  return (
    <FormShell
      title={task ? "Edit task" : "New task"}
      onSubmit={handleSubmit}
      onCancel={onClose}
      submitLabel={task ? "Done" : "Add"}
      submitDisabled={!name.trim() || busy}
      busy={busy}
      accent={HOME_ACCENT}
    >
      <div className="flex flex-col gap-4">
        <FormGroup>
          <Field label="Name">
            <input autoFocus={!task} value={name} onChange={(e) => setName(e.target.value)} placeholder="Take out the rubbish" maxLength={120} className={ROW_TEXT_CLS} style={ROW_STYLE} />
          </Field>
          <Field label="Category" plain>
            <ComboBox value={category} onChange={setCategory} options={categories} placeholder="Kitchen" accent={HOME_ACCENT} />
          </Field>
          <SwitchRow label="Shared with partner" on={shared} onChange={setShared} />
        </FormGroup>
        <FormGroup title="How often">
          <Field label="Repeats" inline>
            <RowMenu
              value={repeat}
              options={HOME_REPEATS.map((r) => ({ value: r, label: repeatLabel({ repeat: r, perPeriod: 1 }) }))}
              onChange={(v) => setRepeat(v as HomeRepeat)}
              ariaLabel="Repeats"
              accent={HOME_ACCENT}
            />
          </Field>
          <Field label="Times" inline>
            <RowMenu value={String(perPeriod)} options={PER_PERIOD} onChange={(v) => setPerPeriod(Number(v))} ariaLabel="Times" accent={HOME_ACCENT} />
          </Field>
        </FormGroup>
        {error && (
          <p className="px-3.5 text-sm" style={{ color: "var(--status-critical)" }}>
            {error}
          </p>
        )}
        {task && (
          <FormGroup footer={canDelete ? undefined : "Counted tasks can be hidden, not deleted."}>
            <button type="button" onClick={() => void run(onToggleHidden)} disabled={busy} className="flex min-h-11 w-full items-center justify-center text-sm" style={{ color: HOME_ACCENT }}>
              {task.archived ? "Show on Log" : "Hide from Log"}
            </button>
            {canDelete && (
              <button type="button" onClick={() => setConfirming(true)} disabled={busy} className="flex min-h-11 w-full items-center justify-center text-sm" style={{ color: "var(--status-critical)" }}>
                Delete task
              </button>
            )}
          </FormGroup>
        )}
      </div>
      {confirming && task && (
        <ConfirmDialog
          title={`Delete ${task.name}?`}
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
