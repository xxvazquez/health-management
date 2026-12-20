"use client";

import { useContext, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CollapsibleManageCard, GROUP_CLS, ManageNavContext, SheetAddRow } from "@/components/manage/ManageSection";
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
import { CollapsibleHeader, SectionHeader } from "@/components/ui/ListSection";
import { useCollapsedSections } from "@/lib/useCollapsedSections";
import { IconColorPicker } from "@/components/ui/IconColorPicker";
import { ALL_DAYS, DAY_LETTERS, sheetPages, type SheetPage, type SheetPageSettings } from "@/lib/homeSheets";
import { holidayCountries } from "@/lib/holidays";
import { DatePicker } from "@/components/ui/DatePicker";
import { CustomIcon } from "@/components/ui/customIcons";
import { Sheet } from "@/components/ui/Sheet";

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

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
  const [sectionsOpen, setSectionsOpen] = useState(false);
  // A new section's name, waiting for its first task.
  const [newCategory, setNewCategory] = useState<string | null>(null);

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;
  const sections = useCollapsedSections("homeSettings");
  const sectionCount = new Set(home.tasks.filter((t) => !t.archived && t.category).map((t) => t.category)).size;
  const categories = useMemo(() => [...new Set(home.tasks.map((t) => t.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [home.tasks]);
  const pages = useMemo(() => [...new Set(home.tasks.map((t) => t.page ?? "").filter(Boolean))].sort((a, b) => a.localeCompare(b)), [home.tasks]);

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
          {task.printOnly ? "Print only" : repeatLabel(task)}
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
        <div className={GROUP_CLS}>
          <SettingsRow label="Sections" value={sectionCount === 1 ? "1 section" : `${sectionCount} sections`} onClick={() => setSectionsOpen(true)} />
          <PrintedSheetsRow
            tasks={home.tasks}
            shared={{ pages: home.sharedPages, save: home.saveSharedPage, rename: home.renameSharedPage }}
            onRenamePage={async (rows, name) => {
              for (const task of rows) await home.editTask(task, { page: name });
            }}
          />
        </div>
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

      {groupList.map(([category, list], i) => {
        const last = !isSearching && i === groupList.length - 1;
        const open = isSearching || sections.isOpen(`${scope}/${category}`);
        return (
          <section key={category} className="flex flex-col gap-1.5">
            {isSearching ? (
              <SectionHeader as="h4" className="px-3.5">
                {category}
              </SectionHeader>
            ) : (
              <CollapsibleHeader as="h4" label={category} count={list.length} open={open} onToggle={() => sections.toggle(`${scope}/${category}`)} />
            )}
            {(open || last) && (
              <ul className={GROUP_CLS}>
                {open && list.map(row)}
                {last && <SheetAddRow label="New task" onClick={() => setAdding(true)} />}
              </ul>
            )}
          </section>
        );
      })}
      {!isSearching && groupList.length === 0 && (
        <ul className={GROUP_CLS}>
          <SheetAddRow label="New task" onClick={() => setAdding(true)} />
        </ul>
      )}

      {hidden.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <SectionHeader as="h4" className="px-3.5">
            Hidden
          </SectionHeader>
          <ul className={GROUP_CLS}>
            {hidden.map(row)}
          </ul>
        </section>
      )}

      {(adding || editing) && (
        <TaskSheet
          key={editing?.id ?? "new"}
          task={adding ? null : editing}
          defaultShared={scope === "shared"}
          defaultCategory={adding ? (newCategory ?? "") : ""}
          categories={categories}
          pages={pages}
          sectionsOf={(page) => [...new Set(home.tasks.filter((t) => (t.page ?? "") === page).map((t) => t.section ?? "").filter(Boolean))].sort((a, b) => a.localeCompare(b))}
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
            setNewCategory(null);
            setEditingId(null);
          }}
        />
      )}
      {sectionsOpen && (
        <SectionsSheet
          tasks={home.tasks}
          onRename={async (from, to) => {
            for (const task of home.tasks.filter((t) => t.category === from)) await home.editTask(task, { category: to });
          }}
          onNew={(name) => {
            setSectionsOpen(false);
            setNewCategory(name);
            setAdding(true);
          }}
          onClose={() => setSectionsOpen(false)}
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
  defaultCategory = "",
  categories,
  pages,
  sectionsOf,
  canDelete,
  onSave,
  onToggleHidden,
  onDelete,
  onClose,
}: {
  task: HomeTask | null;
  defaultShared: boolean;
  defaultCategory?: string;
  categories: string[];
  pages: string[];
  sectionsOf: (page: string) => string[];
  canDelete: boolean;
  onSave: (input: NewHomeTask) => Promise<void>;
  onToggleHidden: () => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(task?.name ?? "");
  const [category, setCategory] = useState(task?.category ?? defaultCategory);
  const [shared, setShared] = useState(task?.shared ?? defaultShared);
  const [repeat, setRepeat] = useState<HomeRepeat>(task?.repeat ?? "daily");
  const [perPeriod, setPerPeriod] = useState(task?.perPeriod ?? 1);
  const [page, setPage] = useState(task?.page ?? "");
  const [section, setSection] = useState(task?.section ?? "");
  const [note, setNote] = useState(task?.note ?? "");
  const [days, setDays] = useState<number[]>(task?.days?.length ? task.days : ALL_DAYS);
  const [icon, setIcon] = useState<string | null>(task?.icon ?? null);
  const [printOnly, setPrintOnly] = useState(task?.printOnly ?? false);
  const daily = repeat === "daily" || repeat === "weekdays";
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
    void run(() =>
      onSave({
        name: name.trim(),
        category: category.trim(),
        shared,
        repeat,
        perPeriod,
        page: page.trim(),
        section: section.trim(),
        note: note.trim(),
        days: daily && days.length < 7 ? days : [],
        icon,
        printOnly,
      }),
    );
  }

  return (
    <FormShell
      title={task ? "Edit task" : "New task"}
      onSubmit={handleSubmit}
      onCancel={onClose}
      submitLabel={task ? "Done" : "Add"}
      submitDisabled={!name.trim() || busy || (daily && days.length === 0)}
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
        <FormGroup footer={printOnly ? "On the printed sheet only; not listed or counted in Home." : undefined}>
          <SwitchRow label="Count in Home" on={!printOnly} onChange={(on) => setPrintOnly(!on)} />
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
        <FormGroup title="Printed sheet" footer={page.trim() ? undefined : "Without a page it prints on its category's."}>
          <Field label="Page" plain>
            <ComboBox value={page} onChange={setPage} options={pages} placeholder={category.trim() || "Daily Home & Kitchen"} accent={HOME_ACCENT} />
          </Field>
          <Field label="Section" plain>
            <ComboBox value={section} onChange={setSection} options={sectionsOf(page.trim())} placeholder="None" accent={HOME_ACCENT} />
          </Field>
          <Field label="Note">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="by 10.30am" maxLength={80} className={ROW_TEXT_CLS} style={ROW_STYLE} />
          </Field>
          {daily && (
            <div className="flex min-h-11 items-center justify-between gap-1 px-3.5" role="group" aria-label="Days">
              {DAY_LETTERS.split("").map((letter, day) => {
                const on = days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setDays(on ? days.filter((d) => d !== day) : [...days, day].sort())}
                    aria-pressed={on}
                    aria-label={DAY_NAMES[day]}
                    className="hit-slop flex size-8 items-center justify-center rounded-full text-sm font-medium"
                    style={on ? { background: HOME_ACCENT, color: "var(--on-accent)" } : { color: "var(--text-secondary)" }}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          )}
        </FormGroup>
        <FormGroup title="Picture">
          <div className="px-3.5 py-3">
            <IconColorPicker icon={icon} color={null} onIconChange={(next) => setIcon(next)} onColorChange={() => {}} accent={HOME_ACCENT} defaultIcon="" colour={false} />
          </div>
          {icon && (
            <button type="button" onClick={() => setIcon(null)} className="flex min-h-11 w-full items-center px-3.5 text-sm" style={{ color: HOME_ACCENT }}>
              No picture
            </button>
          )}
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

const KIND_LABEL: Record<SheetPage["kind"], string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", seasonal: "Seasonal" };
const WRITE_IN = [0, 1, 2, 3, 4].map((n) => ({ value: String(n), label: n === 0 ? "None" : String(n) }));

/** A page's title, saved when the field is left, Return is pressed or the
 * sheet closes with it still focused (a swipe down never blurs it). */
function PageTitleInput({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const value = useRef(name);
  const save = useRef(onRename);
  useEffect(() => {
    save.current = onRename;
  });
  useEffect(
    () => () => {
      if (value.current.trim() && value.current.trim() !== name) save.current(value.current);
    },
    [name],
  );
  return (
    <input
      defaultValue={name}
      onChange={(e) => {
        value.current = e.target.value;
      }}
      onBlur={(e) => {
        const next = e.target.value.trim();
        if (!next) e.target.value = name;
        else if (next !== name) onRename(next);
        value.current = name;
      }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      maxLength={60}
      className={ROW_TEXT_CLS}
      style={ROW_STYLE}
    />
  );
}

/** The one Settings row for the printed sticker sheets; opens their settings. */
type RenamePage = (tasks: HomeTask[], name: string) => Promise<void>;

/** The household's settings for shared pages, and how to change them. */
interface SharedPages {
  pages: Record<string, SheetPageSettings>;
  save: (page: Pick<SheetPage, "kind" | "name">, next: SheetPageSettings) => Promise<void>;
  rename: (page: Pick<SheetPage, "kind" | "name">, name: string) => Promise<void>;
}

function PrintedSheetsRow({ tasks, shared, onRenamePage }: { tasks: HomeTask[]; shared: SharedPages; onRenamePage: RenamePage }) {
  const { prefs } = usePreferences();
  const [open, setOpen] = useState(false);
  const count = sheetPages(tasks, prefs.homeSheets?.pages).length;
  return (
    <>
      <SettingsRow label="Printed sheets" value={count === 1 ? "1 page" : `${count} pages`} onClick={() => setOpen(true)} />
      {open && <PrintedSheetsSheet tasks={tasks} shared={shared} onRenamePage={onRenamePage} onClose={() => setOpen(false)} />}
    </>
  );
}

/** A Settings row: name, current value and a chevron, opening its detail. */
function SettingsRow({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-1.5 text-left">
      <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
        {label}
      </span>
      <span className="shrink-0 text-sm" style={{ color: "var(--text-muted)" }}>
        {value}
      </span>
      <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
        <ChevronIcon dir="right" size={14} />
      </span>
    </button>
  );
}

/** The task categories (the sections on Log → Home and in Trends): rename one
 * on every task in it, or start a new one with its first task. */
function SectionsSheet({
  tasks,
  onRename,
  onNew,
  onClose,
}: {
  tasks: HomeTask[];
  onRename: (from: string, to: string) => Promise<void>;
  onNew: (name: string) => void;
  onClose: () => void;
}) {
  const counts = new Map<string, number>();
  for (const t of tasks) if (t.category && !t.archived) counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
  const names = [...counts.keys()].sort((a, b) => a.localeCompare(b));
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (editing !== null) {
    const isNew = editing === "";
    const next = name.trim();
    const merges = !isNew && next !== editing && names.includes(next);
    return (
      <FormShell
        title={isNew ? "New section" : "Rename section"}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!next || busy) return;
          if (isNew) return onNew(next);
          setBusy(true);
          setError(null);
          try {
            if (next !== editing) await onRename(editing, next);
            setEditing(null);
          } catch {
            setError("Couldn't rename every task. Try again.");
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setEditing(null)}
        submitLabel={isNew ? "Next" : "Done"}
        submitDisabled={!next || busy || (isNew && names.includes(next))}
        busy={busy}
        accent={HOME_ACCENT}
      >
        <FormGroup
          footer={
            error ??
            (isNew
              ? names.includes(next)
                ? "There's already a section with this name."
                : "Then add its first task."
              : merges
                ? `Its tasks join ${next}.`
                : `Renames it on ${counts.get(editing) === 1 ? "its task" : `all ${counts.get(editing)} tasks`}; their history stays.`)
          }
        >
          <Field label="Name">
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Kitchen" maxLength={60} className={ROW_TEXT_CLS} style={ROW_STYLE} />
          </Field>
        </FormGroup>
      </FormShell>
    );
  }

  return (
    <Sheet title="Sections" titleId="home-sections-title" onClose={onClose}>
      <ul className={GROUP_CLS}>
        {names.map((n) => (
          <li key={n}>
            <SettingsRow
              label={n}
              value={counts.get(n) === 1 ? "1 task" : `${counts.get(n)} tasks`}
              onClick={() => {
                setName(n);
                setEditing(n);
              }}
            />
          </li>
        ))}
        <SheetAddRow
          label="New section"
          onClick={() => {
            setName("");
            setEditing("");
          }}
        />
      </ul>
    </Sheet>
  );
}

/** Settings for the printed sticker sheets: when they started, whose bank
 * holidays to cross out, and each page's picture and write-in rows. A page
 * opens in place, with Back to the list. Changes save as they're made. */
function PrintedSheetsSheet({ tasks, shared, onRenamePage, onClose }: { tasks: HomeTask[]; shared: SharedPages; onRenamePage: RenamePage; onClose: () => void }) {
  const { prefs, update } = usePreferences();
  const sheets = prefs.homeSheets ?? {};
  const pages = sheetPages(tasks, sheets.pages, shared.pages);
  const [countries, setCountries] = useState<{ code: string; name: string }[] | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const page = pages.find((p) => p.key === openKey) ?? null;
  const withIcons = pages.some((p) => p.icon);

  useEffect(() => {
    let live = true;
    holidayCountries()
      .then((list) => live && setCountries(list))
      .catch(() => live && setCountries([]));
    return () => {
      live = false;
    };
  }, []);

  const countryOptions = [
    { value: "", label: "None" },
    ...(countries ?? []).map((c) => ({ value: c.code, label: c.name })),
    ...(sheets.country && !countries?.some((c) => c.code === sheets.country) ? [{ value: sheets.country, label: sheets.country }] : []),
  ];

  /** A shared page saves for the household, a personal one to your own preferences. */
  const [saveError, setSaveError] = useState(false);
  const savePage = (page: SheetPage, next: SheetPageSettings) => {
    if (!page.shared) {
      update({ homeSheets: { ...sheets, pages: { ...sheets.pages, [page.key]: { ...sheets.pages?.[page.key], ...next } } } });
      return;
    }
    setSaveError(false);
    shared.save(page, { icon: page.icon ?? undefined, writeIn: page.others || undefined, ...next }).catch(() => setSaveError(true));
  };

  /** Renames a page on every task printed on it, and carries its picture and write-in rows over. */
  const [renameError, setRenameError] = useState(false);
  const renamePage = async (from: SheetPage, name: string) => {
    const next = name.trim();
    if (!next || next === from.name) return;
    setRenameError(false);
    try {
      await onRenamePage(
        from.sections.flatMap((s) => s.rows),
        next,
      );
    } catch {
      setRenameError(true);
      return;
    }
    const key = `${from.kind}/${next}`;
    if (from.shared) {
      await shared.rename(from, next).catch(() => setSaveError(true));
    } else {
      const rest = { ...sheets.pages };
      delete rest[from.key];
      update({ homeSheets: { ...sheets, pages: { ...rest, [key]: { ...sheets.pages?.[from.key] } } } });
    }
    setOpenKey(key);
  };

  if (page) {
    return (
      <Sheet title={page.name} titleHidden titleId="home-sheet-page-title" onClose={onClose} back={{ label: "Printed sheets", onClick: () => setOpenKey(null) }}>
        <div className="flex flex-col gap-4">
          <FormGroup footer={renameError ? "Couldn't rename every task. Try again." : "The title printed at the top of the page."}>
            <Field label="Title">
              <PageTitleInput key={page.key} name={page.name} onRename={(name) => void renamePage(page, name)} />
            </Field>
          </FormGroup>
          <FormGroup footer={saveError ? "Couldn't save. Try again." : page.shared ? "Rows at the end of the page to write a task in. Shared with your partner." : "Rows at the end of the page to write a task in."}>
            <Field label="Write-in rows" inline>
              <RowMenu value={String(page.others)} options={WRITE_IN} onChange={(v) => savePage(page, { writeIn: Number(v) || undefined })} ariaLabel="Write-in rows" accent={HOME_ACCENT} />
            </Field>
          </FormGroup>
          <FormGroup title="Picture">
            <div className="px-3.5 py-3">
              <IconColorPicker icon={page.icon} color={null} onIconChange={(icon) => savePage(page, { icon: icon ?? undefined })} onColorChange={() => {}} accent={HOME_ACCENT} defaultIcon="" colour={false} />
            </div>
            {page.icon && (
              <button type="button" onClick={() => savePage(page, { icon: undefined })} className="flex min-h-11 w-full items-center px-3.5 text-sm" style={{ color: HOME_ACCENT }}>
                No picture
              </button>
            )}
          </FormGroup>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="Printed sheets" titleId="home-sheets-title" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <FormGroup footer="Weekly and yearly sheets count from this date.">
          <Field label="Started" inline>
            <DatePicker value={sheets.started ?? ""} onChange={(started) => update({ homeSheets: { ...sheets, started: started || undefined } })} title="Sheets started" ariaLabel="Sheets started" placeholder="Not set" />
          </Field>
          <Field label="Bank holidays" inline>
            <RowMenu value={sheets.country ?? ""} options={countryOptions} onChange={(country) => update({ homeSheets: { ...sheets, country: country || undefined } })} ariaLabel="Bank holidays" accent={HOME_ACCENT} />
          </Field>
        </FormGroup>
        {pages.length > 0 && (
          <section className="flex flex-col gap-1.5">
            <SectionHeader as="h4" className="px-3.5">
              Pages
            </SectionHeader>
            <ul className={withIcons ? `${GROUP_CLS} [--row-inset:2.75rem]` : GROUP_CLS}>
              {pages.map((p) => (
                <li key={p.key}>
                  <button type="button" onClick={() => setOpenKey(p.key)} className="flex min-h-11 w-full items-center gap-3 px-3.5 py-1.5 text-left">
                    {withIcons && (
                      <span className="flex w-4 shrink-0 justify-center" style={{ color: "var(--text-secondary)" }}>
                        {p.icon && <CustomIcon icon={p.icon} size={16} />}
                      </span>
                    )}
                    <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
                      {p.name}
                    </span>
                    <span className="shrink-0 text-sm" style={{ color: "var(--text-muted)" }}>
                      {KIND_LABEL[p.kind]}
                    </span>
                    <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                      <ChevronIcon dir="right" size={14} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}
