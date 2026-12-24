# Data model

Everything Lauva stores lives in one Supabase (Postgres) project.
[`supabase/schema.sql`](../supabase/schema.sql) is the full definition (DDL, indexes, triggers, RLS). This page is the map of it.

- [Overview](#overview)
- [Rules for every table](#rules-for-every-table)
- [How data reaches the device](#how-data-reaches-the-device)
- [Tracking](#tracking) · [Food extras](#food-extras) · [Stool](#stool) · [Workout, cycle](#workout-cycle) · [Coffee](#coffee)
- [Health](#health) · [Home tasks](#home-tasks) · [Reminders and household](#reminders-and-household) · [Messages](#messages)
- [Appearance and preferences](#appearance-and-preferences) · [Tokens and infrastructure](#tokens-and-infrastructure)
- [Access (RLS)](#access-rls) · [Functions and triggers](#functions-and-triggers) · [Not in Postgres](#not-in-postgres)

## Overview

| Area | Tables | Owner | Sync |
|---|---|---|---|
| Tracking | `categories`, `{food,supplement,habit,symptom,workout}_{items,logs,diary}`, `supplement_paper_days` | You | Mirror |
| Food extras | `food_products`, `food_product_ingredients`, `food_nutrition_groups`, `meals`, `recipes`, `recipe_ingredients`, `checkins` | You | Direct |
| Stool | `stool_logs`, `stool_options` | You | Mirror (logs) / Direct |
| Workout, cycle | `workout_plans`, `period_logs` | You | Direct / Mirror |
| Coffee | `coffee_items`, `coffee_logs`, `coffee_options`, `coffee_settings` | You | Direct |
| Health | `doctors`, `doctor_specialties`, `doctor_appointments`, `doctor_appointment_tasks`, `care_entries`, `care_entry_specialties`, `care_entry_files`, `lab_panels`, `lab_markers`, `lab_results`, `blood_pressure`, `weight_logs`, `weight_target` | You | Direct |
| Home tasks | `home_tasks`, `home_task_entries`, `home_sheet_pages` | You or pair | Direct |
| Reminders | `reminder_lists`, `personal_tasks`, `personal_task_completions`, `personal_task_subitems`, `personal_items`, `personal_notes`, `journal_entries` | You | Direct |
| Household | `household_tasks`, `household_task_completions`, `household_task_subitems`, `household_items`, `household_codes`, `household_notes`, `wishlist_categories`, `wishlist_items` | Pair | Direct |
| Messages | `partner_invites`, `partner_links`, `notes`, `notes_digest_state` | Pair | Direct |
| Settings | `user_preferences`, `color_palette`, `habit_reminders` | You | Direct |
| Infrastructure | `push_subscriptions`, `health_import_tokens`, `wishlist_share_tokens` | You | Server-side |

**Pair** = visible to you and your one linked partner (`partner_links`). **Mirror** and **Direct** are explained [below](#how-data-reaches-the-device).

```mermaid
flowchart LR
  subgraph Tracking
    CAT[categories] --> ITEMS[*_items] --> LOGS[*_logs / *_diary]
  end
  subgraph Food
    PROD[food_products] -. product_id .-> LOGS
    REC[recipes]
  end
  subgraph Health
    CARE[care_entries]
    LABS[lab_*]
    VIT[blood_pressure / weight_logs]
  end
  CARE -. supplement_item_id .-> ITEMS
  ITEMS --> REC
  ITEMS --> PROD
  subgraph Pair[Shared with partner]
    LINK[partner_links] --> NOTES[notes]
    LINK --> HH[household_* / wishlist_*]
    LINK --> HOME[home_tasks shared]
  end
  IMPORT[health-import fn] --> LOGS
  IMPORT --> VIT
```

## Rules for every table

| Rule | Detail |
|---|---|
| `user_id` everywhere | `not null default auth.uid()` — the app never sends it. Pair tables use `owner_id` the same way. |
| RLS on every table | Default `auth.uid() = user_id`; exceptions in [Access](#access-rls). |
| Composite FKs | Every FK between user-owned tables is on `(user_id, id)`, so a row can't point at another user's row even if RLS were wrong. Category FKs also carry `item_type`. |
| `name_key` | Generated `lower(trim(name))`, for case-insensitive uniqueness per user. |
| Archive, don't delete | `*_logs` / `*_diary` FKs are `on delete restrict`: an item with history can only be archived (`is_archived`). Tasks follow the same rule; messages are deleted outright. |
| Defaults until edited | Option lists (`categories`, `stool_options`, `coffee_options`, `doctor_specialties`) show a built-in set until the first edit, which writes the whole set as rows. |
| Logged values are text | A chip value logged on a record (stool colour, coffee method, appointment specialty) is copied as text, so renaming or hiding the option never changes history. |
| Pull filter | Every pull of a user's own table also filters `.eq("user_id", …)` on the client. |

## How data reaches the device

IndexedDB is a cache only; nothing lives there that isn't in Supabase.

| Path | Tables | Reads | Writes |
|---|---|---|---|
| Mirror | `categories`, every `*_items` / `*_logs` / `*_diary`, `stool_logs`, `period_logs` | Full IndexedDB copy, pulled whole (`src/lib/supabase/sync.ts`) | Outbox, replayed over each fresh pull |
| Direct | Everything else | Per-hook snapshot (`snapshots` store) | `src/lib/supabase/directWrite.ts`, falling back to the same outbox offline |

Which helper writes which kind of row, and how the outbox orders them: [architecture.md → Offline writes](architecture.md#offline-writes-directwritets).

## Tracking

One `*_items`, `*_logs` and `*_diary` table per type (`food`, `supplement`, `habit`, `symptom`, `workout`), all grouped by the shared `categories`. In code the symptom type is called `outcome`.

```mermaid
erDiagram
    CATEGORIES ||--o{ ITEMS : groups
    ITEMS ||--o{ LOGS : occurrences
    ITEMS ||--o{ DIARY : "one note per day"
    SUPPLEMENT_ITEMS ||--o{ SUPPLEMENT_PAPER_DAYS : "paper days"

    CATEGORIES {
        uuid id PK
        text item_type "food / supplement / habit / symptom / workout"
        text name
        int sort_order "null = not arranged"
        text icon
        text color
    }
    ITEMS {
        uuid id PK
        uuid category_id FK
        text name
        boolean is_archived
        time reminder_time "supplement / habit"
        text unit "workout: kg / minutes / reps / steps"
    }
    LOGS {
        uuid id PK
        uuid item_id FK
        date date
        numeric value
        text meal_tag "food / supplement"
        uuid product_id FK "food, nullable"
    }
    DIARY {
        uuid id PK
        uuid item_id FK
        date date
        text title
        text content
    }
    SUPPLEMENT_PAPER_DAYS {
        uuid item_id PK
        date date PK
    }
```

- **Categories** sort arranged ones first by `sort_order`, then A–Z (`categoryComparator`).
- **Workout** logs live in `workout_logs` ([below](#workout-cycle)), not a generic `value` row.
- **Paper days.** `supplement_paper_days` marks a day one supplement was entered from the paper sheet. The doses are ordinary `supplement_logs`, saved in the same outbox batch (`savePaperLogAndSync`), never over an existing record. A paper day with no dose means not taken — for that supplement only (`withPaperDays`). A paper dose has no time; its `updated_at` is the start of the day (`isPaperDose`).

## Food extras

```mermaid
erDiagram
    FOOD_PRODUCTS ||--o{ FOOD_PRODUCT_INGREDIENTS : contains
    FOOD_ITEMS ||--o{ FOOD_PRODUCT_INGREDIENTS : "is in"
    RECIPES ||--o{ RECIPE_INGREDIENTS : contains
    FOOD_ITEMS ||--o{ RECIPE_INGREDIENTS : "is in"

    FOOD_PRODUCTS {
        uuid id PK
        text name
        text brand
        boolean is_archived
    }
    RECIPES {
        uuid id PK
        text name
        text meal_tag
        smallint rating "1-5"
        text steps "array"
        text note
    }
    RECIPE_INGREDIENTS {
        uuid recipe_id PK
        uuid item_id PK
        numeric amount
        text unit "g / ml / pcs / tsp / tbsp / cup"
    }
    FOOD_NUTRITION_GROUPS {
        text item PK "normalised food name"
        text group_id "a group, none or garnish"
    }
    MEALS {
        date date PK
        text meal_tag PK
        text note
        smallint rating "1-5"
    }
    CHECKINS {
        date date PK
        smallint mood "1-5"
        smallint energy "1-5"
        smallint overwhelm "1-5"
        text note
    }
```

| Table | Meaning |
|---|---|
| `food_products` | A ready combination ("Green smoothie"). Logging it writes one ordinary `food_logs` row per ingredient with `product_id` set — analytics still count ingredients. Deleting a product sets `product_id` to null; past logs stay. |
| `recipes` | Meals worth making again, usually saved from a logged meal. Ingredients cascade with the recipe. Rated meals and recipes feed "Combos you love". |
| `food_nutrition_groups` | Overrides the keyword nutrition group for one food name; no row = automatic. `none` = not counted, `garnish` = keeps its group but has no target serving. Keyed by name, so it survives a rename or re-add. |
| `meals` | One row per meal occurrence: note and rating, always written together. |
| `checkins` | Daily mood / energy / overwhelm (5 = very high). Patterns reads mood or energy 1–2 and overwhelm 4–5 as outcomes, only on days that field was rated. |

Every `item_id` pointing at `food_items` is `on delete restrict`.

## Stool

One row per bowel movement. A day without one has no row.

```mermaid
erDiagram
    USER ||--o{ STOOL_LOGS : records
    USER ||--o{ STOOL_OPTIONS : "chooses words"
    USER ||--o| USER_PREFERENCES : arranges
    STOOL_OPTIONS }o..o{ STOOL_LOGS : "word copied as text"
    USER_PREFERENCES |o..o{ STOOL_OPTIONS : "order, by id"

    STOOL_LOGS {
        uuid id PK
        uuid user_id FK
        date date
        timestamptz logged_at
        smallint bristol_scores "array 1-7, never empty"
        text color
        text floatation
        text amount "pellets, in older rows also pieces"
        text piece_amount "pieces"
        text size "Small / Medium / Large"
        text characteristics "array"
        text hygiene "array: paper and cleaned with"
        text symptoms "array"
        smallint time_on_toilet_minutes "1-60"
        text note
        text import_source
        timestamptz updated_at
    }
    STOOL_OPTIONS {
        uuid id PK
        uuid user_id FK
        text kind "color / symptom / floatation / characteristic"
        text label "unique per kind"
        text swatch "color only"
        int sort_order
        boolean is_archived "switched off"
    }
    USER_PREFERENCES {
        uuid user_id PK
        jsonb prefs "stoolSheet, orders"
    }
```

Solid lines are foreign keys, to `auth.users`. Dotted ones are not: **a stool keeps the word itself, not a link to the option**, so hiding or deleting an option never changes a past record.

### Where each section is stored

| On the stool sheet | Column | Own words, by `kind` |
|---|---|---|
| Type | `bristol_scores` | |
| With it | `symptoms` | `symptom` |
| How it was | `characteristics`, `floatation` | `characteristic`, `floatation` |
| Pellets | `amount` | |
| Pieces | `piece_amount`, or `amount` in older rows | |
| Size | `size` | |
| Colour | `color` | `color` |
| Paper | `hygiene` | `paper` (new) |
| Cleaned with | `hygiene` | `washed` (new) |
| Time | `time_on_toilet_minutes`, `time_on_toilet_or_more` (new) | |
| Note | `note` | |

### Still to come to the database

[Day](architecture.md#day-the-new-app) is built on these changes. They are **not in `schema.sql` or in the live database**; they are run at the changeover.

| Change | Now | Then |
|---|---|---|
| Pellets | 1 · 2–3 · 3–6 · 6–10 · More than 10 | 1 · 2–3 · 4–6 · 7–9 · 10+ |
| Pieces | 1–2 · 2–3 · More than 3 | 1–2 · 3 · 4+ |
| `time_on_toilet_or_more` | Missing | `boolean`, not null, default `false`; 30 with it means "30+" |
| `stool_options.kind` | Four kinds | Also `paper` and `washed` |
| `hygiene` | Seven fixed words | Any word |

## Workout, cycle

Flat tables: a lift isn't "an item plus an occurrence".

```mermaid
erDiagram
    WORKOUT_ITEMS ||--o{ WORKOUT_LOGS : sets

    WORKOUT_LOGS {
        uuid id PK
        uuid item_id FK
        date date
        numeric weight_kg "in the item's unit"
    }
    WORKOUT_PLANS {
        uuid id PK
        text name
        date start_date "a Monday"
        smallint weeks "null = ongoing"
        boolean hold_on_miss
        boolean is_active
        jsonb lifts "itemId, baseKg, weeklyGainKg"
        jsonb sessions "weekday, itemId, kg or percent"
    }
    PERIOD_LOGS {
        uuid id PK
        date date "unique; row = period day"
        text intensity
        text collection_methods "array"
    }
```

- **Workout plans store only the template.** Each week's targets are derived (`src/lib/workoutPlans.ts`); a set is done when that exercise has a log that day at or above target. Exercise ids sit in jsonb with no FK; unresolved ones are skipped.
- **Cycle stores only period days.** Cycle length, predictions and the fertile window are derived (`src/lib/aggregations/cycle.ts`).

## Coffee

```mermaid
erDiagram
    COFFEE_ITEMS ||--o{ COFFEE_LOGS : cups

    COFFEE_ITEMS {
        uuid id PK
        text name "unique per user"
        text brand "typed when first logged"
        text notes
        boolean is_archived
    }
    COFFEE_LOGS {
        uuid id PK
        uuid item_id FK
        date date
        timestamptz logged_at
        text cafe
        numeric price
        text brewing_type
        text brewing_method
        smallint water_temp_c
        text characteristics "array"
        text note
    }
    COFFEE_OPTIONS {
        uuid id PK
        text kind "brewing_type / brewing_method / characteristic"
        text label
        boolean is_archived
    }
    COFFEE_SETTINGS {
        uuid user_id PK
        text currency
    }
```

Brand is a field on the coffee, not a managed list.

## Health

```mermaid
erDiagram
    DOCTORS ||--o{ DOCTOR_APPOINTMENTS : visits
    DOCTOR_APPOINTMENTS ||--o{ DOCTOR_APPOINTMENT_TASKS : "follow-ups"
    DOCTOR_SPECIALTIES ||--o{ CARE_ENTRY_SPECIALTIES : ""
    CARE_ENTRIES ||--o{ CARE_ENTRY_SPECIALTIES : "tagged"
    CARE_ENTRIES ||--o{ CARE_ENTRY_FILES : "Drive files"
    LAB_PANELS |o--o{ LAB_MARKERS : groups
    LAB_MARKERS ||--o{ LAB_RESULTS : values

    DOCTOR_SPECIALTIES {
        uuid id PK
        text name
        date next_appointment_date
        time next_appointment_time
        boolean is_archived
    }
    DOCTORS {
        uuid id PK
        text name
        text specialty
        smallint rating "1-3"
        text language
        text notes
    }
    DOCTOR_APPOINTMENTS {
        uuid id PK
        uuid doctor_id FK
        text specialty "frozen copy"
        timestamptz appointment_at
        text reason
        text follow_up_notes "markdown"
        text notes "markdown"
    }
    DOCTOR_APPOINTMENT_TASKS {
        uuid id PK
        uuid appointment_id FK
        text description
        date due_date
        timestamptz reminder_at
        timestamptz completed_at "null = open"
    }
    CARE_ENTRIES {
        uuid id PK
        date happened_on
        text kind "observation / note / decision"
        text title
        text body
        date discussed_on
        date remind_on
        uuid supplement_item_id FK "decision only"
    }
    CARE_ENTRY_FILES {
        uuid entry_id PK
        text drive_file_id PK
        text name
        text web_view_link
    }
    LAB_MARKERS {
        uuid id PK
        uuid panel_id FK
        text name
        text unit
        numeric ref_low
        numeric ref_high
        numeric optimal_low
        numeric optimal_high
    }
    LAB_RESULTS {
        uuid id PK
        uuid marker_id FK
        date measured_on
        numeric value
        text lab
    }
    BLOOD_PRESSURE {
        uuid id PK
        timestamptz measured_at
        smallint systolic
        smallint diastolic
        smallint pulse
    }
    WEIGHT_LOGS {
        uuid id PK
        timestamptz measured_at
        numeric kg
    }
    WEIGHT_TARGET {
        uuid user_id PK
        numeric low_kg
        numeric high_kg
    }
```

| Table | Rules |
|---|---|
| `doctor_specialties` | The picker list, plus one next-appointment date per specialty (shared by every doctor in it). |
| `doctor_appointments` | A visit already attended, not a schedule. Copies the doctor's specialty at logging time and never rewrites it. Deleting it never deletes the doctor (`restrict`); its tasks cascade. |
| `care_entries` | Things to raise between visits. `discussed_on` set = done, kept in history. `remind_on` sends one reminder. A decision can link the supplement it explains (`on delete set null`). Tags and files cascade with the entry; files are Drive pointers only, never the file. |
| `lab_markers` / `lab_results` | A marker is a measurement followed over time; its ranges live on it. A value is read against the optimal range where set, else the reference range (`effectiveRange`). Deleting a panel ungroups its markers; results cascade with the marker. |
| `blood_pressure` / `weight_logs` | Timestamped, since a reading can be taken more than once a day. |
| `weight_target` | One optional goal band per user; only shades the weight chart. |

Reminders on `doctor_appointment_tasks.reminder_at` and `care_entries.remind_on` are sent once by `reminder-cron`, guarded by `reminder_sent_at` (cleared when that date changes).

## Home tasks

Monthly counts per person behind Log → Home and Trends → Home.

```mermaid
erDiagram
    HOME_TASKS ||--o{ HOME_TASK_ENTRIES : entries

    HOME_TASKS {
        uuid id PK
        uuid owner_id FK
        text name
        text category
        boolean is_shared "false = personal"
        text repeat "daily ... twice-yearly"
        smallint per_period "1-9"
        int sort_order
        boolean is_archived
        boolean print_only "sheet only, never counted"
        text note "sheet only"
        smallint days "sheet only, 0 = Monday"
        text page "sheet only"
        text section "sheet only"
        text icon "sheet only"
    }
    HOME_TASK_ENTRIES {
        uuid id PK
        uuid task_id FK
        uuid person_id FK "null = both"
        date month "first of the month"
        numeric amount "half steps"
        uuid added_by FK
    }
    HOME_SHEET_PAGES {
        uuid id PK
        uuid owner_id FK
        text kind "daily / weekly / monthly / seasonal"
        text name
        text icon
        smallint write_in "0-4"
    }
```

- A month's count is the sum of its entries. No entries = not counted, never 0.
- `person_id` null (shared tasks only) = done together: counts once for each person, and once in the times it was done.
- Entries are write-once: a mistake is deleted and re-logged.
- A task with entries can only be archived (the FK would cascade).
- `home_sheet_pages` holds a shared page's icon and write-in rows; newest row wins. A personal page keeps them in `prefs.homeSheets.pages`.

## Reminders and household

The same shapes exist twice: `personal_*` (yours) and `household_*` (shared with your partner, adds `owner_id`, `assigned_to`, `last_completed_by`).

```mermaid
erDiagram
    REMINDER_LISTS |o--o{ PERSONAL_TASKS : contains
    PERSONAL_TASKS ||--o{ PERSONAL_TASK_COMPLETIONS : history
    PERSONAL_TASKS ||--o{ PERSONAL_TASK_SUBITEMS : checklist
    HOUSEHOLD_TASKS ||--o{ HOUSEHOLD_TASK_COMPLETIONS : history
    HOUSEHOLD_TASKS ||--o{ HOUSEHOLD_TASK_SUBITEMS : checklist
    WISHLIST_CATEGORIES ||--o{ WISHLIST_ITEMS : contains

    PERSONAL_TASKS {
        uuid id PK
        uuid list_id FK "null = Reminders"
        text title
        text notes
        timestamptz due_at
        int recurrence_days "null = one-off"
        timestamptz last_completed_at
        boolean is_archived
        timestamptz reminder_sent_at
    }
    HOUSEHOLD_TASKS {
        uuid id PK
        uuid owner_id FK
        text title
        timestamptz due_at
        int recurrence_days
        uuid assigned_to FK "null = either"
        uuid last_completed_by FK
        boolean is_archived
    }
    PERSONAL_ITEMS {
        uuid id PK
        text name
        date expires_on
        int remind_days_before
    }
    HOUSEHOLD_CODES {
        uuid id PK
        text code
        text name
        date expires_on
    }
    WISHLIST_ITEMS {
        uuid id PK
        uuid category_id FK
        text url
        text title
        text note
        uuid for_user_id FK
    }
```

| Table | Rules |
|---|---|
| `*_tasks` | One-off: done when `last_completed_at` is set. Recurring: each completion moves `due_at` on by `recurrence_days` (`nextRecurringDueAt`) and clears `reminder_sent_at`. Editing `due_at` to a new time still ahead clears it too (`reminderRearm`). Undo removes the newest completion. |
| `*_task_completions` | Every completion, write-once (no update policy). |
| `*_task_subitems` | Checklist rows, each with its own id so one can be ticked alone. Access joins back to the task. |
| `reminder_lists` | Your lists; deleting one moves its tasks to Reminders (`set null`). |
| `*_items` / `household_codes` | Standalone expiry and code boards. |
| `wishlist_items` | Title fetched by `fetch-link-metadata` or typed; cascades with its category. |
| `*_notes` | Dormant (the tab was removed); rows still export. |
| `journal_entries` | Freeform Markdown diary, unrelated to `*_diary`. |

## Messages

Private conversations between two linked accounts.

```mermaid
erDiagram
    PARTNER_INVITES ||..o| PARTNER_LINKS : "redeem_partner_invite()"
    PARTNER_LINKS ||--o{ NOTES : "who can message"
    NOTES ||--o{ NOTES : "thread_root_id / reply_to_id"

    PARTNER_INVITES {
        uuid id PK
        text code "8 chars"
        uuid created_by FK
        timestamptz expires_at "+7 days"
        uuid redeemed_by FK
    }
    PARTNER_LINKS {
        uuid id PK
        uuid user_a_id FK
        uuid user_b_id FK
    }
    NOTES {
        uuid id PK
        uuid sender_id FK
        uuid recipient_id FK
        uuid thread_root_id FK "null = conversation"
        uuid reply_to_id FK "quoted message"
        text category
        text subject
        text body
        timestamptz last_message_at "root only"
        timestamptz sender_read_at "root only"
        timestamptz recipient_read_at "root only"
        boolean sender_favourited "root only"
        boolean recipient_favourited "root only"
        text sender_tapback
        text recipient_tapback
    }
```

- A reply is a `notes` row with `thread_root_id` set; the root's read and last-message columns are kept current by `notes_touch_thread`.
- `reply_to_id` is `on delete set null`; deleting the root deletes the conversation for both (replies cascade).
- Each side writes only its own `*_read_at`, `*_favourited` and `*_tapback`.
- A link is made only by `redeem_partner_invite()`; each user has at most one.
- New messages push via `notify-note`; `notes_digest_state` gates the daily unread email from `reminder-cron`.

## Appearance and preferences

**Icon and colour.** `categories`, `reminder_lists`, `wishlist_categories`, `doctor_specialties` and `lab_panels` carry the same `icon` / `color` pair, set through `IconColorPicker`. Both null = the built-in look.

| Column | Values |
|---|---|
| `icon` | A Lauva glyph key (`customIcons.tsx`) or `lucide:<name>` |
| `color` | A brand hue key (`series-1` …) or `#rrggbb` |

`color_palette` (one row per user) keeps up to 24 saved hexes, shown as "Your colours".

**`user_preferences`** is one row per user with `prefs jsonb`, synced to every device (`usePreferences`):

| Key | Meaning |
|---|---|
| `orders` | Custom order per list (`domains`, `reminderLists`, `wishlistLists`, `labPanels`, `doctorTypes`, `coffee:<kind>`, `stool:<kind>`, and in Day `stool:<section>`). Unlisted follow normally. |
| `domainVisibility` | Show/hide per section; absent = shows once it has data. |
| `defaultTime` | `HH:MM` a new date starts with; absent = next full hour. |
| `slotTimes` | `HH:MM` per meal for back-filled entries; defaults in `DEFAULT_SLOT_TIMES`. |
| `appearance` | `theme` (`light`/`dark`/`system`) + palette ids; cached in localStorage for first paint. |
| `foodTargets` | `diet` + per-group `{ mode: min/max/off, perWeek }` (`resolveAllFoodTargets`). |
| `itemSchedules` | Per item: `weekly` (times), `days` (0 = Monday), `none`, `as-needed`. Absent = every day. |
| `supplementTracking` | `app` (default) or `paper`. |
| `paperSupplements` | Supplement ids entered from the paper sheet. |
| `hiddenPatternLinks` | `{ symptom, trigger }` pairs marked "Not related". |
| `hiddenSeasonalPicks` | Food names hidden from In season. |
| `stoolSheet` | Day: how the stool sheet is arranged: `order`, `hidden`, `beside` (pairs sharing a row) and `off` (choices left out of a fixed scale). Absent = the built-in arrangement. |
| `showLastStool` | Show the last movement under Stool on Log's day screen (phone). |
| `journalLock` | Require device unlock before Journal. |
| `homeNames` | `me` / `partner` display names. |
| `homeSheets` | `started`, `country`, and personal pages' `icon` / `writeIn`. |
| `labNameLanguage` | `pl` (default) or `en` — display only. |
| `collapsed` | Folded section headers per screen. |

`habit_reminders` holds an optional daily `reminder_time` per tracked domain; it's skipped once anything in that domain is logged that day.

## Tokens and infrastructure

| Table | Purpose |
|---|---|
| `push_subscriptions` | One row per device (`user_id`, `endpoint`): Web Push keys and timezone. Read by `reminder-cron`. |
| `health_import_tokens` | One per account, for the Apple Health Shortcut → `health-import`. Writes Walking / Steps `workout_logs` and midday `weight_logs` / `blood_pressure`, one per kind per day (id from user + kind + date; a re-run overwrites, 0 deletes). |
| `wishlist_share_tokens` | One per account, for the Share Sheet Shortcut → `wishlist-share`. Regenerating is delete + insert. |
| `notes_digest_state` | `last_sent_date` of the unread digest; written only by the cron. |

## Access (RLS)

| Tables | Policy |
|---|---|
| Everything not listed below | `auth.uid() = user_id` |
| `notes_digest_state` | Select only; the cron writes |
| `partner_invites` | `auth.uid() = created_by` |
| `partner_links` | Select / delete if you're `user_a_id` or `user_b_id`; no insert or update |
| `notes` | Select / update / delete if sender or recipient; insert only as yourself, to your partner, in your own thread |
| `household_*`, `wishlist_*` | `auth.uid() = owner_id or is_household_member(owner_id)`; insert as yourself. Completions and subitems join back to their task. |
| `home_tasks` | Shared: pair rule. Personal: `auth.uid() = owner_id`. |
| `home_task_entries` | Joins to its task; insert needs `added_by = auth.uid()` and a person you may log for |
| `home_sheet_pages` | Pair rule; insert as yourself |
| `wishlist_share_tokens`, `health_import_tokens` | Select / insert / delete, `auth.uid() = owner_id` |

## Functions and triggers

| Name | Kind | Role |
|---|---|---|
| `redeem_partner_invite(text)` | `security definer` | Creates the `partner_links` row; rejects expired, used, own or already-linked |
| `is_household_member(uuid)` | `security invoker` | True if the caller is linked to that user; used by every pair policy |
| `notes_touch_thread()` | after insert | Updates the root's `last_message_at` / read columns |
| `notes_lock_identity_columns()` | before update | Blocks changes to sender, recipient, thread and reply ids |

## Not in Postgres

| Store | What |
|---|---|
| IndexedDB `health-analytics` | The mirror tables, the outbox, and per-hook `snapshots` (keyed `${userId}:${feature}`, cleared on sign-out) |
| `public/sw.js` cache | The PWA app shell |
| localStorage | Device-only UI state (pre-paint theme, unsent drafts, last tab, sync stamps) — never a record |
