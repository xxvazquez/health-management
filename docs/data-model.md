# Data model

Everything Lauva stores lives in one Supabase (Postgres) project.
[`supabase/schema.sql`](../supabase/schema.sql) is the authoritative
definition — full DDL, indexes, triggers, and RLS policies. This document
is the readable map of it: what the tables are, how they group, and how
they relate.

IndexedDB in the browser is only a synced cache of a subset of these
tables (the item/log/diary core). It holds no data that isn't in Supabase.

## Conventions

Every table follows the same rules unless noted otherwise:

- **`user_id` on every table**, `not null default auth.uid()` — the app
  never passes it on insert.
- **Row-level security on every table.** The default shape is
  `using (auth.uid() = user_id) with check (auth.uid() = user_id)` — a
  user only ever sees or writes their own rows. The exceptions (Connect,
  Home) are listed in [RLS shapes](#rls-shapes) below.
- **Composite foreign keys.** Every FK between user-owned tables is on
  `(user_id, id)`, not `id` alone, so a row structurally cannot reference
  another user's row even if RLS were misconfigured. Category FKs also
  carry `item_type`, so a supplement item can't point at a habit category.
- **`name_key`** — a generated `lower(trim(name))` column, used for
  case-insensitive uniqueness per user.
- **`on delete restrict`** on every `*_logs` / `*_diary` FK — an item with
  any history can only be archived (`is_archived`), never hard-deleted.
  Tasks follow the same "archive, don't delete" rule; partner messages
  (`notes`) are deleted outright.

## Tracked-domain core (Food, Supplement, Habit, Symptom, Workout)

One `*_items` table, one `*_logs` table, and one `*_diary` table per
tracked type, all pointing into a shared `categories` table. This is the
shape the browser cache mirrors and the analytics dashboards read.

`categories.sort_order` is the position the user dragged a category to in
Settings (null = not arranged). Every category list — Log's rail and
sidebar, Settings' lists — sorts arranged categories first by position,
then the rest A–Z (`categoryComparator` in `src/lib/categoryOrder.ts`).

```mermaid
%%{init: {"theme": "base", "themeVariables": {
  "primaryColor": "#eef5f3", "primaryBorderColor": "#5c8a7a",
  "primaryTextColor": "#24313a", "lineColor": "#7d9a90",
  "fontFamily": "Inter, -apple-system, sans-serif", "fontSize": "14px"
}}}%%
erDiagram
    CATEGORIES  ||--o{ ITEMS : groups
    ITEMS       ||--o{ LOGS  : "occurrences"
    ITEMS       ||--o{ DIARY : "one note per day"

    CATEGORIES {
        uuid id PK
        text item_type "food / supplement / habit / symptom / workout"
        text name
        text name_key "generated, unique per user+type"
    }
    ITEMS {
        uuid    id PK
        text    name
        uuid    category_id FK
        boolean is_archived
        time    reminder_time "supplement / habit only"
        date    reminder_last_sent_date "supplement / habit only"
        text    unit "workout only: kg / minutes / reps"
    }
    LOGS {
        uuid    id PK
        uuid    item_id FK
        date    date
        numeric value
        text    meal_tag "food / supplement only"
        uuid    product_id "food only, nullable FK to food_products"
    }
    DIARY {
        uuid id PK
        uuid item_id FK
        date date
        text title
        text content
    }
```

`ITEMS` / `LOGS` / `DIARY` above stand for the five concrete tables each —
`food_items` … `workout_items`, `food_logs` … `symptom_logs`,
`food_diary` … `workout_diary`. They are structurally identical apart from
the type-specific columns called out in the diagram. Workout has an item
table and a diary table but its logs live in `workout_logs` (next
section), which stores a denormalised exercise name rather than only an
`item_id`.

`supplement_paper_days` (`user_id, item_id, date`, primary key all three,
`(user_id, item_id)` FK to `supplement_items` with `on delete cascade`,
own-rows RLS) marks one supplement's day entered from the paper sheet
(Paper log). The doses themselves are ordinary `supplement_logs` rows,
written with it in one outbox batch (`savePaperLogAndSync`); no row is
written where that supplement already had a record. A row only says that
supplement, with no record that day, was not taken, so analytics add it to
that supplement's own tracked days (`withPaperDays` in
`aggregations/paperLog.ts`), never another's. A paper dose has no time of
day; its `updated_at` holds the start of the day (`isPaperDose`), which
nothing reads as a time. Which supplements are entered on paper is
`prefs.paperSupplements`.

`food_nutrition_groups` (`user_id, item, group_id`, primary key `(user_id,
item)`) is a small, separate, direct-to-Supabase table — not part of the
outbox-mirrored shape above. One row overrides `nutritionGroupsForFood`'s
keyword classification (`src/taxonomy/nutritionGroups.ts`) for that exact
food name, skipping the keyword lookup entirely for it; no row means
automatic classification still applies. A `group_id` of `none` ("Not
counted" in Settings) keeps the food out of every group; `garnish` keeps
the keyword group but marks the food as a garnish (no target serving). Keyed by the food's name text
(normalized the same way as the keyword match) rather than a FK to
`food_items`, so the override survives a rename or a delete-and-re-add.
Owner-only, one group per override (an override replaces every
keyword-derived group for that item, it doesn't merge with them).

`food_products` (`id, user_id, name, brand, is_archived`) + the join table
`food_product_ingredients` (`user_id, product_id, item_id, sort_order`,
primary key on all three) let a bought or made-up combination — "Green
smoothie (Maczfit)" — be logged in one tap instead of one ingredient at a
time. Logging a product on Log → Food writes one ordinary `food_logs` row
per ingredient (each `value: 1`, same as any other Food tap), setting that
row's `product_id`; nothing new is stored for the product itself. Every
downstream read — the day's per-meal boxes, Trends' Food dashboard — keeps
counting by ingredient, since `product_id` is purely descriptive metadata on
top of an otherwise ordinary log row, not a new grouping key. `item_id` on
the join table is `on delete restrict` (same rule as every other
`food_items` reference — an ingredient can't be deleted while a product
still lists it); `food_logs.product_id` is `on delete set null`, so deleting
a product never touches its past logs, just drops the annotation. Managed
from Settings ("Food products" card); not part of the outbox-mirrored
items/logs/diary/categories shape above — a "direct" feature like
`food_nutrition_groups`, `meals`, or `lab_panels`.

`meals` (`user_id, date, meal_tag, note, rating`, primary key on the first
three) holds one row per meal occurrence: its note and a 1–5 `rating`, both
set from the meal's sheet on Log → Summary and always written together.

`checkins` (`user_id, date, mood, energy, overwhelm, note`, primary key on
the first two) is the daily check-in from Log → Summary: `mood`, `energy` and
`overwhelm` (1 calm, 5 very high) are each 1–5 or null. Direct-to-Supabase like `meals` (`useCheckIns`). Trends →
Patterns reads a 1–2 as "Low mood" / "Low energy" and an overwhelm of 4–5 as
"High overwhelm", known only on days that field was rated; Trends → Cycle
averages all three per cycle phase.

`recipes` (`id, user_id, name, meal_tag, rating, steps text[], note`) + the
join table `recipe_ingredients` (`user_id, recipe_id, item_id, amount,
unit, sort_order`, primary key on the first three; `unit` one of
`g/ml/pcs/tsp/tbsp/cup`, set only with an `amount`) are meals worth making
again, usually saved from a logged meal ("Save as recipe") and kept on
Log → Food → Usual → Recipes. Direct-to-Supabase like `food_products`; ingredients
cascade with the recipe, and `item_id` is `on delete restrict` like every
other `food_items` reference. Rated meals and rated recipes feed "Combos
you love" (`src/lib/aggregations/favouriteCombos.ts`).

## Standalone logs (Stool, Workout sets, Cycle)

These don't fit the item/log/diary shape — a bowel movement or a lift
isn't "an item plus an occurrence" — so each is its own flat table.

```mermaid
%%{init: {"theme": "base", "themeVariables": {
  "primaryColor": "#eef5f3", "primaryBorderColor": "#5c8a7a",
  "primaryTextColor": "#24313a", "lineColor": "#7d9a90",
  "fontFamily": "Inter, -apple-system, sans-serif", "fontSize": "14px"
}}}%%
erDiagram
    WORKOUT_ITEMS ||--o{ WORKOUT_LOGS : "logged sets"

    STOOL_LOGS {
        uuid        id PK
        date        date
        timestamptz logged_at
        smallint    bristol_scores "array of 1-7, never empty"
        text        color "free text; chips from stool_options"
        text        floatation "free text; chips from stool_options"
        text        amount "1 pellet … More than 10 pellets; older rows may hold pieces"
        text        piece_amount "1–2 … More than 3 pieces, alongside any pellets"
        text        size "Small / Medium / Large"
        text        characteristics "array (Smelly / Sticky / Straining …)"
        text        hygiene "array: cleanliness grade(s) + method(s)"
        text        symptoms "array: movement-level symptoms"
        text        note
    }
    STOOL_OPTIONS {
        uuid    id PK
        text    kind "color / symptom / floatation / characteristic"
        text    label
        text    swatch "hex dot, color kind only"
        boolean is_archived "hidden from the picker"
    }
    WORKOUT_LOGS {
        uuid    id PK
        uuid    item_id FK
        date    date
        numeric weight_kg "unit per workout_items.unit"
    }
    WORKOUT_PLANS {
        uuid     id PK
        text     name
        date     start_date "a Monday, week 1"
        smallint weeks "null = ongoing"
        boolean  hold_on_miss
        boolean  is_active
        jsonb    lifts "[{itemId, baseKg, weeklyGainKg}]"
        jsonb    sessions "[{weekday, itemId, mode kg/percent, amount}]"
    }
    PERIOD_LOGS {
        uuid id PK
        date date "unique per user, row present = period day"
        text intensity "Light / Medium / Heavy / Super Heavy"
        text collection_methods "array"
    }
```

**Stool colour / symptom / floatation / characteristic chips are editable**
from Settings via `stool_options` (one table, `kind`-tagged). No rows for a
`kind` → the built-in `DEFAULT_STOOL_*` list; the first edit materializes
the whole default set as rows (like `doctor_specialties`). A logged value
is plain text on `stool_logs`, so hiding or renaming a chip never touches
past entries. `characteristics` replaced the old `is_smelly` / `is_sticky`
/ `is_straining` booleans on 2026-09-09.

**Workout plans store only the template.** A plan is one week of lifts per
weekday, each `+N kg` or `N %` of that lift's weekly base; each lift's base
rises by its own `weeklyGainKg` (in `lifts`) each week, and with `hold_on_miss` it stays put for a lift
after a finished week with a missed or short set of it. Every week's
targets are derived in `src/lib/workoutPlans.ts` from the plan plus
`workout_logs`. A set counts as done when that exercise has a log on that
date at or above the target, so plan sets are plain `workout_logs` rows.
Exercise ids sit in jsonb (no FK); the app skips one it can't resolve.

**Nothing about the cycle is stored** beyond the flagged period days.
Cycle length, current cycle day, period length, next-period predictions,
and the fertile-window / ovulation estimate (ovulation ≈ 14 days before
the predicted next period) are all derived from `period_logs` dates at
the app layer ([`src/lib/aggregations/cycle.ts`](../src/lib/aggregations/cycle.ts)
and the Log Cycle tab), using a recent-cycles window rather than all history.

## Coffee

A small reusable catalog plus a bespoke per-cup log — closer to
`stool_logs` than to the Food item/log shape, since a cup's fields
(café, price, brewing type/method, water temp, characteristics) don't
fit a generic numeric `value`. Direct-to-Supabase (`upsertDirect`/
`deleteDirect`) with a snapshot-cache for offline reads
([`src/lib/useCoffee.ts`](../src/lib/useCoffee.ts)), not the older
items/logs/diary IndexedDB mirror Food/Stool use.

```mermaid
%%{init: {"theme": "base", "themeVariables": {
  "primaryColor": "#eef5f3", "primaryBorderColor": "#5c8a7a",
  "primaryTextColor": "#24313a", "lineColor": "#7d9a90",
  "fontFamily": "Inter, -apple-system, sans-serif", "fontSize": "14px"
}}}%%
erDiagram
    COFFEE_ITEMS ||--o{ COFFEE_LOGS : "logged cups"

    COFFEE_ITEMS {
        uuid    id PK
        text    name "unique per user (case/whitespace-insensitive)"
        text    brand "typed once from Log → Coffee, not a managed list"
        text    notes "tasting notes for the bean/product"
        boolean is_archived
    }
    COFFEE_OPTIONS {
        uuid    id PK
        text    kind "brewing_type / brewing_method / characteristic"
        text    label
        boolean is_archived "hidden from the picker"
    }
    COFFEE_LOGS {
        uuid        id PK
        uuid        item_id FK
        date        date
        timestamptz logged_at
        text        cafe
        numeric     price
        text        brewing_type "free text; chips from coffee_options"
        text        brewing_method "free text; chips from coffee_options"
        smallint    water_temp_c
        text        characteristics "array; chips from coffee_options"
        text        note
    }
    COFFEE_SETTINGS {
        uuid user_id PK
        text currency "shown next to every price, e.g. \"zł\""
    }
```

**Brand lives on the coffee item, not a managed reference list.** Unlike
brewing type/method/characteristics (editable from Manage → Coffee, same
`kind`-tagged pattern as `stool_options`), a brand is typed once when a
coffee is first logged (Log → Coffee's search-with-no-match flow, same
convention as Food's inline "can't find it, add it") — Manage only
edits/archives coffees that already exist.

## Home tasks

Monthly counts behind Log → Home and Trends → Home. Direct-to-Supabase
with a snapshot cache ([`src/lib/useHomeTasks.ts`](../src/lib/useHomeTasks.ts)),
like Coffee. A shared task follows the household pair rule
(`is_household_member`); a personal one stays with its owner.

```mermaid
%%{init: {"theme": "base", "themeVariables": {
  "primaryColor": "#f6eef7", "primaryBorderColor": "#9d43a3",
  "primaryTextColor": "#24313a", "lineColor": "#b07cb4",
  "fontFamily": "Inter, -apple-system, sans-serif", "fontSize": "14px"
}}}%%
erDiagram
    HOME_TASKS ||--o{ HOME_TASK_ENTRIES : "logged batches"

    HOME_TASKS {
        uuid     id PK
        uuid     owner_id FK
        text     name
        text     category "free text, groups the rows"
        boolean  is_shared "false = personal, owner only"
        text     repeat "daily / weekdays / weekly / monthly / quarterly / twice-yearly"
        smallint per_period "times per repeat (1-9)"
        int      sort_order
        boolean  is_archived "hidden from Log, kept in the stats"
        text     note "under it on the printed sheet"
        smallint days "array, 0 = Monday; empty = every day"
        text     page "printed page; empty = its category"
        text     section "heading on that page"
        text     icon "picture on the sheet"
        boolean  print_only "on the sheet only, never counted in Home"
    }
    HOME_TASK_ENTRIES {
        uuid        id PK
        uuid        task_id FK
        uuid        person_id FK "who did it; null = both of you together"
        date        month "first day of the month it counts toward"
        numeric     amount "0 or more, in half steps"
        uuid        added_by FK "who logged it"
        timestamptz created_at
    }
    HOME_SHEET_PAGES {
        uuid        id PK
        uuid        owner_id FK "whoever first saved it"
        text        kind "daily / weekly / monthly / seasonal"
        text        name "the page's title"
        text        icon "tab picture"
        smallint    write_in "write-in rows, 0-4"
        timestamptz updated_at
    }
```

- A month's count is the sum of its entries; a month with none wasn't counted, and Trends leaves it out rather than treating it as 0.
- A `null` `person_id` (shared tasks only) is something you did together: it adds to each person's count, and Trends counts it once toward done of possible.
- Entries are write-once (no update policy): a mistake is deleted and logged again. Each is sent with `insertDirect` keyed by its id, so an offline add-then-delete cancels in the outbox.
- `note`, `days`, `page`, `section` and `icon` only shape the printed sheets; the counts and stats ignore them.
- `home_sheet_pages` holds a shared page's picture and write-in rows (a page is shared when any task on it is), so both partners print it alike; pair RLS on every row, newest row wins if both saved one. A personal page keeps them in `user_preferences.prefs.homeSheets.pages`.
- A task with entries can only be hidden; deleting one is refused in the app (the foreign key would cascade).
- RLS: tasks `auth.uid() = owner_id or (is_shared and is_household_member(owner_id))`, inserts as yourself. Entries join back to their task; an insert must have `added_by = auth.uid()` and be for yourself or your partner on a shared task, or for the owner on a personal one.

## Connect → Notes

Private messages between two linked accounts. This is the only part of the
schema where one user's action creates or reads a row about another user,
so it leans on two `security definer` functions instead of ordinary
policies.

```mermaid
%%{init: {"theme": "base", "themeVariables": {
  "primaryColor": "#eef1fa", "primaryBorderColor": "#4554a1",
  "primaryTextColor": "#24313a", "lineColor": "#7d8ec7",
  "fontFamily": "Inter, -apple-system, sans-serif", "fontSize": "14px"
}}}%%
erDiagram
    PARTNER_INVITES ||..o| PARTNER_LINKS : "redeem_partner_invite()"
    PARTNER_LINKS   ||--o{ NOTES         : "scopes who can message"
    NOTES           ||--o{ NOTES         : "thread_root_id replies"
    NOTES           ||--o{ NOTES         : "reply_to_id quotes"

    PARTNER_INVITES {
        uuid        id PK
        text        code "unique, 8 chars"
        uuid        created_by FK
        timestamptz expires_at "default now() + 7 days"
        uuid        redeemed_by FK
    }
    PARTNER_LINKS {
        uuid id PK
        uuid user_a_id FK
        uuid user_b_id FK
        text constraints "a != b, at most one link per user"
    }
    NOTES {
        uuid        id PK
        uuid        sender_id FK
        uuid        recipient_id FK
        uuid        thread_root_id FK "null = top-level note"
        text        category "note / reminder / appreciation / question"
        text        subject
        text        body
        timestamptz last_message_at "root row only"
        timestamptz sender_read_at "root row only"
        timestamptz recipient_read_at "root row only"
        boolean     favourited "sender_ + recipient_, shared, root only"
        uuid        reply_to_id FK "replies only: the message it quotes"
        text        tapback "sender_ + recipient_: each side's reaction to this message"
    }
```

- A **reply is just another `notes` row** with `thread_root_id` set — no
  replies table. The `last_message_at` / `*_read_at` / `*_favourited`
  columns are meaningful on the root row only; the
  `notes_touch_thread` trigger keeps them current as replies arrive, which
  is what makes a thread unread again for the other side without a
  read-receipt table.
- A reply can quote an earlier message in the thread (`reply_to_id`,
  `on delete set null`, so the quote just disappears if that message goes).
- Any message can carry a tapback from each partner (`sender_tapback` /
  `recipient_tapback`, one of heart, like, dislike, laugh, sad, kiss,
  cute); each side only writes its own column.
- `notes_lock_identity_columns` (BEFORE UPDATE trigger) rejects any change
  to `sender_id` / `recipient_id` / `thread_root_id` / `reply_to_id` after insert.
- Either participant can delete a conversation (`notes_delete_participant`);
  deleting the root removes it for both, and `thread_root_id … on delete
  cascade` takes the replies with it.
- `partner_links` has **no INSERT/UPDATE policy** — the only way a link is
  created is `redeem_partner_invite()`. Participants can SELECT their own
  link and DELETE it (unlink).

## Log → Notes / Reminders / Expiration (private)

The three private-organiser tabs after Journal on the Log page. One user,
standard owner-only RLS, written directly to Supabase (no offline/outbox).
The `/home` page has shared (partner) versions of all three — same
components, `household_*` tables (next section).

```mermaid
%%{init: {"theme": "base", "themeVariables": {
  "primaryColor": "#eef5f3", "primaryBorderColor": "#5c8a7a",
  "primaryTextColor": "#24313a", "lineColor": "#7d9a90",
  "fontFamily": "Inter, -apple-system, sans-serif", "fontSize": "14px"
}}}%%
erDiagram
    PERSONAL_TASKS ||--o{ PERSONAL_TASK_COMPLETIONS : "full history"
    PERSONAL_TASKS ||--o{ PERSONAL_TASK_SUBITEMS : "checklist"

    PERSONAL_NOTES {
        uuid id PK
        text title
        text body
    }
    PERSONAL_TASKS {
        uuid        id PK
        text        title
        text        notes
        timestamptz due_at "one-off: deadline / recurring: next occurrence"
        int         recurrence_days "null = one-off"
        timestamptz last_completed_at "denormalised latest completion"
        boolean     is_archived "retired from the active list"
        timestamptz reminder_sent_at "idempotency stamp for current due_at"
    }
    PERSONAL_TASK_COMPLETIONS {
        uuid        id PK
        uuid        task_id FK
        timestamptz completed_at
    }
    PERSONAL_TASK_SUBITEMS {
        uuid    id PK
        uuid    task_id FK
        text    title
        boolean is_done
        int     sort_order
    }
    PERSONAL_ITEMS {
        uuid id PK
        text name
        date expires_on
        int  remind_days_before
        timestamptz reminder_sent_at
    }
```

A reminder's own checklist — "Clean bathroom" with "Sink" / "Faucet" / …
underneath, like iOS Reminders' subtasks. Each sub-item is addressed by its
own client-generated id (same as `reminder_lists`), so an edit
upserts/deletes individual rows instead of replacing the whole set; checking
one off from Agenda's row list writes just that row.

`recurrence_days` null → one-off task (`last_completed_at` set = done, shown
in a "Done" section). Set → recurring: on every completion `due_at` moves to
`recurrence_days` after the completion day, at its previous time of day
(`nextRecurringDueAt`), `reminder_sent_at` clears so the next
occurrence reminds again, and the task never becomes permanently done.
`is_archived` moves a task into an "Archived" section without deleting its
history; "Undo" drops the newest completion row (and rewinds `due_at` for a
recurring task). `personal_items` has no relationships — a name+expiry-date
product. (`personal_notes` / `household_notes` are dormant tables — the Quick
notes tab was removed; existing rows still export.)

## Doctors

A personal history log of doctor appointments already attended (not a
scheduler). One user, standard owner-only RLS, written directly to Supabase.

```mermaid
%%{init: {"theme": "base", "themeVariables": {
  "primaryColor": "#eef5f3", "primaryBorderColor": "#5c8a7a",
  "primaryTextColor": "#24313a", "lineColor": "#7d9a90",
  "fontFamily": "Inter, -apple-system, sans-serif", "fontSize": "14px"
}}}%%
erDiagram
    DOCTORS ||--o{ DOCTOR_APPOINTMENTS : "visits"
    DOCTOR_APPOINTMENTS ||--o{ DOCTOR_APPOINTMENT_TASKS : "follow-up tasks"
    CARE_ENTRIES ||--o{ CARE_ENTRY_SPECIALTIES : "tagged to"
    DOCTOR_SPECIALTIES ||--o{ CARE_ENTRY_SPECIALTIES : "concerns"

    DOCTOR_SPECIALTIES {
        uuid id PK
        text name
        text name_key "generated, unique per user"
        date next_appointment_date "one per specialty, nullable"
        time next_appointment_time "optional; cleared when the date changes without a new time"
        boolean is_archived "hidden from the picker, reversible"
    }
    CARE_ENTRIES {
        uuid id PK
        date happened_on
        text kind "observation | note | decision"
        text title
        text body "nullable"
        date discussed_on "nullable; set = no longer to raise, kept in history"
    }
    CARE_ENTRY_SPECIALTIES {
        uuid entry_id FK
        uuid specialty_id FK
    }
    DOCTORS {
        uuid id PK
        text name
        text specialty "current specialty (denormalised string)"
        smallint rating "1-3, nullable; 1 = shown in red"
        text language "Polish / English / Spanish, nullable"
        text notes "free-text comment, nullable"
    }
    DOCTOR_APPOINTMENTS {
        uuid id PK
        uuid doctor_id FK
        text specialty "frozen copy from the doctor at logging time"
        timestamptz appointment_at
        text reason
        text follow_up_notes "markdown"
        text notes "markdown, separate comment field"
    }
    DOCTOR_APPOINTMENT_TASKS {
        uuid id PK
        uuid appointment_id FK
        text description
        date due_date "optional"
        timestamptz reminder_at "optional one-off push/email"
        timestamptz reminder_sent_at "cron idempotency guard"
        timestamptz completed_at "null = open"
    }
```

`doctor_specialties` is the managed picker list; a built-in default set
(`src/lib/doctors.ts`) shows until the user edits one, at which point the whole
set is materialized as rows and the rows win from then on — same rule as item
categories. Each row can be renamed, archived (`is_archived` — kept out of the
picker but reversible; a historical appointment keeps its own frozen specialty
string so nothing is lost) or deleted, all from the Manage page. The table also
holds the single next-appointment date per specialty — deliberately not on
`doctors` or `doctor_appointments`, so several doctors in one specialty still
share one "next visit" date. Each appointment copies
the doctor's specialty at logging time and never rewrites it, so specialty
history stays accurate after a doctor's specialty is corrected.
`doctor_appointments → doctors` is `on delete restrict` (deleting an
appointment never removes the doctor); `doctor_appointment_tasks →
doctor_appointments` is `on delete cascade`. A `reminder_at` that has passed
is sent once by the reminder cron (phase 2). `follow_up_notes` and `notes` are
both stored as markdown, edited with the shared `MarkdownField` toolbar and
rendered with `MarkdownContent` (same editor as Journal) — `reason` stays
plain text. `doctors.notes` is a plain-text comment, edited inline from its
row in Manage.

`care_entries` is a separate dated timeline (Health → Visits, the "Before your next
visit" section, grouped by kind — decisions and notes shown ahead of
observations, since observations are logged far more often and would
otherwise bury the rest under sheer recency) of things to remember between
visits — an `observation` you noticed,
a `decision` you made about your care (a dose change, a treatment started or
stopped; the reasoning goes in `body`), or a plain `note`. Each entry is tagged to
any number of specialties through the `care_entry_specialties` join (both FKs
`on delete cascade`), so it reads whole or filtered to one specialty's context.
An optional `remind_on` date sends a one-off push/email when it arrives (recheck a
result, see how a change is going) — `reminder_sent_at` is the once-only guard,
same phase-2 reminder-cron mechanism as `doctor_appointment_tasks`; editing the
date in the app clears the guard to re-arm it. A `decision` entry may also carry
`supplement_item_id` — the supplement it explains ("why am I on this / this
dose"). Composite FK `(user_id, supplement_item_id) → supplement_items(user_id,
id)` `on delete set null`, so it can't cross the user boundary and removing the
supplement just unlinks it. Surfaced as a chip on the Visits row and, on the
supplement's own Settings row, as the latest linked decision's title (body on
demand) with a count of any older ones. Any entry can also link Google Drive
files through `care_entry_files` (natural key `(entry_id, drive_file_id)`,
`on delete cascade`, write-once like the specialty tags) — a pointer plus the
metadata the UI renders (`name`, `mime_type`, `web_view_link`, `icon_link`),
never the file itself. The file comes from either the Drive browser (an
existing file, `drive.metadata.readonly` scope) or an upload into a "Lauva
attachments" folder in the user's Drive (`drive.file` scope). Shown on the
Visits row as chips that open the file in Drive. Blood/lab results went their
own way (below).

`lab_panels` / `lab_markers` / `lab_results` back the Medical page's **Results**
tab — a blood-results tracker. A `lab_marker` is one measurement followed over
time (TSH, Ferritin); its `unit`, optional `ref_low` / `ref_high` lab reference
range, and optional `optimal_low` / `optimal_high` personal target band live on
the marker, and each `lab_result` is one dated `value`. The Overview reads a
value against its optimal range where one is set, otherwise the reference range
(`effectiveRange` in `aggregations/labs`), so "below optimal" surfaces a value
that clears the lab range but misses the target. Markers
group into user-named `lab_panels` (Hormones, Liver…) via `lab_markers.panel_id`
(composite FK `(user_id, panel_id) → lab_panels(user_id, id)`, `on delete set
null` — deleting a panel ungroups its markers); `lab_results → lab_markers` is
`on delete cascade`. Owner-only, plain `auth.uid() = user_id`. The Results tab
(`LabsOverview`, all `useLabs` with no extra query) is the marker list — each
marker a range bar whose normal band (optimal where set, else the lab range)
sits in the same place on every row, with its value, unit and an H/L flag in
aligned columns, grouped by panel or A–Z, with a time-window control and an
Average/Last choice; a marker's detail
adds its trend, window stats and history. Values are entered from that detail
(**Add**) one at a time, or a whole blood draw at once from the **Add
results** batch view (one date and lab, a value per marker — one `lab_results`
row each, written through the offline outbox like the rest of the direct
features). A new marker gets a slim quick-add on the Results tab (`MarkerForm`
`fields="basic"` — name, unit, panel); marker and panel definition — ranges,
renames, units, panel icons/colours, grouping, delete — is managed from the
Settings page's **Lab results** card.

`blood_pressure` / `weight_logs` back the Medical page's **Vitals** tab. Unlike lab
results these are taken more than once a day, so the timestamp is `measured_at
timestamptz`, not a `date`. A `blood_pressure` row is one paired reading —
`systolic`, `diastolic`, optional `pulse` — with a single `note`; a `weight_logs`
row is one `kg` value with a `note`. Two purpose-named tables rather than a generic
`vitals(kind, value)` — they read differently and are never queried together.
Owner-only, direct-to-Supabase, same class as `care_entries` / `lab_*`. The
Vitals tab classifies each blood-pressure reading with the ACC/AHA 2017
categories (Normal / Elevated / Stage 1 / Stage 2) plus Low (under 90/60), shown
for reference only; the chart marks low readings most prominently.
`weight_target` is one optional goal range per user (`user_id` primary key —
the client upserts on it, deletes by it) with `low_kg` / `high_kg`; it shades
a band on the weight chart, nothing more. It is set and cleared from the
Settings page; the Vitals tab shows it read-only.

### Offline for the direct-to-Supabase tables

These have no full IndexedDB mirror. Reads are cached as per-hook snapshots
(`snapshots` store); writes fall back to the shared outbox via
`src/lib/supabase/directWrite.ts`:

- `upsertDirect` — a create, or an edit of an owner-only row.
- `updateDirect` — an edit of a pair-visible row (`household_*`, `wishlist_*`):
  a plain `update`, queued as an `"update"` outbox op, because the split
  `insert_own` / `update_pair` RLS rejects an upsert of the partner's row.
- `insertDirect` — a write-once row (`care_entry_specialties`,
  `*_task_completions`): `ON CONFLICT DO NOTHING` (`"insert"` op), so a
  redelivered send is a no-op, not a dead-letter. `household_task_completions`
  has no update policy on purpose (a completion is immutable), so it needs this;
  the others get the same idempotency for free.
- `deleteDirect` / `deleteWhereDirect` — a delete by id, or by a column match
  for a row with no surrogate id (`care_entry_specialties` keyed on
  `(entry_id, specialty_id)`, `*_task_completions` on `(task_id, completed_at)`
  — the same key `insertDirect` uses, so an offline add-then-remove cancels).

Parent-and-children creates (an appointment + its tasks, a care entry + its
specialty tags) enqueue the parent first — the outbox drains oldest-first, so
the FK holds. Wired: `journal_entries`, `personal_items` / `personal_tasks` /
`personal_task_completions`, `reminder_lists`,
`blood_pressure` / `weight_logs` / `weight_target`, `color_palette`, `doctors` / `doctor_specialties` /
`doctor_appointments` / `doctor_appointment_tasks`, `care_entries` /
`care_entry_specialties` / `care_entry_files`, `lab_panels` / `lab_markers` / `lab_results`,
`wishlist_*`, `household_*`, `notes`. Messages toggles send only my own
read/archive state columns (never an identity column, so the
`notes_lock_identity_columns` trigger stays happy); `fetchThreadMessages` caches
per thread so a thread opened before still reads offline. Every direct feature
now works offline for reads and writes.

## Reminders → Home

The same three concepts, shared with a linked partner. Reuses Connect's
`partner_links` pairing via the `is_household_member(target_user_id)` SQL
helper — no separate "share" step, no FK to `partner_links`.

```mermaid
%%{init: {"theme": "base", "themeVariables": {
  "primaryColor": "#eef1fa", "primaryBorderColor": "#4554a1",
  "primaryTextColor": "#24313a", "lineColor": "#7d8ec7",
  "fontFamily": "Inter, -apple-system, sans-serif", "fontSize": "14px"
}}}%%
erDiagram
    HOUSEHOLD_TASKS ||--o{ HOUSEHOLD_TASK_COMPLETIONS : "full history"
    HOUSEHOLD_TASKS ||--o{ HOUSEHOLD_TASK_SUBITEMS : "checklist"

    HOUSEHOLD_NOTES {
        uuid id PK
        uuid owner_id FK
        text title
        text body
    }
    HOUSEHOLD_TASKS {
        uuid        id PK
        uuid        owner_id FK
        text        title
        timestamptz due_at
        int         recurrence_days "null = one-off"
        timestamptz last_completed_at
        uuid        last_completed_by FK "who completed it"
        uuid        assigned_to FK "null = either of you"
        boolean     is_archived
        timestamptz reminder_sent_at
    }
    HOUSEHOLD_TASK_COMPLETIONS {
        uuid        id PK
        uuid        task_id FK
        uuid        completed_by FK
        timestamptz completed_at
    }
    HOUSEHOLD_TASK_SUBITEMS {
        uuid    id PK
        uuid    task_id FK
        text    title
        boolean is_done
        int     sort_order
    }
    HOUSEHOLD_ITEMS {
        uuid id PK
        uuid owner_id FK
        text name
        date expires_on
        int  remind_days_before
        timestamptz reminder_sent_at
    }
```

Same one-off-vs-recurring shape as Personal, plus `last_completed_by` /
`assigned_to` so the UI can show who did it and who it's for.
`household_items` is the product-expiration tracker — standalone, no
relationship to the others. `household_codes` (discount/promo codes, not
diagrammed above) is another standalone board on the same page.
`household_task_subitems` has no `owner_id` of its own — same
join-back-to-the-parent-task RLS as `household_task_completions`, but with
an update policy too since checking a sub-item off is an ordinary edit, not
an immutable log entry.

`wishlist_categories` / `wishlist_items` back the Wishlist board: a
category is a name plus an optional `icon` / `color` (an icon key and a
colour key, see below), an item is one URL plus a title
(fetched by the `fetch-link-metadata` Edge Function, or typed) and an
optional note. `wishlist_items.category_id` cascades on category delete.
A category with no `icon` / `color` falls back to a heart glyph and a
position-keyed accent. All the household tables use the pair RLS shape
below.

The same `icon` / `color` pair — same keys, same "both null falls
back to the page's hardcoded look" rule — also lives on `reminder_lists`,
`wishlist_categories`, `doctor_specialties`, `lab_panels` and `categories`,
all set from their own Settings row via the shared `ui/IconColorPicker.tsx`. `icon` is one of Lauva's own
glyphs in `customIcons.tsx` (searchable by the synonyms in `ICON_SEARCH`) or
`lucide:<name>` for any of the ~1,600 Lucide icons; `color` is a brand-hue
key (`series-1` …) or a free `#rrggbb` hex. Hexes the person saves go in
`color_palette` — one row per user (`user_id` primary key, upserted whole)
with `colors text[]` (lowercase `#rrggbb`, at most 24, oldest first) — and
show as "Your colours" in every picker; picking a new colour with + adds it
there and applies it in one step. On
`categories`, the picker shows on the Settings category chip (materializing
the row on first edit, like any other category change) **and** tints that
category's header on the Log page — the Food grid, the Symptoms / Supplements
/ Habits list, and the Workout list — but only where a colour is actually
set; an unset category keeps its built-in look (`colorForCategorySlot`'s
per-slot rainbow for Food, the domain accent elsewhere). The Trends
dashboards are untouched.

`health_import_tokens` has the same shape and rules: one per account, for
the iOS Shortcut that POSTs a day's walking minutes, steps, weight and
blood pressure from Apple Health to the `health-import` Edge Function. The
function writes `workout_logs` rows (Walking, and a Steps exercise with
unit `steps` it creates on first use) and `weight_logs` / `blood_pressure`
readings at midday, each with an id derived from (user, kind, date), so
each day has one imported entry per kind that a re-run overwrites and a 0
deletes. A backfill sends the same fields per day as a `days` list (or the day objects alone, joined by commas or new lines), with a date repeated only for different fields (iPhone `steps`, Watch `watchsteps`; the day keeps the higher steps).

`wishlist_share_tokens` (one row per account, `unique (owner_id)`) is a
capture token for a phone Share Sheet shortcut: iOS has no PWA share
target, so the shortcut POSTs a link to the `wishlist-share` Edge
Function with the token instead of a session. Strictly owner-only RLS —
the function reads it with the service-role key and inserts the item as
that owner. Optional `for` / `title` / `list` query params from the
shortcut set the recipient, title (else fetched) and target list
(matched case-insensitively, created if new; defaults to "Saved from
phone"). Regenerating is a delete + insert, so there's no UPDATE policy.

## Infrastructure tables

| Table | Purpose |
|---|---|
| `push_subscriptions` | One row per device (`user_id`, `endpoint`) — the Web Push endpoint/keys/timezone for each device that enabled notifications. A user can have several rows; every one of theirs gets pushed to. Read by the reminder cron with the service-role key. |
| `habit_reminders` | Settings → Log reminders: an optional daily `reminder_time` per (`user_id`, `domain`) — one of the eight `TrackedDomain`s (`food` / `outcome` / `supplement` / `habit` / `stool` / `workout` / `cycle` / `coffee`). Same `reminder_time` / `reminder_last_sent_date` shape as `supplement_items`/`habit_items`, but resolved once anything in that domain is logged that day, not any one item. Row absence = no reminder for that domain. |
| `journal_entries` | Notes → Journal: a freeform diary (`date`, optional `title`, `body` stored as Markdown). Unrelated to the per-item `*_diary` tables. Written directly to Supabase. |
| `notes_digest_state` | One row per user — `last_sent_date` for the daily unread-notes digest email. Written only by the cron (service role); a client only reads its own row. |

## RLS shapes

| Tables | `using` / `with check` |
|---|---|
| All tracked-domain, standalone-log, `personal_*`, `doctor_*`, `care_ent*`, `lab_*`, vitals (`blood_pressure` / `weight_logs` / `weight_target`), `color_palette`, and infra tables | `auth.uid() = user_id` (SELECT only for `notes_digest_state` — the cron does every write) |
| `partner_invites` | `auth.uid() = created_by` |
| `partner_links` | SELECT/DELETE only: `auth.uid() in (user_a_id, user_b_id)` — no INSERT/UPDATE (created via `redeem_partner_invite()`) |
| `notes` | SELECT/UPDATE: `auth.uid() in (sender_id, recipient_id)`. INSERT: must be yourself, to your actual linked partner, into a thread you're part of. No DELETE. |
| `household_notes` / `household_tasks` / `household_items` / `household_codes` / `household_task_completions` / `wishlist_categories` / `wishlist_items` | `auth.uid() = owner_id or is_household_member(owner_id)` — visible and editable by the creator and their one linked partner. INSERT must be as `owner_id = auth.uid()`; `wishlist_items` also checks the target category is one you can see. |
| `home_sheet_pages` | Pair rule on every row (only shared pages live here); inserts as yourself. |
| `home_tasks` / `home_task_entries` | Shared tasks follow the pair rule above, personal ones `auth.uid() = owner_id`; entries join back to their task, are logged as yourself and may only be for you or your partner (see Home tasks). |
| `wishlist_share_tokens` | SELECT/INSERT/DELETE only, `auth.uid() = owner_id` — personal, never pair-visible. |
| `health_import_tokens` | Same as `wishlist_share_tokens`. |

## Functions & triggers

| Name | Kind | Role |
|---|---|---|
| `redeem_partner_invite(text)` | `security definer` fn | Redeems an invite code → creates the `partner_links` row + marks the invite. Enforces every business rule (expired, already redeemed, own code, either side already linked). |
| `get_partner_email()` | `security definer` fn | Returns just the linked partner's email (the only identity Lauva has). `auth.users` isn't client-queryable otherwise. |
| `is_household_member(uuid)` | `security invoker` fn | True if the caller is linked to the given user via `partner_links`. Used in every Home RLS policy. |
| `notes_touch_thread()` | AFTER INSERT trigger | Keeps a thread root's `last_message_at` / `*_read_at` current on every insert into the thread. |
| `notes_lock_identity_columns()` | BEFORE UPDATE trigger | Rejects post-insert changes to `sender_id` / `recipient_id` / `thread_root_id`. |

Email goes out only from the `reminder-cron` Edge Function
(service role): due reminders, and a once-a-day unread-notes digest gated by
`notes_digest_state`. Notes never send a mail per message — a sent message
instead triggers an immediate web push to the recipient via the `notify-note`
Edge Function (client-invoked on send); the digest is the fallback for users
without push.

## Preferences

`user_preferences` — one row per user (`user_id` primary key, upserted
whole, direct-to-Supabase like `color_palette`) with `prefs jsonb`, the
account-wide settings every device shares
([`src/lib/usePreferences.ts`](../src/lib/usePreferences.ts)):

| Key | What |
|---|---|
| `orders` | Custom order per list, as ordered keys: `domains` (Log/Trends tabs), `reminderLists`, `wishlistLists`, `labPanels` (ids), `doctorTypes` (lowercase names), `coffee:<kind>` / `stool:<kind>` (option ids). Unlisted entries follow in their normal order (`applyOrder`). |
| `domainVisibility` | Settings → Visible sections: explicit show/hide per tracked section; absent = automatic (shows once it has data, or while the account is empty). |
| `defaultTime` | "HH:MM" a new date picks up before a time is chosen; absent = the next full hour. |
| `appearance` | Settings → Appearance: `theme` (`light`/`dark`/`system`), `light` and `dark` palette ids. Each device also caches it in localStorage so the first paint needs no fetch. |
| `foodTargets` | Settings → Food targets: `diet` (`everything`/`pescatarian`/`vegetarian`/`vegan`, a starting point) and `groups`, each food group changed from that diet's default as `{ mode, perWeek }` — `mode` is `min` (at least), `max` (at most) or `off`; `perWeek` is meals a week (1–28), counting each meal that included the group. Groups: `vegetables`, `fruit`, `legumes`, `grains` (whole grains), `nuts_seeds`, `fish`, `fats`, `meat` (red & processed), `poultry`, `eggs`, `dairy`, `sweets` (sweets and added sugar). An older `perWeek` map (a number per group, `0` = off) is still read. Resolved by `resolveAllFoodTargets` in `src/lib/foodTargets.ts`. |
| `itemSchedules` | Settings → a supplement's or habit's Schedule, keyed by item id: `{ kind: "weekly", times }` (1–6× a week), `{ kind: "days", days }` (Monday-based weekday indexes 0–6), `{ kind: "none" }` (a habit with No schedule) or `{ kind: "as-needed" }` (a supplement taken As needed). Absent = every day. Trends measures adherence against it (`src/lib/aggregations/schedule.ts`); `none` and `as-needed` are never scored or reminded daily, and are only ever set explicitly in Settings. |
| `slotTimes` | Settings → Usual times: "HH:MM" per meal (`Breakfast`, `Lunch`, `Snack`, `Dinner`). An entry logged for another meal or a past day starts at that time. Only changed slots are stored; the rest use `DEFAULT_SLOT_TIMES` in `src/lib/logCandidates.ts`. |
| `hiddenPatternLinks` | Trends → Patterns links marked "Not related", as `{ symptom, trigger }` pairs; never tested or shown again until unhidden in Settings → Hidden links. |
| `hiddenSeasonalPicks` | Log → In season picks marked hidden, as normalized food names. |
| `homeNames` | Settings → Home: `me` and `partner`, the names Log and Trends → Home show; absent = "You" / "Partner". |
| `labNameLanguage` | Health → Results: `pl` or `en` — panel and marker names shown in Polish or English through the fixed dictionary in `src/lib/labNames.ts` (display only; stored names never change). Absent = `pl`. |

Categories keep their order in `categories.sort_order` instead (above).

## Not in Postgres

- **The PWA app-shell cache** (`public/sw.js`) is separate from both
  Supabase and the IndexedDB data cache.
- **The direct-feature read snapshots** (`snapshots` store in the
  `health-analytics` IndexedDB db) — one row per hook holding its
  last-fetched shaped result, so Medical / Agenda / Wishlist / Notes /
  Messages render offline. A cache of Supabase data, never a source of
  truth; keyed by `${userId}:${feature}`, cleared on sign-out.
