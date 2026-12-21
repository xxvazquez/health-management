"use client";

import { useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChevronIcon, CloseIcon, PlusIcon } from "@/components/ui/icons";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { useIsDesktop } from "@/components/doctors/MedicalSplit";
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
import { createPortal } from "react-dom";
import { useHomeTasks } from "@/lib/useHomeTasks";
import { usePreferences } from "@/lib/usePreferences";
import { CollapsibleHeader, SectionHeader } from "@/components/ui/ListSection";
import { useCollapsedSections } from "@/lib/useCollapsedSections";
import { IconColorPicker } from "@/components/ui/IconColorPicker";
import { ALL_DAYS, DAY_LETTERS, sheetPages, type SheetPage, type SheetPageSettings } from "@/lib/homeSheets";
import { holidayCountries } from "@/lib/holidays";
import { DatePicker } from "@/components/ui/DatePicker";
import { CustomIcon, defaultCategoryIcon } from "@/components/ui/customIcons";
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
  const [namesOpen, setNamesOpen] = useState(false);
  const desktop = useIsDesktop();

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

  // Inline under its own title on a phone; in the Names sheet on desktop, which titles it.
  const namesGroup = (
    <FormGroup title={desktop ? undefined : "Names"}>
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
  );

  const sheets = (
    <>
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
      {namesOpen && (
        <Sheet title="Names" titleId="home-names-title" onClose={() => setNamesOpen(false)}>
          {namesGroup}
        </Sheet>
      )}
    </>
  );

  if (desktop && !isSearching) {
    return (
      <CollapsibleManageCard title="Home" subtitle={`${home.tasks.filter((t) => !t.archived).length} tasks`} bare>
        <HomeOverview
          tasks={home.tasks}
          names={{ me: prefs.homeNames?.me || "You", partner: home.partner ? prefs.homeNames?.partner || "Partner" : null }}
          onOpenTask={setEditingId}
          onAdd={(shared) => {
            setScope(shared ? "shared" : "personal");
            setAdding(true);
          }}
          setup={
            <>
              <SetupLink label="Names" onClick={() => setNamesOpen(true)}>
                <PersonDot color="var(--home-me)" />
                {prefs.homeNames?.me || "You"}
                {home.partner && (
                  <>
                    <PersonDot color="var(--home-partner)" />
                    {prefs.homeNames?.partner || "Partner"}
                  </>
                )}
              </SetupLink>
              <PrintedSheetsRow
                link
                tasks={home.tasks}
                shared={{ pages: home.sharedPages, save: home.saveSharedPage, rename: home.renameSharedPage }}
                onRenamePage={async (rows, name) => {
                  for (const task of rows) await home.editTask(task, { page: name });
                }}
              />
              <SetupLink label="Sections" onClick={() => setSectionsOpen(true)}>
                {sectionCount}
              </SetupLink>
            </>
          }
        />
        {sheets}
      </CollapsibleManageCard>
    );
  }


  return (
    <CollapsibleManageCard title="Home" subtitle={`${home.tasks.filter((t) => !t.archived).length} tasks`} forceOpen={isSearching} bare>
      {!isSearching && namesGroup}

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

      {sheets}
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

/** Desktop Settings → Home: Shared and Personal side by side as open lists,
 * each section marked by its colour (the same one Trends → Home gives it)
 * and every task's week drawn beside its frequency. */
function HomeOverview({
  tasks,
  names,
  setup,
  onOpenTask,
  onAdd,
}: {
  tasks: HomeTask[];
  names: { me: string; partner: string | null };
  setup: ReactNode;
  onOpenTask: (id: string) => void;
  onAdd: (shared: boolean) => void;
}) {
  // A view of the list, not a setting: never stored.
  const [filter, setFilter] = useState<ReadonlySet<Frequency>>(new Set());
  const active = tasks.filter((t) => !t.archived);
  const toggle = (f: Frequency) =>
    setFilter((current) => {
      const next = new Set(current);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });
  const { titleTools } = useContext(ManageNavContext);
  const frequencyFilter = (
    <div role="group" aria-label="Show tasks by frequency" className="flex items-center gap-1">
      {FREQUENCIES.map(([f, label]) => {
        const on = filter.has(f);
        return (
          <button
            key={f}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(f)}
            className={`flex h-8 items-center gap-1.5 rounded-control px-2.5 text-sm font-medium ${on ? "" : "control-surface"}`}
            style={on ? { background: HOME_ACCENT, color: "var(--on-accent)" } : { color: "var(--text-primary)" }}
          >
            {label}
            <span className="tabular-nums" style={{ color: on ? "var(--on-accent)" : "var(--text-muted)", opacity: on ? 0.85 : 1 }}>
              {active.filter((t) => frequencyOf(t) === f).length}
            </span>
          </button>
        );
      })}
      {/* Kept in place while hidden, so turning a filter on never shifts the row. */}
      <button
        type="button"
        onClick={() => setFilter(new Set())}
        aria-hidden={filter.size === 0}
        tabIndex={filter.size === 0 ? -1 : undefined}
        className={`flex h-8 items-center gap-1 px-2 text-sm font-medium ${filter.size === 0 ? "invisible" : ""}`}
        style={{ color: HOME_ACCENT }}
      >
        <CloseIcon size={12} />
        Clear
      </button>
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      {titleTools && createPortal(frequencyFilter, titleTools)}
      <div className="flex items-center gap-x-5">
        <div className="flex min-w-0 flex-1">
          <div className="flex flex-wrap gap-0.5 rounded-menu p-[3px]" style={{ background: "var(--segment-track)" }}>
            {setup}
          </div>
        </div>
        <PrimaryAction label="New task" accent={HOME_ACCENT} onClick={() => onAdd(true)} />
      </div>
      {/* Two sheets on a shared row grid: both task lists start on the same line. */}
      <BackToTop />
      <div className="grid items-start gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(22rem, 1fr))" }}>
        <ScopeSheet shared tasks={tasks.filter((t) => t.shared)} filter={filter} names={names} onOpenTask={onOpenTask} onAdd={() => onAdd(true)} />
        <ScopeSheet shared={false} tasks={tasks.filter((t) => !t.shared)} filter={filter} names={names} onOpenTask={onOpenTask} onAdd={() => onAdd(false)} />
      </div>
    </div>
  );
}

type Frequency = "daily" | "weekly" | "monthly" | "less";
const FREQUENCIES: [Frequency, string][] = [
  ["daily", "Daily"],
  ["weekly", "Weekly"],
  ["monthly", "Monthly"],
  ["less", "Less often"],
];

/** The filter a task falls under; print-only tasks aren't counted, so none. */
function frequencyOf(task: HomeTask): Frequency | null {
  if (task.printOnly) return null;
  if (task.repeat === "daily" || task.repeat === "weekdays") return "daily";
  if (task.repeat === "weekly" || task.repeat === "monthly") return task.repeat;
  return "less";
}

function ScopeSheet({
  shared,
  tasks,
  filter,
  names,
  onOpenTask,
  onAdd,
}: {
  shared: boolean;
  tasks: HomeTask[];
  filter: ReadonlySet<Frequency>;
  names: { me: string; partner: string | null };
  onOpenTask: (id: string) => void;
  onAdd: () => void;
}) {
  const [hiddenOpen, setHiddenOpen] = useState(false);
  // Sections picked in the legend; none picked shows them all.
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  // Each section keeps the colour Trends → Home gives it: its place in this list's order.
  const order = [...new Set([...tasks].sort((a, b) => a.sortOrder - b.sortOrder).map((t) => t.category || "Other"))];
  const filtering = filter.size > 0;
  const shown = filtering ? tasks.filter((t) => { const f = frequencyOf(t); return f !== null && filter.has(f); }) : tasks;
  const visible = shown.filter((t) => !t.archived);
  const sections = order
    .map((category, index) => ({ category, index, list: visible.filter((t) => (t.category || "Other") === category), color: sectionColor(index) }))
    .filter((s) => s.list.length > 0);
  const picking = sections.some((s) => picked.has(s.category));
  const listed = picking ? sections.filter((s) => picked.has(s.category)) : sections;
  const pick = (category: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  const hidden = shown.filter((t) => t.archived);
  const printLeftOut = filtering ? tasks.filter((t) => !t.archived && t.printOnly).length : 0;
  const scope = shared ? "shared" : "personal";
  const title = shared ? "Shared" : "Personal";
  // The frequency column is only as wide as this list's longest label needs, so names keep the room.
  const labelWidth = tasks.some((t) => rhythmLabel(t).length > 13) ? "7.5rem" : "5.5rem";
  return (
    // Header and list are each half of one sheet, so the shorter list ends where its tasks do.
    <section aria-label={title} className="row-span-2 grid min-w-0" style={{ gridTemplateRows: "subgrid", rowGap: 0 }}>
      <div className="rounded-t-[var(--radius-xl)] border px-4 pt-4 pb-2.5" style={SHEET_STYLE}>
        <div className="flex items-center gap-3">
          <span className="flex" aria-hidden="true">
            <Initial name={names.me} color="var(--home-me)" />
            {shared && names.partner && <Initial name={names.partner} color="var(--home-partner-ink)" overlap />}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-ink">{title}</h3>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {shared ? (names.partner ? `${names.me} and ${names.partner}` : "With your partner") : `Only ${names.me === "You" ? "you" : names.me}`}
            </p>
          </div>
          <p className="text-right text-xs" style={{ color: "var(--text-muted)" }}>
            <span className="block text-base font-semibold text-ink tabular-nums">{listed.reduce((n, s) => n + s.list.length, 0)}</span>
            tasks
          </p>
        </div>
        {sections.length > 0 && (
          <>
            <div className="mt-3.5 mb-2 flex h-1.5 gap-[3px]" aria-hidden="true">
              {sections.map((s) => (
                <span key={s.category} className="rounded-[2px]" style={{ flex: s.list.length, background: s.color.fill, opacity: picking && !picked.has(s.category) ? 0.35 : 1 }} />
              ))}
            </div>
            <div role="group" aria-label={`Show ${scope} sections`} className="-mx-1.5 grid gap-x-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(9.5rem, 1fr))" }}>
              {sections.map((s) => {
                const on = picked.has(s.category);
                const dim = picking && !on;
                return (
                  <button
                    key={s.category}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pick(s.category)}
                    className="flex min-h-8 min-w-0 items-center gap-2 rounded-lg px-1.5 py-1 text-left text-sm hover:bg-[color-mix(in_oklab,var(--text-primary)_5%,transparent)]"
                    style={on ? { background: `color-mix(in oklab, ${s.color.fill} 28%, transparent)` } : undefined}
                  >
                    <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color.fill, opacity: dim ? 0.4 : 1 }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 leading-tight font-medium" style={{ color: dim ? "var(--text-muted)" : "var(--text-primary)" }}>
                      {s.category}
                    </span>
                    <span className="shrink-0 text-right tabular-nums" style={{ color: "var(--text-muted)" }}>
                      {s.list.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
      <div className="flex min-w-0 flex-col self-start overflow-hidden rounded-b-[var(--radius-xl)] border border-t-0" style={SHEET_STYLE}>
        {listed.map((s, i) => (
          <TaskSection key={s.category} id={`home-${scope}-${s.index}`} category={s.category} tasks={s.list} color={s.color} labelWidth={labelWidth} onOpenTask={onOpenTask} first={i === 0} />
        ))}
        {filtering && sections.length === 0 && (
          <p className="px-4 py-4 text-sm" style={{ color: "var(--text-secondary)" }}>
            No {scope} tasks match.
          </p>
        )}
        {printLeftOut > 0 && (
          <p className="flex items-center gap-2 border-t px-4 py-2.5 text-sm" style={{ borderColor: "var(--border-hairline)", color: "var(--text-secondary)", background: "color-mix(in oklab, var(--text-muted) 6%, var(--surface-1))" }}>
            <span className="shrink-0" style={{ color: "var(--text-muted)" }} aria-hidden="true">
              <CustomIcon icon="lucide:printer" size={14} />
            </span>
            {printLeftOut === 1 ? "1 print-only task is" : `${printLeftOut} print-only tasks are`} left out: they aren’t counted, so they have no frequency.
          </p>
        )}
        {hidden.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setHiddenOpen((open) => !open)}
              aria-expanded={hiddenOpen}
              className="flex min-h-11 items-center gap-2.5 border-t px-4 text-sm"
              style={{ borderColor: "var(--border-hairline)", color: "var(--text-secondary)" }}
            >
              <span className="flex size-6 items-center justify-center rounded-md" style={{ background: "var(--segment-track)" }} aria-hidden="true">
                <CustomIcon icon="lucide:eye-off" size={13} />
              </span>
              Hidden
              <span className="ml-auto tabular-nums" style={{ color: "var(--text-muted)" }}>
                {hidden.length}
              </span>
              <ChevronIcon dir={hiddenOpen ? "down" : "right"} size={13} />
            </button>
            {hiddenOpen && <TaskRows tasks={hidden} color={{ fill: "var(--gridline)", ink: "var(--text-muted)" }} labelWidth={labelWidth} onOpenTask={onOpenTask} />}
          </>
        )}
        <button type="button" onClick={onAdd} className="flex min-h-11 items-center gap-2 border-t px-4 text-sm font-medium" style={{ borderColor: "var(--border-hairline)", color: HOME_ACCENT }}>
          <PlusIcon size={14} />
          New {shared ? "shared" : "personal"} task
        </button>
      </div>
    </section>
  );
}

/** A raised ↑ in the corner once the page is scrolled well down. */
function BackToTop() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const update = () => setShown(window.scrollY > window.innerHeight);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <button
      type="button"
      aria-label="Back to top"
      aria-hidden={!shown}
      tabIndex={shown ? undefined : -1}
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className={`control-surface fixed right-6 bottom-6 z-30 flex size-10 items-center justify-center rounded-control transition-opacity ${shown ? "opacity-100" : "pointer-events-none opacity-0"}`}
      style={{ color: HOME_ACCENT }}
    >
      <ChevronIcon dir="up" size={16} />
    </button>
  );
}

const SHEET_STYLE = { background: "var(--surface-1)", borderColor: "var(--border-hairline)" };

function sectionColor(index: number): { fill: string; ink: string } {
  const n = (index % 8) + 1;
  return { fill: `var(--home-routine-${n})`, ink: `var(--home-routine-${n}-ink)` };
}

/** How a section's tasks are spread over their repeats, in a few words. */
function repeatMix(tasks: HomeTask[]): string {
  const words: [string, (t: HomeTask) => boolean][] = [
    ["daily", (t) => !t.printOnly && t.repeat === "daily"],
    ["on weekdays", (t) => !t.printOnly && t.repeat === "weekdays"],
    ["weekly", (t) => !t.printOnly && t.repeat === "weekly"],
    ["monthly", (t) => !t.printOnly && t.repeat === "monthly"],
    ["quarterly", (t) => !t.printOnly && t.repeat === "quarterly"],
    ["twice a year", (t) => !t.printOnly && t.repeat === "twice-yearly"],
    ["print only", (t) => t.printOnly === true],
  ];
  return words
    .map(([word, match]) => [word, tasks.filter(match).length] as const)
    .filter(([, n]) => n > 0)
    .map(([word, n]) => `${n} ${word}`)
    .join(" · ");
}

function TaskSection({
  id,
  category,
  tasks,
  color,
  labelWidth,
  onOpenTask,
  first,
}: {
  id: string;
  category: string;
  tasks: HomeTask[];
  color: { fill: string; ink: string };
  labelWidth: string;
  onOpenTask: (id: string) => void;
  first: boolean;
}) {
  return (
    <div id={id} className="relative scroll-mt-4">
      <h4
        className={`flex min-h-14 items-center gap-3 px-4 py-2 ${first ? "" : "border-t"}`}
        style={{ background: `color-mix(in oklab, ${color.ink} 9%, var(--surface-1))`, borderColor: "var(--border-hairline)" }}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px]" style={{ background: `color-mix(in oklab, ${color.fill} 45%, var(--surface-1))`, color: color.ink }} aria-hidden="true">
          <CustomIcon icon={defaultCategoryIcon("home", category)} size={16} />
        </span>
        <span className="min-w-0 flex-1 text-base font-semibold text-ink">{category}</span>
        <span className="hidden text-xs font-medium whitespace-nowrap sm:inline" style={{ color: color.ink }}>
          {repeatMix(tasks)}
        </span>
        <span className="min-w-6 text-right text-sm font-semibold text-ink tabular-nums">{tasks.length}</span>
      </h4>
      <span aria-hidden="true" className="absolute top-16 bottom-3 left-[30px] w-[3px] rounded-full" style={{ background: `color-mix(in oklab, ${color.fill} 60%, var(--surface-1))` }} />
      <TaskRows tasks={tasks} color={color} labelWidth={labelWidth} onOpenTask={onOpenTask} />
    </div>
  );
}

function TaskRows({ tasks, color, labelWidth, onOpenTask }: { tasks: HomeTask[]; color: { fill: string; ink: string }; labelWidth: string; onOpenTask: (id: string) => void }) {
  return (
    <ul className="pb-2">
      {tasks.map((task, i) => (
        <li key={task.id} className="relative">
          {i > 0 && <span aria-hidden="true" className="absolute top-0 right-4 left-14 h-px" style={{ background: "var(--border-hairline)" }} />}
          <button
            type="button"
            onClick={() => onOpenTask(task.id)}
            className="group grid min-h-10 w-full items-center gap-x-3 pr-4 pl-14 text-left text-sm hover:bg-[color-mix(in_oklab,var(--text-primary)_3.5%,transparent)]"
            style={{ gridTemplateColumns: `minmax(0, 1fr) auto ${labelWidth}` }}
          >
            <span className="min-w-0 py-2" style={{ color: task.printOnly || task.archived ? "var(--text-secondary)" : "var(--text-primary)", fontWeight: task.printOnly || task.archived ? 400 : 500 }}>
              {task.name}
            </span>
            <RepeatRhythm task={task} color={color.fill} />
            <span className="text-right text-xs whitespace-nowrap" style={{ color: "var(--text-secondary)" }}>
              {rhythmLabel(task)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIMES = (n: number) => (n === 1 ? "Once" : n === 2 ? "Twice" : `${n} times`);

/** The weekdays a daily or weekday task is on, Monday first. */
function onDays(task: HomeTask): number[] {
  if (task.repeat === "weekdays") return [0, 1, 2, 3, 4];
  return task.days?.length ? [...task.days].sort((a, b) => a - b) : ALL_DAYS;
}

/** A task's rhythm on one calendar, all the same width: seven positions are a
 * week, twelve a year. A filled position is a day (or month) it's on; a count
 * across a tinted track is how many times in that week, quarter or half-year,
 * on any day of it — those repeats are counted per calendar period, never on a
 * set date. Its words are spelled out on hover. */
function RepeatRhythm({ task, color }: { task: HomeTask; color: string }) {
  if (task.printOnly)
    return (
      <span className="flex w-[88px] items-center" style={{ color: "var(--text-muted)" }} aria-hidden="true">
        <CustomIcon icon="lucide:printer" size={14} />
      </span>
    );
  const off = "color-mix(in oklab, var(--text-muted) 20%, transparent)";
  const track = `color-mix(in oklab, ${color} 28%, var(--surface-1))`;
  const times = Math.min(task.perPeriod, 3);
  let marks: ReactNode;
  let tip: string;
  if (task.repeat === "daily" || task.repeat === "weekdays") {
    const days = onDays(task);
    tip = `${task.perPeriod > 1 ? `${TIMES(task.perPeriod)} · ` : ""}${days.length === 7 ? "Every day" : task.repeat === "weekdays" ? "Mon–Fri" : days.map((d) => DAY_SHORT[d]).join(" · ")}`;
    marks = ALL_DAYS.map((d) => (
      <span key={d} className="flex w-2.5 flex-col gap-0.5">
        {days.includes(d) ? (
          Array.from({ length: times }, (_, k) => <span key={k} className="rounded-[2px]" style={{ height: (10 - 2 * (times - 1)) / times, background: color }} />)
        ) : (
          <span className="h-2.5 rounded-[2px]" style={{ background: off }} />
        )}
      </span>
    ));
  } else if (task.repeat === "weekly") {
    tip = `${TIMES(task.perPeriod)} in any week`;
    marks = <Span cells={7} count={task.perPeriod} track={track} />;
  } else if (task.repeat === "monthly") {
    tip = `${TIMES(task.perPeriod)} in every month`;
    marks = Array.from({ length: 12 }, (_, m) => <span key={m} className="h-3 w-[5px] rounded-[2px]" style={{ background: color }} />);
  } else {
    const quarters = task.repeat === "quarterly";
    tip = quarters ? `${TIMES(task.perPeriod)} in each of Jan–Mar, Apr–Jun, Jul–Sep, Oct–Dec` : `${TIMES(task.perPeriod)} in Jan–Jun and in Jul–Dec`;
    marks = (
      <span className="flex w-full gap-1.5">
        {Array.from({ length: quarters ? 4 : 2 }, (_, k) => (
          <Span key={k} cells={quarters ? 3 : 6} track={track} />
        ))}
      </span>
    );
  }
  return (
    <span className="relative flex w-[88px] items-center justify-between" aria-hidden="true">
      {marks}
      <span
        className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-10 -translate-x-1/2 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        style={{ background: "var(--text-primary)", color: "var(--surface-1)" }}
      >
        {tip}
      </span>
    </span>
  );
}

/** A stretch of the calendar (a week, a quarter, a half-year) done on any
 * day of it: one tinted track with its positions marked and, for a week, the
 * count centred across it. */
function Span({ cells, count, track }: { cells: number; count?: number; track: string }) {
  return (
    <span className="relative block h-4 min-w-0 flex-1 rounded-[4px]" style={{ background: track }}>
      {Array.from({ length: cells - 1 }, (_, k) => (
        <span key={k} className="absolute inset-y-0 w-0.5 -translate-x-1/2" style={{ left: `${((k + 1) * 100) / cells}%`, background: "var(--surface-1)" }} />
      ))}
      {count !== undefined && <span className="absolute inset-0 flex items-center justify-center text-xs leading-none font-semibold text-ink">{count}×</span>}
    </span>
  );
}

/** The repeat in words; a daily task on chosen weekdays names them. */
function rhythmLabel(task: HomeTask): string {
  if (task.printOnly) return "Print only";
  if (task.repeat === "daily" && task.days?.length && task.days.length < 7) {
    const days = onDays(task).map((d) => DAY_SHORT[d]).join(", ");
    return task.perPeriod > 1 ? `${TIMES(task.perPeriod)} on ${days}` : days;
  }
  return repeatLabel(task);
}

function Initial({ name, color, overlap = false }: { name: string; color: string; overlap?: boolean }) {
  return (
    <span
      className={`flex size-8 items-center justify-center rounded-full text-[13px] font-semibold ${overlap ? "-ml-2" : ""}`}
      style={{ background: color, color: "var(--on-accent)", boxShadow: "0 0 0 2.5px var(--surface-1)" }}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function PersonDot({ color }: { color: string }) {
  return <span className="ml-1 inline-block size-[7px] shrink-0 rounded-full first:ml-0" style={{ background: color }} aria-hidden="true" />;
}

/** One setting in the configuration bar above the sheets: its name, its value, a chevron. */
function SetupLink({ label, children, onClick }: { label: string; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[34px] items-center gap-1.5 rounded-[9px] px-2.5 text-sm whitespace-nowrap hover:bg-[var(--surface-1)]"
      style={{ color: "var(--text-muted)" }}
    >
      {label}
      <span className="flex items-center gap-1 font-medium" style={{ color: "var(--text-primary)" }}>
        {children}
      </span>
      <ChevronIcon dir="right" size={12} />
    </button>
  );
}

function PrintedSheetsRow({ tasks, shared, onRenamePage, link = false }: { tasks: HomeTask[]; shared: SharedPages; onRenamePage: RenamePage; link?: boolean }) {
  const { prefs } = usePreferences();
  const [open, setOpen] = useState(false);
  const count = sheetPages(tasks, prefs.homeSheets?.pages).length;
  const value = count === 1 ? "1 page" : `${count} pages`;
  return (
    <>
      {link ? (
        <SetupLink label="Printed sheets" onClick={() => setOpen(true)}>
          {value}
        </SetupLink>
      ) : (
        <SettingsRow label="Printed sheets" value={value} onClick={() => setOpen(true)} />
      )}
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
