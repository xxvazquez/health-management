# Design system

Lauva aims to look like a native **iOS 27** app while still working as a normal desktop website. Everything below lives in `src/app/globals.css` and `src/components/ui/`.

![Lauva brand palette](palette.svg)

---

## Colour

- **Tokens only.** Style with `var(--…)`, never hex literals
- `--brand-*` is the true Lauva palette (logo, large fills)
- The other tokens are deepened versions tuned for readable text and charts
- `--ui-accent` is the default interactive tint; each Log domain has its own `--series-*` colour (Workout is the one warm hue, `--series-activity`, as Apple Health colours activity)
- Each top-level area's accent comes from `AREA_ACCENT` (`components/navLabels.ts`: Agenda berry, Messages magenta, Health and Settings `--ui-accent`); Log sections and Trends dashboards use `TYPE_ACCENT` and the constants in `components/log/logSections.ts`. Never re-declare an accent locally
- Text and surface tokens are also Tailwind colours: `text-ink`, `text-ink-secondary`, `text-ink-muted`, `bg-surface`, `border-hairline` — use them in new code instead of an inline `style={{ color }}`
- `--text-muted` clears 4.5:1 on the page, cards and raised controls in every palette. Re-measure after changing any ground colour; never lighten it
- A user's own picked colour (`#rrggbb`) renders as picked, except in dark mode where one darker than `--custom-color-min-l` (oklch lightness 0.6) is lifted to it, hue kept (`customColorValue`)

### Themes

| | |
|---|---|
| Modes | Light / Dark / System, in Settings → Appearance (`src/lib/theme.ts`) |
| Palettes | Light: L1, L3 (default), L4, L5 · Dark: D1 (default), D2, D4 |
| Dark mode | A token-only override under `:root[data-theme="dark"]`; muted, never neon |
| Sync | The choice lives in the account's `user_preferences.prefs.appearance`, so every device follows it; localStorage caches it per device |
| First paint | A script in `layout.tsx` sets `data-theme` from that cache before render; `ThemeManager` applies the synced choice and follows the OS live |

---

## Type

One sans-serif family: SF Pro on Apple devices, Inter elsewhere (`--font-app`).

| Size | Use |
|---|---|
| 12px | Captions, section headers (uppercase, semibold) |
| 14px | Body, rows, chips, controls |
| 16px semibold | Sheet and form titles, alert buttons |
| 24px semibold | Page titles |

- Weights: 400, 500, 600 only. Never 700
- Inputs are 16px on phones so iOS doesn't zoom in
- Long text wraps, never overflows: `body` sets `text-wrap: pretty` + `overflow-wrap: break-word`, headings `balance`, text fields plain `wrap` (so typed lines never re-flow). Truncate only where a second line would break a fixed-height row

---

## Shape and surfaces

| Element | Radius | Surface |
|---|---|---|
| Toolbar controls, buttons, chips | 10px (`rounded-control`) | `.control-surface`: white, defined edge (`--control-edge`, 16% of the text colour), faint shadow |
| Cards, grouped lists | 16px (`rounded-xl`) | `.grouped-card`: white with a hairline border, no shadow (`Card` is the lifted dashboard variant) |
| Popover menus | 12px (`rounded-menu`) | `.menu-surface`: white, the same defined edge, deeper shadow |
| Sheets | 20px (`rounded-sheet`) | Grey plane; floats 8px in from the edges on phones |
| Alerts | 20px (`rounded-sheet`) | `.menu-surface` |

- Radii are `@theme` tokens in `globals.css`; never a literal `rounded-[10px]`. Chart marks keep their own small radii
- No full "pill" buttons. Controls and buttons stay at 10px
- No grey filled boxes for search or controls
- Pinned bars (sheet headers, the Trends switcher, the Journal editor's Save bar) are solid and show a hairline only while content scrolls under them (`useScrollEdge`, `lib/useScrollEdge.ts`)

---

## Page titles

Every page's large title is `PageTitle` (`ui/PageHeading.tsx`, 24px semibold). `PageHeading` wraps it with the actions and menu button for a normal page; `DrillDownHeader` for a phone detail screen; a page with its own header row (Log) places `PageTitle` directly. Never a hand-styled `<h1>`.

## Page width

`ContentContainer` caps each page's width by type (Agenda 720px, Help 3xl, Messages and Notes 5xl, Log, Trends and Settings 6xl, everything else 4xl) but never centres it: every page starts at the same left edge beside the sidebar, so the title doesn't shift when switching pages. It is the only place a page's outer width is set; a page never wraps itself in its own `max-w-*`. Narrower columns inside a page are content measures, not page widths: Trends dashboards cap individual charts, and single forms (partner link, password reset) stay form-width.

**Desktop list/detail.** From `lg` (`useIsDesktop`), Health's tabs, Settings, Messages and Notes' Journal show their list beside the open item instead of one screen at a time. Settings: `SettingsRail` (`components/manage/SettingsRail.tsx`) beside the content, then one title row — the breadcrumb title "Settings › Section" (a sub-section's parent is a link back to it) and search on the right. The rail is an icon column of section tiles (the open one filled, names as hover/focus tips) that its sidebar button expands to `SidebarItem` rows under group headers; expanded or not is in-memory UI state, the same across sections for the session. Expanded, it sits in the layout from 1360px and opens as a drawer below that (closes on a pick, a click outside or Esc). The main sidebar's collapse control is a sidebar icon in its own header, beside the logo. Sections keep a `max-w-3xl` reading measure; Home spreads across the width. Messages keeps "Messages", its tabs and the conversation list (a full-height card, `NoteThreadList flush`) in a 20rem column and opens a conversation in a full-height `.grouped-card` panel beside it (`NoteThreadView pane`: no Back, bubbles scroll inside, incoming bubbles grey and borderless via `--bubble-in`/`--bubble-in-edge`); Journal follows the same split: "Notes" with its +, the board tabs (20rem on every board from `lg`, so they never resize when switching), search and the entries (`NoteList flush`, the open one tinted) in the 20rem column, the entry or its editor in the panel under a centred 16px title bar (`JournalEntryView`/`JournalEntryForm pane`; Cancel and Save in the bar while editing, fields on the grouped background), "No entry selected" before one is chosen. Both splits size themselves with `useFillWindow` (`lib/useFillWindow.ts`): the split fills the window and the footer is hidden, so the page itself never scrolls.

**Intentional exception — reading columns.** Settings on a phone (`/manage`), its nutrition evidence page and the visit summary (`/medical/summary`) cap their own content at `max-w-2xl` inside the page, while the footer keeps the full page width. Don't move that cap into `ContentContainer`: it would narrow the footer and shift its centred logo.

## Components

### Navigation and switching

| Need | Use |
|---|---|
| Page-level view switch | `SegmentedTabs`: equal segments when they fit, overflow goes into "More" |
| Section or category switch | `TabRail` (underlined text tabs) |
| Two-way mode / chart window | `Segmented` |
| Rolling date window | `DateRangeFilter` (one popover, never a row of range pills; a preset longer than the data is hidden, since it would repeat "All time"; `unit="month"` for data counted by month, with month presets and a From/To month picker) |
| Measurement chart period | `TrendCard`: 6M / 1Y / 2Y / 5Y / All, paged with ‹ › or a swipe |

### Controls

- **`CONTROL_CLS` / `CONTROL_STYLE`** (`ui/Chip.tsx`): search, menus, date stepper, Filter. 36px tall
- **Menus** show their value in the tint with an up/down chevron (`UpDownChevronIcon`)
- **`Chip`**: every selectable option. 32px, white at rest, tinted when on
- **`Button`**: `primary`, `tinted`, `outline`, `quiet`; sizes `xs` (inline action), `sm` (toolbar), `md` (dialog submit), `lg` (standalone call to action). Inline actions are plain tinted text, never a dotted underline

### Forms

- **`FormShell`** opens every add/edit form as a `Sheet` over the page it came from (Cancel left, title centred, Add/Done right; bottom sheet on phones, centred 448px panel on desktop) and holds **`FormGroup`** cards of **`Field`** rows. Delete on an edit sits in a red row at the end of the sheet
- **`SwitchRow`** for toggles
- **`AutoGrowTextarea`** for every multi-line field: it grows with the text and never scrolls inside itself, so a long note scrolls with its sheet or page; typing at the end keeps the caret line in view. It measures an off-screen copy, so the field never collapses while you type. Only a pinned bar (the Messages reply) caps it with `maxRows`
- **Loading:** `ui/Skeleton.tsx` — `PageSkeleton` for a whole page, `ListSkeleton` for a list or card inside one; never the word "Loading…" (a busy button may say it)
- **On-screen keyboard:** `SoftKeyboardFlag` (root layout) sets `html[data-keyboard]` while a text field is focused on a touch device and the keyboard is actually up; the tab bar and footer hide meanwhile. Read it in a component with `useSoftKeyboardOpen()` (`lib/useSoftKeyboard.ts`), never from viewport size alone — iOS 26 can shift the page up for the keyboard instead of covering it
- **`RowMenu`** (`ui/RowMenu.tsx`) for a pick-one row: the value in the accent with an up/down chevron, the native picker laid invisibly over a 44px tap area. Never a bare `<select>` in a form row
- **`MenuSelect`** (same file) for a pick-one menu outside a form row — a toolbar menu (pass `CONTROL_CLS`), a unit beside a field, an "Add …" row (`placeholder`): its content and chevron with the native picker laid invisibly over it, above any `.hit-slop` overlay. Never hand-roll the invisible `<select>`
- **Explanations hide behind an ⓘ** (`InfoButton`): `CardTitle`'s `subtitle` and `FormGroup`'s `info` show it beside the heading. Keep the text to what isn't obvious from the controls
- **Numbers are picked, not typed.** In forms, a row shows the value on the right, and tapping it opens an iOS wheel under the row: `NumberWheel` (one column over a list of values), `KgWheels` (whole kg + quarter kg). `NumberStepper` (a raised −/+ capsule) is for quick inline adjustments
- **Summary rows open sheets:** a list of things to configure shows one row each (title, muted detail, value, chevron), and the detail is edited in a `Sheet`, not inline
- **Adding to a list** is its last row (`AddRow` in `components/manage/ManageSection.tsx`): a borderless field with the action on the right, hidden while searching. A record with more than a name (a doctor, a product, a lab marker) uses `SheetAddRow` instead, which opens its `FormShell` sheet; tapping an existing row opens the same sheet to edit. A Settings list's footer is one short line
- **Reorderable lists:** any list the user arranges has a ≡ grip at the row's end (`ReorderGrip` + `useManageOrder` in `components/manage/Reorder.tsx`, on `useDragReorder`). Drag it, or focus it and use the arrow keys. The order is saved account-wide (`usePreferences`) and applied in the data hook, so every screen showing the list follows it. Grips hide while a search filters the list
- **Formatted notes in a form** use `MarkdownField` with a `label`: a normal row in the card, with the formatting bar appearing under it only while you're writing
- **No boxed inputs**, never grey-filled
- **Dates and times:** `DatePicker`, `TimePicker`, `DateTimePicker`, `MonthPicker`. Never a native date input
- **Picker presentation:** a bottom `Sheet` on phones; from `sm` up a popover portalled to `<body>` and placed beside its trigger (`popoverPosition`), so a form sheet's scroll area never clips it

### Dialogs

- **`PrimaryAction`:** the one create control, a raised "+" in the section accent (labelled for screen readers and the hover tooltip): round beside the title row's menu button, 10px beside a search/sort row
- **`AddMenu`:** the "+" for a section with more than one kind of thing to create (Agenda, Visits, Results) opens an iOS pull-down menu, not an inline picker card
- **Drill-down screens:** an in-page detail that replaces its list calls `useDrillDown(open, close, tabHref)` (`lib/useDrillDown.ts`). It pushes a history entry tagged with its own token (`drillDowns` in the history state) so Back and the edge swipe return to the list, one level at a time when drill-downs are nested (Health → Results → a marker), and closes when its tab-bar item is tapped again (`NAV_RESELECT_EVENT`)
- **`DrillDownHeader`** (`ui/DrillDownHeader.tsx`): a phone detail screen's header — "‹ Back", its actions and the menu button on one row, then its own 24px title. The page hides its own title and tabs while it shows (`useReportDrillDown`); Health's section screens (Visits, Results, Vitals, Doctors, opened from its overview) and its marker, doctor and note screens use it, matching a Log section
- **`Sheet`:** every modal. A bottom sheet on phones (swipe down to close), centred from `sm`. Its header stays pinned while the body scrolls, and on a phone it shrinks to the space above the on-screen keyboard. Pass `form` for a create/edit/send form: the header becomes Cancel · title · action (Add, Done, Send) and there's no button at the bottom; the action is disabled while `busy`, and once something's been typed, chosen from a menu, picked in a date/time picker (the pickers send the same `input` event a field does) or tapped on a control that holds a value — a switch, chip, segment, swatch or star (`aria-pressed`/`aria-checked`) or a stepper (`data-edits`) — every way out asks "Discard changes?" (Keep Editing / Discard) — search fields (`data-search-field`) don't count. Pass `back` for a screen pushed inside the sheet: the header becomes ‹ label · title · close. Pass `actions` to put text actions (Edit) beside the close button on a read-only sheet. **`PickerList`** is that screen for choosing from a long list (search on top, A–Z groups, a tick on chosen rows; tap again to untick) — use it instead of a type-ahead when picking several things
- **`GuideRow` / `CopyRow` / `Step` / `FieldRow`** (`ui/ShortcutSetup.tsx`): iOS Shortcut setup (Settings → Workout → Apple Health, Wishlist → Add from your phone). A `GuideRow` opens a `Sheet` with a Copy group (label + value + Copy), numbered steps with one action each and a tinted number badge, and the JSON fields as name + value rows; Wishlist shows the same groups on its own screen
- **`ShareRow`:** a "Share …" accent row in a record's sheet, above Delete. Opens the system share sheet (`shareOrCopy` in `lib/share.ts`); where there is none it copies and reads "Copied ✓"
- **`navTransition`** (`lib/navTransition.ts`): wrap the state change that opens or closes a drill-down screen in it for the iOS push/pop slide (View Transitions on `.nav-content`; the tab bar stays still). Phone widths only; skipped with reduced motion, without browser support, or after a system swipe-back. `useDrillDown` already wraps Back and tab re-tap
- **`ContextMenu` / `useContextMenu`** (`ui/ContextMenu.tsx`): long-press (touch) or right-click opens a row's actions at the finger/pointer, in the same `.menu-surface` rows as `MoreMenu` (`MenuItemList`). Delete goes last, red, after a separator, and through `ConfirmDialog`. The tap ending a long-press never opens the row
- **`ConfirmDialog`:** the iOS-style alert behind every delete or discard (raised Cancel, red action when `destructive`). Never an inline Delete / Keep pair in the row. Portalled to `<body>`, so it opens cleanly from a sheet or swipe row
- **`DuplicateItemDialog`:** the same alert shape, for an item that already exists

### Lists

- **`.inset-rows`:** iOS grouped-list separators. Rows are at least 44px tall, with vertical padding so a wrapped two-line label still breathes
- **Desktop secondary sidebars** (Settings' sections, a Log section's categories) are `SidebarItem` rows (`ui/SidebarItem.tsx`): plain on the page background, never in a card, so navigation never looks like content; the open row is tinted in the area's accent, hover is a faint wash of the text colour
- **Multi-column lists** (Log items on desktop) size their columns with `fitColumnWidth` (`src/lib/fitColumnWidth.ts`): wide enough for the longest label, clamped 10–22rem, so long names don't wrap into slivers
- **`ListSection`:** a section header above a card. **`SectionHeader`** (same file) is the header alone — 12px semibold uppercase, muted unless given a `color` — for any group caption that sits above rows; its inset comes from the caller to match the rows below. **`CollapsibleHeader`** (same file) is the folding version — chevron, caption, row count while folded — with the folded set kept per screen in `prefs.collapsed` via `useCollapsedSections`
- **Time charts** (`components/charts/`): straight lines, a real time axis with horizontal labels from `windowAxis` (short months, month initials, then years — never rotated), the scale on the right, dots only on out-of-range readings and the latest one. Blue is low, red is high, green is the normal band. Daily counts (steps) are bars instead (`DailyBarChart`: a bar a day up to a month, weekly then monthly averages, like Apple Health). Measurement charts sit in `TrendCard` with a headline that shows the reading under your finger while you drag
- **Trends → Highlights** cards (`HighlightsDashboard.tsx`): section caption in its accent, a few-word title, then the two periods as `TrendBar`s, now in the accent over before in grey (`BEFORE_COLOR`), each with its value. One column on a phone, two from `lg`; top 4, then "Show all N". Above them, under a "Needs attention" caption, `AttentionCard`s: a secondary-ink caption, the title, the rule line, then the three 30-day periods (latest first) as "95% 19 of 20 days" over a `TrendBar` in `--series-slate` (older periods grey), and a muted "Tracked days: …" line naming the denominator; with no finding, one "No tracked measure met this rule" card. The caption and a "Changed" caption only show once some measure has enough data. Between Needs attention and Changed, a "Health" `.inset-rows` card (`HealthResultsCard.tsx`, hidden while loading or when nothing qualifies): 44px rows of name over a secondary line (range or goal, then the measurement date and its age, kept on one line), the value + unit tinted by `optimalStatusColor` or the BP category colour (weight stays neutral, worded against the user's goal), the status under it and a chevron. Below them an "Areas" `.inset-rows` card: 44px rows of name + figure (secondary line on a phone, beside the name from `lg`), a `LabSparkline` in `--series-slate` (72px, 120px from `lg`; a null point leaves a gap) and a chevron into the area's tab
- **Trends pages** are built from `analytics/TrendList.tsx`: `TrendGroup` (captioned inset card of rows), `TrendRow` (name left, one value right, optional thin bar under, chevron when it opens something), `SplitStatCard` (one card split into equal stat halves), `ComparisonRow` + `ComparisonKey` (previous period grey, now coloured, each with its count) and `ShowAllRow` (lists trim to 3 with "Show all N"). No prose summaries, no pills, no status words; bar colours come from the numbers shown (`--status-good` on target, `--status-warning` close, `--status-serious` well short)
- **Metadata** (kind, specialty, "shared") is plain text, not a badge
- **Row actions** (favourite, read/unread, edit, delete) sit behind a left swipe on a phone and appear on hover or keyboard focus from `lg` (`useSwipeReveal`), not as icons on every row
- **Conversations** (Messages) follow iMessage: received bubbles left, yours right, a centred time over each burst, and the reply bar pinned to the bottom above the tab bar. An open conversation fills the screen: the page title and footer step aside (`html[data-conversation]`) and it opens on the newest bubble

---

## Accessibility floor

- Every tap target is at least **44px** (`.hit-slop`, `.tap-target`)
- Keyboard focus shows a 2px accent ring (`:focus-visible`); borderless text rows in a form group (`ROW_TEXT_CLS`/`ROW_INLINE_CLS`, tagged `.row-control`) show only the caret, no box
- Text on a solid accent fill (any accent, not just `--ui-accent`) uses `--on-accent`: white in light mode, near-black in dark, where the accents are lighter. A partial fill (55–80%) uses `--on-accent-mid`
- Chart normal/optimal bands use `--band-good` / `--band-good-strong`, stronger in dark mode
- Bristol types 1–7 use `--bristol-1`…`--bristol-7` (wave blue hard, leaf green normal, dot rose loose — the brand arc, deepest at the ends), tuned per mode so neighbouring types stay apart for colour-blind readers; Digestion's Bristol type chart (`BristolMixChart.tsx`) is the one place a time chart uses a smooth curve (its trend line is a Gaussian-weighted mean over about two weeks either side, broken where nothing was logged), and its legend taps to hide a layer; `BristolShareBar` shows a type 1–7 mix as one thin 5px bar
- Soft accent fills (icon tiles, selected rows, tinted buttons) mix the accent at `--tint-pct` (14% light, 24% dark): `color-mix(in oklab, <accent> var(--tint-pct), transparent)`
- Motion respects `prefers-reduced-motion`

---

## Assets

- `public/icons/` are PNG renders of `public/logo-mark.svg`. Regenerate them, don't hand-edit
