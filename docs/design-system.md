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
| 14px | Body, rows, chips, controls, alert buttons |
| 16px semibold | Sheet and form titles |
| 16px medium | Alert titles |
| 24px semibold | Page titles |

- Weights: 400, 500, 600 only. Never 700
- Buttons, links, tabs and other controls are regular (400), set once for `button`, `a`, `[role="button"]` and `[role="tab"]` in `globals.css`. A selected or primary control shows it with colour, fill or a thumb, never bolder text; only content inside a control (a heading, an unread message) keeps its own weight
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

Every page's large title is `PageTitle` (`ui/PageHeading.tsx`, 24px semibold). `PageHeading` wraps it with the actions and menu button for a normal page; `DrillDownHeader` for a phone detail screen; a page with its own header row (Log) places `PageTitle` directly. Never a hand-styled `<h1>`, except Log's day, where the title is the date button in `LogHeader` (16px on a phone).

## Page width

`ContentContainer` is the only place a page's outer width is set. It caps the width but never centres it, so every page starts at the same left edge and the title doesn't shift between pages. A page never adds its own `max-w-*`.

| Pages | Max width |
|---|---|
| Agenda | 720px |
| Help | `3xl` |
| Messages, Notes | `5xl` |
| Log, Trends, Settings | `6xl` |
| Everything else | `4xl` |

- Narrower columns inside a page are content measures: Trends caps single charts, lone forms (partner link, password reset) stay form-width.
- **Reading columns:** Settings on a phone, nutrition evidence and the visit summary cap their content at `max-w-2xl` inside the page. Don't move that into `ContentContainer`: the footer would narrow and its centred logo shift.

### Desktop list/detail

From `lg` (`useIsDesktop`) these pages show the list beside the open item:

| Page | List column | Detail |
|---|---|---|
| Health (Doctors, Results) | The list (`MedicalSplit`) | The open doctor or marker |
| Settings | `SettingsRail` (`components/manage/SettingsRail.tsx`) | One title row ("Settings › Section" breadcrumb + search), then the section at `max-w-3xl`; Home spreads full width |
| Messages | 20rem: title, tabs, `NoteThreadList flush` | Full-height `.grouped-card`, `NoteThreadView pane`: no Back, bubbles scroll inside, incoming bubbles `--bubble-in` |
| Journal | 20rem: "Notes" + ＋, board tabs, search, `NoteList flush` (open one tinted) | `JournalEntryView` / `JournalEntryForm pane` under a centred 16px bar (Cancel and Save there while editing); "No entry selected" before one is chosen |

- **Settings rail:** every section as a `SidebarItem` row (icon tile + name) under its group header, as wide as the longest label; no collapse, no hover tips. It always pushes the content over, never floats.
- **Main sidebar:** 224px wide; its header holds the logo, an appearance icon (taps through Light → Dark → System) and the collapse icon. The account is the last plain row (name, then the sign-out icon), in the phone menu too.
- **Fill the window:** Messages and Journal size with `useFillWindow` (`lib/useFillWindow.ts`); the footer hides and the page itself never scrolls.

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

### Creating and drilling down

- **`PrimaryAction`:** the one create control, a raised "+" in the section accent (labelled for screen readers and the hover tooltip): round beside the title row's menu button, 10px beside a search/sort row
- **`AddMenu`:** the "+" for a section with more than one kind of thing to create (Agenda, Visits, Results) opens an iOS pull-down menu, not an inline picker card
- **Drill-down screens:** an in-page detail that replaces its list calls `useDrillDown(open, close, tabHref)` (`lib/useDrillDown.ts`). It pushes a history entry tagged with its own token (`drillDowns` in the history state) so Back and the edge swipe return to the list, one level at a time when drill-downs are nested (Health → Results → a marker), and closes when its tab-bar item is tapped again (`NAV_RESELECT_EVENT`)
- **`DrillDownHeader`** (`ui/DrillDownHeader.tsx`): a phone detail screen's header — "‹ Back", its actions and the menu button on one row, then its own 24px title. The page hides its own title and tabs while it shows (`useReportDrillDown`); Health's section screens (Visits, Results, Vitals, Doctors, opened from its overview) and its marker, doctor and note screens use it, matching a Log section
- **`navTransition`** (`lib/navTransition.ts`): wrap the state change that opens or closes a drill-down screen in it for the iOS push/pop slide (View Transitions on `.nav-content`; the tab bar stays still). Phone widths only; skipped with reduced motion, without browser support, or after a system swipe-back. `useDrillDown` already wraps Back and tab re-tap

### Sheets and dialogs

- **`Sheet`:** every modal. A bottom sheet on phones (swipe down to close), centred from `sm`. The header stays pinned while the body scrolls; on a phone it shrinks to the space above the keyboard.

| Prop | Header becomes |
|---|---|
| `form` | Cancel · title · action (Add, Done, Send); no bottom button; action disabled while `busy` |
| `back` | ‹ label · title · close, for a screen pushed inside the sheet |
| `actions` | Text actions (Edit) beside close, on a read-only sheet |

- **Discard prompt** (`form` sheets): every way out asks "Discard changes?" once anything was typed, chosen from a menu, picked in a date/time picker (they send an `input` event), or tapped on a value control — switch, chip, segment, swatch, star (`aria-pressed`/`aria-checked`) or stepper (`data-edits`). Search fields (`data-search-field`) don't count.
- **`PickerList`:** the pushed screen for choosing several things from a long list (search, A–Z groups, ticks), instead of a type-ahead
- **`GuideRow` / `CopyRow` / `Step` / `FieldRow`** (`ui/ShortcutSetup.tsx`): iOS Shortcut setup (Settings → Workout → Apple Health, Wishlist → Add from your phone). A `GuideRow` opens a `Sheet` with a Copy group (label + value + Copy), numbered steps with one action each and a tinted number badge, and the JSON fields as name + value rows; Wishlist shows the same groups on its own screen
- **`ShareRow`:** a "Share …" accent row in a record's sheet, above Delete. Opens the system share sheet (`shareOrCopy` in `lib/share.ts`); where there is none it copies and reads "Copied ✓"
- **`ContextMenu` / `useContextMenu`** (`ui/ContextMenu.tsx`): long-press (touch) or right-click opens a row's actions at the finger/pointer, in the same `.menu-surface` rows as `MoreMenu` (`MenuItemList`). Delete goes last, red, after a separator, and through `ConfirmDialog`. The tap ending a long-press never opens the row
- **`ConfirmDialog`:** the iOS-style alert behind every delete or discard (raised Cancel, red action when `destructive`). Never an inline Delete / Keep pair in the row. Portalled to `<body>`, so it opens cleanly from a sheet or swipe row
- **`DuplicateItemDialog`:** the same alert shape, for an item that already exists

### Lists

- **`.inset-rows`:** iOS grouped-list separators. Rows are at least 44px tall, with vertical padding so a wrapped two-line label still breathes
- **Desktop secondary sidebars** (Settings' sections, Food's categories) are `SidebarItem` rows (`ui/SidebarItem.tsx`): plain on the page background, never in a card, so navigation never looks like content; the open row is tinted in the area's accent, hover is a faint wash of the text colour
- **Log's surfaces and colours:** the usual page ground, title row, `SegmentedTabs` and `.grouped-card`; the four sections share one card, never one each. Each section has a `SectionIcon` tile in its own accent, passed to its marks as `--log-accent`
- **Log's columns** on desktop: icon, name (or category), then content, on the same lines for the check-in, closed rows and open sections
- **Log's marks** (`ItemMark`, `--log-*` tokens): logged is a solid accent fill, empty a white box with a `--log-box-edge` outline (3:1 or more), symptom levels three clearly different strengths. Scale steps are tints of `--ui-accent`, so they follow the chosen palette; the chosen step keeps at least 4.5:1 against the idle ones, and its number at least 4.5:1 on it
- **Log's sizes** differ from its tap areas, which stay about 44px on touch: scale steps 32px on a phone, 40px on a tablet, 36px on desktop; item rows 44 / 38 / 30px; boxes 20px (18px on desktop). `useLogLayout` picks the layout, read in CSS as `group-data-[layout=…]/log:`
- **Multi-column lists** (Food's items on desktop; Log's `ItemBands` share one width across categories) size their columns with `fitColumnWidth` (`src/lib/fitColumnWidth.ts`): wide enough for the longest label, clamped 10–22rem, so long names don't wrap into slivers
- **`ListSection`:** a section header above a card. **`SectionHeader`** (same file) is the header alone — 12px semibold uppercase, muted unless given a `color` — for any group caption that sits above rows; its inset comes from the caller to match the rows below. **`CollapsibleHeader`** (same file) is the folding version — chevron, caption, row count while folded — with the folded set kept per screen in `prefs.collapsed` via `useCollapsedSections`
- **Time charts** (`components/charts/`): straight lines, a real time axis with horizontal labels from `windowAxis` (short months, month initials, then years — never rotated), the scale on the right, dots only on out-of-range readings and the latest one. Blue is low, red is high, green is the normal band. Daily counts (steps) are bars instead (`DailyBarChart`: a bar a day up to a month, weekly then monthly averages, like Apple Health). Measurement charts sit in `TrendCard` with a headline that shows the reading under your finger while you drag
- **Digestion's Bristol chart** (`BristolMixChart.tsx`) is the one smooth curve: a Gaussian-weighted trend over about two weeks either side, broken where nothing was logged; its legend taps to hide a layer. `BristolShareBar` shows a type mix as one thin 5px bar
- **Trends → Highlights** (`HighlightsDashboard.tsx`), top to bottom; captions show only once some measure has enough data:

| Card | Look |
|---|---|
| Needs attention (`AttentionCard`) | Caption, title, rule line, then the three 30-day periods (latest first) as "95% 19 of 20 days" over a `--series-slate` `TrendBar` (older grey), and a muted "Tracked days: …" line. No finding → one "No tracked measure met this rule" card |
| Health (`HealthResultsCard.tsx`) | `.inset-rows`, hidden while loading or empty: name over range/goal + date and age; value tinted by `optimalStatusColor` or BP category (weight neutral), status under it, chevron |
| Changed | Accent caption, short title, now (accent) over before (`BEFORE_COLOR`) `TrendBar`s with values. One column on a phone, two from `lg`; top 4, then "Show all N" |
| Areas | `.inset-rows`: name + figure, a `--series-slate` `LabSparkline` (72px, 120px from `lg`; null = gap), chevron into its tab |
- **Trends pages** are built from `analytics/TrendList.tsx`: `TrendGroup` (captioned inset card of rows), `TrendRow` (name left, one value right, optional thin bar under, chevron when it opens something), `SplitStatCard` (one card split into equal stat halves), `ComparisonRow` + `ComparisonKey` (previous period grey, now coloured, each with its count) and `ShowAllRow` (lists trim to 3 with "Show all N"). No prose summaries, no pills, no status words; bar colours come from the numbers shown (`--status-good` on target, `--status-warning` close, `--status-serious` well short)
- **`ValueRow`** (`ui/ValueRow.tsx`): the grouped-list row that opens a detail — name, current value, chevron. Use it instead of drawing that row by hand
- **Desktop overview sheets** (`ui/OverviewSheet.tsx`, Settings → Home first): `OverviewGrid` puts `OverviewSheet`s side by side (stacked under 22rem each), every list starting on one line. A sheet's header is `SheetTitle` (lead mark, title, subtitle, total) and `SectionLegend` (a thin share bar over legend entries that filter the sheet, state from `usePicked`); its list is `SectionBand`s (tinted band, icon tile, summary, count, a spine down its rows) and `SheetFootRow`s (Hidden, New …). Configuration above the sheets is a `SetupBar` of `SetupLink`s; long pages add `BackToTop`. A new overview screen builds from these and keeps only its own row content
- **Weekday names** come from `lib/weekdays.ts` (`WEEKDAY_SHORT`, `WEEKDAY_LONG`, Monday first)
- **Metadata** (kind, specialty, "shared") is plain text, not a badge
- **Row actions** (favourite, read/unread, edit, delete) sit behind a left swipe on a phone and appear on hover or keyboard focus from `lg` (`useSwipeReveal`), not as icons on every row
- **Conversations** (Messages) follow iMessage: received bubbles left, yours right, a centred time over each burst, and the reply bar pinned to the bottom above the tab bar. An open conversation fills the screen: the page title and footer step aside (`html[data-conversation]`) and it opens on the newest bubble

---

## Accessibility floor

- Every tap target is at least **44px** (`.hit-slop`, `.tap-target`)
- Keyboard focus shows a 2px accent ring (`:focus-visible`); borderless text rows in a form group (`ROW_TEXT_CLS`/`ROW_INLINE_CLS`, tagged `.row-control`) show only the caret, no box
- Text on a solid accent fill (any accent, not just `--ui-accent`) uses `--on-accent`: white in light mode, near-black in dark, where the accents are lighter. A partial fill (55–80%) uses `--on-accent-mid`
- Chart normal/optimal bands use `--band-good` / `--band-good-strong`, stronger in dark mode
- Bristol types 1–7 use `--bristol-1`…`--bristol-7` (wave blue hard, leaf green normal, dot rose loose, deepest at the ends), tuned per mode so neighbouring types stay apart for colour-blind readers
- Soft accent fills (icon tiles, selected rows, tinted buttons) mix the accent at `--tint-pct` (14% light, 24% dark): `color-mix(in oklab, <accent> var(--tint-pct), transparent)`
- Motion respects `prefers-reduced-motion`

---

## Day, the new app

[Day](architecture.md#day-the-new-app) has its own stylesheet, `src/day/day.css`, and uses none of the classes above. Its pieces are listed under [Shared parts](architecture.md#shared-parts).

| Token | For |
|---|---|
| `--s` · `--m` · `--k` | A kind's header, a mark that is on, its icons. Set once per kind, such as `.c-stool` |
| `--c` | The colour of a band or of the period in the calendar and its legend |
| `--ink` · `--ink2` | Text, quieter text |
| `--card` · `--field` · `--line` · `--grid` | Surfaces and dividers |
| `--tap` · `--bad` | Something to tap, something wrong |
| `--tiny` … `--page` | The six text sizes, which follow the iPhone's own text size setting |

- A new card gets its colours by adding one `.c-<name>` rule.
- Everything to tap is at least 44px high. Only a stool in the week strip is less, 42px.
- An icon is 20px, drawn on a 24px grid with a 1.5px line.

---

## Assets

- `docs/images/logo.webp` is the logo as designed. `node scripts/icons.mjs` makes everything else from it: `public/logo.webp` (see-through, for use on a screen), `public/icons/`, `public/apple-touch-icon.png` and `src/app/icon.png`. Never edit those by hand
- The logo stands on the page itself, without a tile behind it. Only app icons are white behind it, because phones need a full square
