-- Lauva's Supabase schema.
--
-- Run this once in a fresh project's SQL editor (Dashboard -> SQL Editor)
-- before pointing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY
-- at it. Every table is scoped per-user via row-level security: a signed-in
-- user only ever sees their own rows, and `user_id` defaults to `auth.uid()`
-- so the app never has to pass it explicitly on insert.
--
-- One item table, one log table, and one diary table per tracked type
-- (food/supplement/habit/symptom), plus a shared `categories` table each
-- item type's rows point into. Every foreign key between user-owned tables
-- is a composite key on (user_id, id) — not just id — so a row can never
-- reference a parent row belonging to a different user regardless of RLS;
-- the category foreign keys additionally carry item_type, so e.g. a
-- supplement item can't reference a habit category. Stool is the one
-- outlier: its own `stool_logs` table (one row per bowel movement) with
-- no item/category dimension at all, rather than a symptom.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_type text not null check (item_type in ('food', 'supplement', 'habit', 'symptom', 'workout')),
  name text not null,
  name_key text generated always as (lower(trim(name))) stored,
  -- Optional per-category icon key / colour (same customIcons.tsx keys the
  -- other groupings use: a Lauva glyph, `lucide:<name>`, a brand-hue key or
  -- a `#rrggbb` hex). Null falls back to the built-in look.
  icon text,
  color text,
  -- Position the user dragged the category to in Settings; null sorts A–Z
  -- after the arranged ones.
  sort_order integer,
  unique (user_id, item_type, name_key),
  unique (user_id, id, item_type)
);

create table public.food_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null,
  name_key text generated always as (lower(trim(name))) stored,
  item_type text not null default 'food' check (item_type = 'food'),
  category_id uuid not null,
  is_archived boolean not null default false,
  created_date date,
  updated_at timestamptz not null default now(),
  unique (user_id, name_key),
  unique (user_id, id),
  foreign key (user_id, category_id, item_type) references public.categories (user_id, id, item_type) on delete restrict
);

create table public.supplement_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null,
  name_key text generated always as (lower(trim(name))) stored,
  item_type text not null default 'supplement' check (item_type = 'supplement'),
  category_id uuid not null,
  is_archived boolean not null default false,
  created_date date,
  updated_at timestamptz not null default now(),
  -- Local wall-clock time-of-day; null means no reminder is set. Read by
  -- reminder-cron, written by the app whenever this changes.
  reminder_time time,
  -- Local date this item's reminder last sent or resolved (already logged)
  -- — the per-item dedupe guard, reset to null whenever reminder_time
  -- itself changes so a same-day retime isn't suppressed by an earlier
  -- send. Never touched by a plain rename/archive/category-change upsert;
  -- see src/lib/supabase/sync.ts's setItemReminderTimeAndSync.
  reminder_last_sent_date date,
  unique (user_id, name_key),
  unique (user_id, id),
  foreign key (user_id, category_id, item_type) references public.categories (user_id, id, item_type) on delete restrict
);

create table public.habit_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null,
  name_key text generated always as (lower(trim(name))) stored,
  item_type text not null default 'habit' check (item_type = 'habit'),
  category_id uuid not null,
  is_archived boolean not null default false,
  created_date date,
  updated_at timestamptz not null default now(),
  reminder_time time,
  reminder_last_sent_date date,
  unique (user_id, name_key),
  unique (user_id, id),
  foreign key (user_id, category_id, item_type) references public.categories (user_id, id, item_type) on delete restrict
);

create table public.symptom_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null,
  name_key text generated always as (lower(trim(name))) stored,
  item_type text not null default 'symptom' check (item_type = 'symptom'),
  category_id uuid not null,
  is_archived boolean not null default false,
  created_date date,
  updated_at timestamptz not null default now(),
  unique (user_id, name_key),
  unique (user_id, id),
  foreign key (user_id, category_id, item_type) references public.categories (user_id, id, item_type) on delete restrict
);

-- Which exercises exist, their category, and archive state — the registry
-- Manage/the Log page's Workout tab read to know what to offer, exactly
-- like every other item type. `workout_logs.item_id` is a real foreign key
-- to this table (see workout_logs below), same pattern as food/supplement/
-- habit/symptom items and their logs — renaming an exercise here relabels
-- its history, same as renaming any other item. No reminder_time/
-- reminder_last_sent_date — reminders don't apply to workouts.
create table public.workout_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null,
  name_key text generated always as (lower(trim(name))) stored,
  item_type text not null default 'workout' check (item_type = 'workout'),
  category_id uuid not null,
  is_archived boolean not null default false,
  created_date date,
  updated_at timestamptz not null default now(),
  -- What a workout_logs.weight_kg value means for this exercise — kg for
  -- strength work, minutes for a timed session (yoga, a run), reps for a
  -- bodyweight count, or anything else typed in on Manage. Free text, not
  -- constrained to those three — they're just the built-in starting
  -- suggestions. Defaults to 'kg' since every exercise before units
  -- existed was strength work.
  unit text not null default 'kg',
  unique (user_id, name_key),
  unique (user_id, id),
  foreign key (user_id, category_id, item_type) references public.categories (user_id, id, item_type) on delete restrict
);

-- A food product is a named bundle of ingredients (e.g. a bought smoothie)
-- that logs each ingredient at once instead of one at a time. Same shape as
-- food_items — a per-user name, archivable, never force-deleted.
create table public.food_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  name_key text generated always as (lower(trim(name))) stored,
  -- Where it's from, e.g. "Maczfit" — shown alongside its ingredients.
  brand text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name_key),
  unique (user_id, id)
);

-- The ingredient list for one product — a plain join to food_items, no
-- quantity (a logged food is always "one occurrence", same as everywhere
-- else in Food; see food_logs.value). Cascades with the product; an
-- ingredient item itself can't be deleted while a product still lists it,
-- same on-delete-restrict rule as every other food_items reference.
create table public.food_product_ingredients (
  user_id uuid not null default auth.uid() references auth.users(id),
  product_id uuid not null,
  item_id uuid not null,
  sort_order smallint not null default 0,
  primary key (user_id, product_id, item_id),
  foreign key (user_id, product_id) references public.food_products (user_id, id) on delete cascade,
  foreign key (user_id, item_id) references public.food_items (user_id, id) on delete restrict
);

-- A meal worth making again: its foods with optional amounts, the steps,
-- and how much it's liked. Often saved straight from a logged meal.
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  meal_tag text,
  rating smallint check (rating between 1 and 5),
  steps text[] not null default '{}',
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

-- One food in a recipe, with an optional amount (e.g. 200 g, 1 tbsp).
create table public.recipe_ingredients (
  user_id uuid not null default auth.uid() references auth.users(id),
  recipe_id uuid not null,
  item_id uuid not null,
  amount numeric check (amount > 0),
  unit text check (unit in ('g', 'ml', 'pcs', 'tsp', 'tbsp', 'cup')),
  sort_order smallint not null default 0,
  primary key (user_id, recipe_id, item_id),
  foreign key (user_id, recipe_id) references public.recipes (user_id, id) on delete cascade,
  foreign key (user_id, item_id) references public.food_items (user_id, id) on delete restrict
);

create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  value numeric,
  meal_tag text,
  -- Set when this log was created by logging a product rather than the
  -- ingredient directly — purely descriptive, never required. Deleting the
  -- product only clears this on its past logs, never touches them otherwise.
  product_id uuid,
  updated_at timestamptz not null default now(),
  foreign key (user_id, item_id) references public.food_items (user_id, id) on delete restrict,
  foreign key (user_id, product_id) references public.food_products (user_id, id) on delete set null
);

-- One note per meal occurrence (date + meal tag), not per ingredient —
-- lets the Log page show "Breakfast: Eggs, Banana, Milk" as one group with
-- its own note instead of one per food_logs row. Keyed by the natural
-- (user, date, meal_tag) rather than a joined food_logs id, so the note
-- survives ingredients being freely added/removed and gives a stable join
-- key for meal-level Trends work later.
create table public.meals (
  user_id uuid not null default auth.uid() references auth.users(id),
  date date not null,
  meal_tag text not null,
  note text,
  -- How much the meal was liked, 1–5; feeds "Combos I love" on Recipes.
  rating smallint check (rating between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (user_id, date, meal_tag)
);

create index meals_user_date_idx on public.meals (user_id, date);

-- One mood and energy check-in per day from Log → Summary, each 1 (low) to
-- 5 (high); either can be left unset. Read by Trends → Patterns (low mood /
-- low energy as outcomes) and Trends → Cycle (by phase).
create table public.checkins (
  user_id uuid not null default auth.uid() references auth.users(id),
  date date not null,
  mood smallint check (mood between 1 and 5),
  energy smallint check (energy between 1 and 5),
  overwhelm smallint check (overwhelm between 1 and 5),
  note text,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

create table public.supplement_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  value numeric,
  -- One row per dose; a day's dose count is its row count. Some rows carry
  -- a Morning/Afternoon/Night tag; Log's taps leave it null.
  meal_tag text,
  updated_at timestamptz not null default now(),
  foreign key (user_id, item_id) references public.supplement_items (user_id, id) on delete restrict
);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  value numeric,
  updated_at timestamptz not null default now(),
  foreign key (user_id, item_id) references public.habit_items (user_id, id) on delete restrict
);

create table public.symptom_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  value numeric,
  updated_at timestamptz not null default now(),
  foreign key (user_id, item_id) references public.symptom_items (user_id, id) on delete restrict
);

create table public.food_diary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  content text,
  title text,
  updated_at timestamptz not null default now(),
  unique (user_id, item_id, date),
  foreign key (user_id, item_id) references public.food_items (user_id, id) on delete restrict
);

create table public.supplement_diary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  content text,
  title text,
  updated_at timestamptz not null default now(),
  unique (user_id, item_id, date),
  foreign key (user_id, item_id) references public.supplement_items (user_id, id) on delete restrict
);

-- Paper log (prefs.supplementTracking = "paper"): a supplement's day
-- entered from the printed sheet. The doses are ordinary supplement_logs
-- rows; a row here says that supplement's day was tracked on paper, so with
-- no dose it was not taken. No row is written where the supplement already
-- had a record. Deleting a supplement with no doses takes its rows with it.
create table public.supplement_paper_days (
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id, date),
  foreign key (user_id, item_id) references public.supplement_items (user_id, id) on delete cascade
);

create table public.habit_diary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  content text,
  title text,
  updated_at timestamptz not null default now(),
  unique (user_id, item_id, date),
  foreign key (user_id, item_id) references public.habit_items (user_id, id) on delete restrict
);

create table public.symptom_diary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  content text,
  title text,
  updated_at timestamptz not null default now(),
  unique (user_id, item_id, date),
  foreign key (user_id, item_id) references public.symptom_items (user_id, id) on delete restrict
);

-- One note per exercise per day — item_id is workout_items, not a specific
-- workout_logs row, same "shared across however many entries that day" rule
-- as every other diary table (see food_diary's own comment upstream).
create table public.workout_diary (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  content text,
  title text,
  updated_at timestamptz not null default now(),
  unique (user_id, item_id, date),
  foreign key (user_id, item_id) references public.workout_items (user_id, id) on delete restrict
);

create table public.stool_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  date date not null,
  logged_at timestamptz not null default now(),
  -- One bowel movement can include more than one consistency (e.g. both a
  -- Type 1 and a Type 3 piece), so this is an array, not a single value.
  -- Always non-empty: a day with no bowel movement is simply no row, not a
  -- typeless one.
  bristol_scores smallint[] not null
    check (cardinality(bristol_scores) > 0 and bristol_scores <@ array[1,2,3,4,5,6,7]::smallint[]),
  -- Free text (like `symptoms` below): the offered chips come from
  -- stool_options, but an imported or since-hidden value stays intact.
  color text,
  -- Null means neither observed — a normal sinking stool isn't itself
  -- trackable, only the two notable states are.
  floatation text,
  -- How many pellets and how many pieces (a movement can have both), and how
  -- big they were — one pick each, null when not logged. A row without a
  -- piece_amount may hold its piece count in amount.
  amount text check (amount in ('1 pellet', '2–3 pellets', '4–6 pellets', '7–9 pellets', '10+ pellets', '1–2 pieces', '3 pieces', '4+ pieces')),
  piece_amount text check (piece_amount in ('1–2 pieces', '3 pieces', '4+ pieces')),
  size text check (size in ('Small', 'Medium', 'Large')),
  -- Properties of the stool / the act itself, as opposed to symptoms below
  -- (Smelly / Sticky / Straining by default; editable via stool_options).
  -- Was three booleans until 2026-09-09.
  characteristics text[] not null default '{}'::text[],
  -- Paper-cleanliness grade(s) and/or non-paper method(s) as one flat set,
  -- so "Paper – dirty" and "Water and soap" can both apply to one movement.
  -- Replaces the old single-value paper_cleanliness column.
  -- The offered words come from stool_options, like symptoms.
  hygiene text[] not null default '{}'::text[],
  -- Symptoms belonging to this bowel movement — cramps, urgency, mucus,
  -- burning, etc. General symptoms (bloating, fatigue, …) are logged as
  -- ordinary symptom_logs instead. Free text, same reasoning as
  -- period_logs.collection_methods: an imported value stays intact even if
  -- the app no longer offers it as a chip.
  symptoms text[] not null default '{}'::text[],
  time_on_toilet_minutes smallint check (time_on_toilet_minutes between 1 and 60),
  -- The minutes are the least it took: 30 with this is "30+".
  time_on_toilet_or_more boolean not null default false,
  note text,
  -- Provenance tag for bulk-imported history ('sheet' / 'app-backup') —
  -- null for anything logged in the app.
  import_source text,
  updated_at timestamptz not null default now()
);

-- The chips offered in the Stool tab's colour / symptom / floatation /
-- characteristic pickers, editable from Settings. When a user has no rows
-- for a `kind`, the app shows a built-in default list (see
-- `DEFAULT_STOOL_*` in types.ts); the first edit materializes the whole
-- default set as rows (like doctor_specialties). Hiding a row keeps it off
-- the picker without touching any stool_logs that already used its label.
-- `swatch` is the hex dot for the `color` kind, null for the others.
-- Owner-only, direct-to-Supabase.
create table public.stool_options (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  kind text not null check (kind in ('color', 'symptom', 'floatation', 'characteristic', 'paper', 'washed')),
  label text not null check (char_length(trim(label)) > 0),
  swatch text,
  sort_order int not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, kind, label)
);

create index stool_options_user_kind_idx on public.stool_options (user_id, kind, sort_order);

-- Coffee: a small reusable catalog (one row per distinct coffee — the
-- brand lives here, entered once when the coffee is first logged, not a
-- managed reference list) plus a bespoke per-cup log, same standalone
-- shape as stool_logs rather than the generic ItemType/categories
-- machinery — Coffee's fields (café, price, brewing type/method, water
-- temp, characteristics) don't fit a generic numeric `value`.
create table public.coffee_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  name_key text generated always as (lower(trim(name))) stored,
  brand text,
  notes text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name_key),
  unique (user_id, id)
);

-- Brewing type / brewing method / characteristic chips — same editable
-- pattern as stool_options (a kind + label + sort_order, defaults shown
-- until the user customises them; see defaultCoffeeOptions()).
create table public.coffee_options (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  kind text not null check (kind in ('brewing_type', 'brewing_method', 'characteristic')),
  label text not null check (char_length(trim(label)) > 0),
  sort_order int not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, kind, label)
);

create index coffee_options_user_kind_idx on public.coffee_options (user_id, kind, sort_order);

create table public.coffee_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  item_id uuid not null,
  date date not null,
  logged_at timestamptz not null default now(),
  cafe text,
  price numeric(6, 2),
  brewing_type text,
  brewing_method text,
  water_temp_c smallint,
  characteristics text[] not null default '{}'::text[],
  note text,
  updated_at timestamptz not null default now(),
  foreign key (user_id, item_id) references public.coffee_items (user_id, id) on delete restrict
);

create index coffee_logs_user_date_idx on public.coffee_logs (user_id, date);

-- One row per user — the currency label shown next to every price
-- (free text, e.g. "zł", "€", "$"), same single-row-per-user shape as
-- weight_target.
create table public.coffee_settings (
  user_id uuid primary key default auth.uid() references auth.users(id),
  currency text not null default 'zł',
  updated_at timestamptz not null default now()
);

-- One row per user — "Your colours", the custom colours saved from any
-- icon/colour picker to reuse elsewhere (lowercase `#rrggbb`, oldest
-- first). Same single-row-per-user shape as weight_target.
create table public.color_palette (
  user_id uuid primary key default auth.uid() references auth.users(id),
  colors text[] not null default '{}'
    check (cardinality(colors) <= 24 and array_to_string(colors, ',') ~ '^(#[0-9a-f]{6}(,#[0-9a-f]{6})*)?$'),
  updated_at timestamptz not null default now()
);

-- Account-wide preferences shared by every device: list orders, which
-- tracked sections show, the default time for new dates. One JSON object
-- per user (see src/lib/supabase/preferences.ts).
create table public.user_preferences (
  user_id uuid primary key default auth.uid() references auth.users(id),
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.workout_logs (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  item_id uuid not null,
  date date not null,
  weight_kg numeric not null,
  updated_at timestamp with time zone not null default now(),
  constraint workout_logs_pkey primary key (user_id, id),
  foreign key (user_id, item_id) references public.workout_items (user_id, id) on delete restrict
);

-- A weekly workout plan: a one-week template of lifts per weekday, each
-- "+N kg" or "N %" of the lift's weekly base, repeating from start_date
-- with each lift's base rising by its own weeklyGainKg (held for a lift after
-- a week with a missed/short set when hold_on_miss is on). Per-week
-- targets are derived at the app layer from this row plus workout_logs,
-- never stored — see src/lib/workoutPlans.ts. `lifts` is
-- [{itemId, baseKg, weeklyGainKg}] and `sessions` is [{weekday 1-7, itemId,
-- mode 'kg'|'percent', amount}]; itemId is a workout_items id, kept in
-- jsonb (so not FK-checked) since the whole template is edited and saved
-- as one unit — the app skips an id it can't resolve.
create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  -- Always a Monday: week 1 of the plan.
  start_date date not null check (extract(isodow from start_date) = 1),
  -- Null runs until paused or deleted.
  weeks smallint check (weeks is null or weeks > 0),
  hold_on_miss boolean not null default true,
  is_active boolean not null default true,
  lifts jsonb not null default '[]'::jsonb check (jsonb_typeof(lifts) = 'array'),
  sessions jsonb not null default '[]'::jsonb check (jsonb_typeof(sessions) = 'array'),
  created_date date not null default current_date,
  updated_at timestamptz not null default now()
);

create index workout_plans_user_idx on public.workout_plans (user_id);

-- One row per calendar day flagged as a period day — no item/category of
-- its own, same standalone shape as stool_logs. A day's presence in this
-- table (not a separate boolean) is what "on your period" means; deleting
-- the row un-marks the day. Period/cycle length, current cycle day, and
-- predictions are all derived from this table's dates at the app layer,
-- not stored — see src/lib/aggregations/cycle.ts.
create table public.period_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  date date not null,
  intensity text not null check (intensity in ('Light', 'Medium', 'Heavy', 'Super Heavy')),
  -- Free text, not constrained to the app's four suggested chips — same
  -- reasoning as workout_items.unit: a value logged elsewhere (or
  -- imported from historical data) stays intact even if it isn't one of
  -- the chips offered in Manage/Log.
  collection_methods text[] not null default '{}'::text[],
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

-- Connect -> Notes: private partner-to-partner messages. Two users become
-- "partners" by redeeming a short-lived invite code (partner_invites) into
-- a partner_links row; every note then flows between exactly those two
-- users. A user can be linked to at most one partner at a time — enforced
-- in redeem_partner_invite below, not by a table constraint (a two-column
-- symmetric "no user appears twice" rule isn't expressible as a plain
-- unique index).
create table public.partner_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  redeemed_by uuid references auth.users(id),
  redeemed_at timestamptz
);

create table public.partner_links (
  id uuid primary key default gen_random_uuid(),
  user_a_id uuid not null references auth.users(id),
  user_b_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (user_a_id <> user_b_id)
);

-- Redeeming an invite means looking up a row by `code` that the redeemer
-- doesn't own per RLS (they're not `created_by`), then inserting a
-- partner_links row and touching the invite as a single atomic unit —
-- exactly the kind of cross-user side effect this schema otherwise never
-- needs, so it's a security-definer function (runs as the table owner,
-- which bypasses RLS) rather than a relaxed policy. `for update` locks the
-- invite row for the transaction so two near-simultaneous redemptions of
-- the same code can't both succeed.
create or replace function public.redeem_partner_invite(invite_code text)
returns public.partner_links
language plpgsql
security definer
set search_path = public
as $$
declare
  invite public.partner_invites;
  new_link public.partner_links;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select * into invite from public.partner_invites where code = invite_code for update;

  if invite is null then
    raise exception 'Invalid invite code';
  end if;
  if invite.redeemed_by is not null then
    raise exception 'This invite has already been used';
  end if;
  if invite.expires_at < now() then
    raise exception 'This invite has expired';
  end if;
  if invite.created_by = auth.uid() then
    raise exception 'You cannot redeem your own invite';
  end if;
  if exists (select 1 from public.partner_links where auth.uid() in (user_a_id, user_b_id)) then
    raise exception 'You already have a linked partner';
  end if;
  if exists (select 1 from public.partner_links where invite.created_by in (user_a_id, user_b_id)) then
    raise exception 'That person already has a linked partner';
  end if;

  insert into public.partner_links (user_a_id, user_b_id)
  values (invite.created_by, auth.uid())
  returning * into new_link;

  update public.partner_invites set redeemed_by = auth.uid(), redeemed_at = now() where id = invite.id;

  return new_link;
end;
$$;

revoke all on function public.redeem_partner_invite(text) from public;
grant execute on function public.redeem_partner_invite(text) to authenticated;

-- Every note AND every reply is a row here — a reply is just a note with
-- `thread_root_id` set to the top-level note's id (and sender/recipient
-- flipped), so threading needs no separate table. The columns below the
-- comment are meaningful on the ROOT row only (a reply never reads or
-- writes its own copy) — "sender"/"recipient" there always mean the
-- thread's two fixed participants (the root's), never whoever happens to
-- have sent the latest reply. `notes_touch_thread` below keeps them
-- current as replies arrive.
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references auth.users(id),
  recipient_id uuid not null references auth.users(id),
  thread_root_id uuid references public.notes(id) on delete cascade,
  category text not null default 'note' check (category in ('note', 'reminder', 'appreciation', 'question')),
  subject text,
  body text not null check (char_length(trim(body)) > 0),
  created_at timestamptz not null default now(),
  -- Root-only: when the thread last had any activity (root or reply) —
  -- lets the inbox list sort/show recency without a join per row.
  last_message_at timestamptz not null default now(),
  -- Root-only: last time each fixed participant "opened" this thread. Null
  -- means never read. Unread-for-a-participant = their column is null or
  -- older than last_message_at — computed at the app layer, not stored as
  -- its own boolean, so a new reply makes a thread unread again for free.
  sender_read_at timestamptz,
  recipient_read_at timestamptz,
  -- Root-only. Pinned is a *shared* thread flag: the app writes both
  -- columns together (see setThreadPinned in lib/supabase/notes.ts), so
  -- pinning a thread pins it for both partners and either can clear it.
  -- Writable by either participant under the notes_update_participant
  -- policy below.
  sender_favourited boolean not null default false,
  recipient_favourited boolean not null default false,
  -- Replies only: the earlier message in the same thread this one quotes.
  reply_to_id uuid references public.notes(id) on delete set null,
  -- Any message: a tapback reaction from this row's own sender / recipient.
  -- Each side only ever writes its own column.
  sender_tapback text check (sender_tapback in ('heart', 'like', 'dislike', 'laugh', 'sad', 'kiss', 'cute')),
  recipient_tapback text check (recipient_tapback in ('heart', 'like', 'dislike', 'laugh', 'sad', 'kiss', 'cute'))
);

create index notes_recipient_idx on public.notes (recipient_id, last_message_at desc) where thread_root_id is null;
create index notes_sender_idx on public.notes (sender_id, last_message_at desc) where thread_root_id is null;
create index notes_thread_idx on public.notes (thread_root_id);

-- Keeps a root's last_message_at/*_read_at current on every insert into its
-- thread (including the root's own insert, where root_id = new.id — a
-- harmless self-update, not a trigger loop, since this is an UPDATE not an
-- INSERT). Whoever just sent this message has implicitly "read" the thread
-- up to it; the other side's read_at is left untouched, so last_message_at
-- moving past it is what makes the thread unread again for them.
create or replace function public.notes_touch_thread() returns trigger
language plpgsql as $$
declare
  root_id uuid := coalesce(new.thread_root_id, new.id);
begin
  update public.notes n
  set
    last_message_at = new.created_at,
    sender_read_at = case when new.sender_id = n.sender_id then new.created_at else n.sender_read_at end,
    recipient_read_at = case when new.sender_id = n.recipient_id then new.created_at else n.recipient_read_at end
  where n.id = root_id;
  return new;
end;
$$;

create trigger notes_touch_thread_trigger
  after insert on public.notes
  for each row execute function public.notes_touch_thread();

-- sender_id/recipient_id/thread_root_id are a note's identity — nothing in
-- the app ever legitimately changes who a note was between or what thread
-- it's in after the fact, so this closes the one gap the shared "either
-- participant can UPDATE" policy below leaves open (RLS's WITH CHECK on
-- UPDATE only constrains the *new* row, not whether it matches the old
-- one — see this table's own policies for why that's fine for
-- read/favourite but not for identity).
create or replace function public.notes_lock_identity_columns() returns trigger
language plpgsql as $$
begin
  if new.sender_id <> old.sender_id or new.recipient_id <> old.recipient_id or new.thread_root_id is distinct from old.thread_root_id or new.reply_to_id is distinct from old.reply_to_id then
    raise exception 'sender_id, recipient_id, thread_root_id and reply_to_id cannot be changed after a note is created';
  end if;
  return new;
end;
$$;

create trigger notes_lock_identity_columns_trigger
  before update on public.notes
  for each row execute function public.notes_lock_identity_columns();

create index food_logs_item_date_idx on public.food_logs (item_id, date);
create index supplement_logs_item_date_idx on public.supplement_logs (item_id, date);
create index habit_logs_item_date_idx on public.habit_logs (item_id, date);
create index symptom_logs_item_date_idx on public.symptom_logs (item_id, date);
create index stool_logs_user_date_idx on public.stool_logs (user_id, date);
create index workout_logs_item_date_idx on public.workout_logs (item_id, date);
create index period_logs_user_date_idx on public.period_logs (user_id, date);
-- These four log tables had no index with `user_id` as a leading column —
-- every one of them is fetched by the client as `select * ... where user_id
-- = ...` on every sync pull (see fetchAllRows in src/lib/supabase/sync.ts),
-- exactly the access pattern stool_logs/period_logs' own (user_id, date)
-- indexes above already cover, so this brings the other four log tables up
-- to the same standard rather than leaving them to a sequential scan.
create index food_logs_user_date_idx on public.food_logs (user_id, date);
create index supplement_logs_user_date_idx on public.supplement_logs (user_id, date);
create index habit_logs_user_date_idx on public.habit_logs (user_id, date);
create index symptom_logs_user_date_idx on public.symptom_logs (user_id, date);

-- One row per user: the push subscription for whichever device they last
-- enabled notifications on (enabling on a second device overwrites the
-- first — one subscription per user, not per device, is enough for now).
-- Row presence = enabled; the Manage page deletes it to disable. This is
-- purely the delivery mechanism (endpoint/keys/timezone) — the schedule
-- itself is per-item (see reminder_time/reminder_last_sent_date on
-- supplement_items/habit_items above). Read by the reminder-cron
-- Edge Function using the service role key, not by the browser client, so
-- RLS below only ever needs to cover the user's own read/write from the app.
-- One row per device: a user can have push enabled on several devices
-- (phone, laptop) and every one of theirs gets sent to, never a partner's.
create table public.push_subscriptions (
  user_id uuid not null default auth.uid(),
  endpoint text not null,
  p256dh text not null,
  auth_key text not null,
  -- IANA name (e.g. "Europe/Warsaw"), captured client-side at subscribe
  -- time and refreshed on every app load if it's drifted — lets the cron
  -- job work out this user's local time without guessing a single fixed
  -- UTC time for everyone.
  timezone text not null,
  updated_at timestamp with time zone not null default now(),
  constraint push_subscriptions_pkey primary key (user_id, endpoint),
  constraint push_subscriptions_user_id_fkey foreign key (user_id) references auth.users(id)
);

-- Manage -> "remind me to log this", one row per user per tracked domain
-- (Log's Food/Symptoms/Supplements/Habits/Stool/Workout/Cycle/Coffee tabs — see
-- TrackedDomain in src/lib/visibleDomains.tsx). Row absence means no
-- reminder set for that domain. Mirrors supplement_items'/habit_items'
-- reminder_time + reminder_last_sent_date pair above, but scoped to a
-- whole domain instead of one item: reminder-cron skips sending once the
-- user has logged anything at all in that domain today (checked against
-- food_logs/symptom_logs/supplement_logs/habit_logs/stool_logs/
-- workout_logs/period_logs/coffee_logs by domain, not any specific item).
create table public.habit_reminders (
  user_id uuid not null default auth.uid() references auth.users(id),
  domain text not null check (domain in ('food', 'outcome', 'supplement', 'habit', 'stool', 'workout', 'cycle', 'coffee')),
  reminder_time time not null,
  reminder_last_sent_date date,
  updated_at timestamptz not null default now(),
  primary key (user_id, domain)
);

-- Log -> Journal: a personal freeform journal entry, one row per entry.
-- Unrelated to food_diary/supplement_diary/etc. above (those are a single
-- optional note attached to one specific logged item on one specific day,
-- synced through the outbox) — this has no item of its own and is written
-- and read directly against Supabase instead, same pattern as `notes` (see
-- src/lib/supabase/journal.ts), since an entry is written once in a sitting
-- and edited occasionally rather than logged repeatedly.
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  date date not null,
  title text,
  body text not null check (char_length(trim(body)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index journal_entries_user_date_idx on public.journal_entries (user_id, date desc, created_at desc);

-- One row per user: the last date they were sent their daily unread-notes
-- digest email (see reminder-cron's notes-digest phase). Notes
-- no longer email on every message — instead this cron sends at most one
-- "you have N unread notes" summary per day. Written only by that Edge
-- Function with the service role; a client only ever reads its own row.
create table public.notes_digest_state (
  user_id uuid primary key default auth.uid() references auth.users(id),
  last_sent_date date,
  updated_at timestamptz not null default now()
);

-- Reminders -> Personal: private to one user, same ownership shape as
-- journal_entries above (no offline/outbox — written directly against
-- Supabase). A "task" covers both a one-off deadline and a recurring chore:
-- recurrence_days null means one-off (last_completed_at, once set, means
-- done); recurrence_days set means recurring (due_at is the *next* due
-- instance, advanced by recurrence_days on every completion, and the task
-- never becomes permanently "done"). reminder_sent_at is the idempotency
-- stamp for the current due_at occurrence — cleared whenever due_at
-- advances so the next occurrence can remind again; see the "Reminders"
-- cron section below.
create table public.personal_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  title text,
  body text not null check (char_length(trim(body)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Reminders -> Personal: user-owned lists ("To Do", "To Buy", "Bathroom",
-- …), like iPhone Reminders. Real rows so a list can be empty, renamed,
-- and deleted on its own; personal_tasks.list_id points here (null = the
-- implicit default "Reminders" list). Home tasks have no lists.
create table public.reminder_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  sort_order int not null default 0,
  -- Custom appearance from ui/customIcons; both null falls back to the
  -- page's existing hardcoded look. Same columns as wishlist_categories,
  -- doctor_specialties, lab_panels.
  icon text,
  color text,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.personal_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(trim(title)) > 0),
  notes text,
  due_at timestamptz,
  recurrence_days int check (recurrence_days is null or recurrence_days > 0),
  -- Which reminder_lists row this belongs to; null = the default
  -- "Reminders" list. Composite FK on (user_id, list_id) so a task can
  -- never point at another user's list; on delete set null drops a task
  -- back to the default list rather than deleting it with the list.
  list_id uuid,
  last_completed_at timestamptz,
  -- Retired from the active list without losing its history — mainly for a
  -- recurring chore you've stopped doing (a one-off task just gets deleted
  -- or left completed). Never reminded on while archived (see the cron).
  is_archived boolean not null default false,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, list_id) references public.reminder_lists (user_id, id) on delete set null
);

-- Every completion of a recurring personal_tasks row, not just the latest
-- (last_completed_at above is a denormalized copy for fast display).
create table public.personal_task_completions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.personal_tasks(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id),
  completed_at timestamptz not null default now()
);

-- A checkable sub-item nested under a personal_tasks row — "Clean bathroom"
-- with "Sink" / "Faucet" / … underneath, like iOS Reminders' subtasks.
-- Each row is addressed by its own id (client-generated, same as
-- reminder_lists) so the app can upsert/delete a single sub-item without
-- touching the rest — no separate completion log, `is_done` just flips.
create table public.personal_task_subitems (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.personal_tasks(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(trim(title)) > 0),
  is_done boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Log -> Expiration: the private counterpart to household_items below —
-- products/supplements tracked by expiry date, owned by one user. Same
-- standalone shape and remind_days_before logic as household_items; the
-- only difference is user_id + the owner-only policy instead of the shared
-- household one.
create table public.personal_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  expires_on date not null,
  remind_days_before int not null default 3 check (remind_days_before >= 0),
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index reminder_lists_user_order_idx on public.reminder_lists (user_id, sort_order);
create index personal_notes_user_updated_idx on public.personal_notes (user_id, updated_at desc);
create index personal_tasks_user_due_idx on public.personal_tasks (user_id, due_at);
create index personal_tasks_user_list_idx on public.personal_tasks (user_id, list_id);
create index personal_task_completions_task_idx on public.personal_task_completions (task_id, completed_at desc);
create index personal_task_subitems_task_idx on public.personal_task_subitems (task_id, sort_order);
create index personal_items_user_expires_idx on public.personal_items (user_id, expires_on);

-- Doctors: a personal history log of appointments already attended (not a
-- scheduler). Direct-to-Supabase, owner-only, no offline/outbox — same class
-- as journal_entries / personal_* above. `doctor_specialties` is the managed
-- picker list AND holds the one current next-appointment date per specialty
-- (deliberately not per doctor or per appointment — you keep a single "next
-- internist visit" date regardless of which internist you end up seeing).
-- A doctor carries its *current* specialty; each appointment copies that
-- specialty at logging time and never rewrites it, so specialty history stays
-- accurate even after a doctor's specialty is corrected later.
create table public.doctor_specialties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  name_key text generated always as (lower(trim(name))) stored,
  next_appointment_date date,
  -- Optional time of that appointment; null = date only. A new date
  -- without a new time clears it.
  next_appointment_time time,
  -- Reversible "don't offer this in the picker" — a historical appointment
  -- keeps its own frozen specialty string, so hiding one never loses
  -- history. Toggled from the Manage page, same idea as an archived item.
  is_archived boolean not null default false,
  -- Custom appearance from ui/customIcons; both null falls back to the
  -- page's existing hardcoded look.
  icon text,
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name_key),
  unique (user_id, id)
);

create table public.doctors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  name_key text generated always as (lower(trim(name))) stored,
  specialty text not null,
  rating smallint check (rating between 1 and 3),
  language text check (language in ('Polish', 'English', 'Spanish')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name_key),
  unique (user_id, id)
);

create table public.doctor_appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  doctor_id uuid not null,
  -- Frozen copy of the doctor's specialty as of when this was logged.
  specialty text not null,
  appointment_at timestamptz not null,
  reason text,
  follow_up_notes text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, doctor_id) references public.doctors (user_id, id) on delete restrict
);

create table public.doctor_appointment_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  appointment_id uuid not null,
  description text not null check (char_length(trim(description)) > 0),
  due_date date,
  -- Optional one-off push/email, sent by reminder-cron once reminder_at passes.
  reminder_at timestamptz,
  reminder_sent_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, appointment_id) references public.doctor_appointments (user_id, id) on delete cascade
);

create index doctor_appointments_user_doctor_idx on public.doctor_appointments (user_id, doctor_id, appointment_at desc);
create index doctor_appointments_user_specialty_idx on public.doctor_appointments (user_id, specialty, appointment_at desc);
create index doctor_appointment_tasks_user_appt_idx on public.doctor_appointment_tasks (user_id, appointment_id);
create index doctor_appointment_tasks_due_idx on public.doctor_appointment_tasks (user_id)
  where reminder_at is not null and reminder_sent_at is null and completed_at is null;

-- Care log: a dated timeline of things to remember about your medical care
-- between appointments — an `observation` you noticed (a symptom, a change
-- in how you feel), a `decision` you made about your care (a dose change, a
-- treatment you started or stopped — the "why" goes in the body), or a plain
-- `note`. Each entry is tagged to one or more specialties via
-- care_entry_specialties, so it can be read whole ("what's been going on")
-- or filtered to one specialty's context before a visit. Direct-to-Supabase,
-- owner-only, same class as doctor_appointments above.
-- An optional `remind_on` date nudges you to come back to the entry (e.g.
-- "recheck ferritin in 8 weeks"); the reminder cron sends it once when the
-- date arrives and stamps `reminder_sent_at`, exactly like doctor_appointment_tasks.
-- A `decision` entry may also point at the `supplement_items` row it explains
-- ("why am I on this / this dose") — composite FK so it can't cross the user
-- boundary, `on delete set null` so removing the supplement just unlinks it.
create table public.care_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  happened_on date not null default current_date,
  kind text not null check (kind in ('observation', 'note', 'decision')),
  title text not null check (char_length(trim(title)) > 0),
  body text,
  remind_on date,
  -- When it was discussed at a visit; null = still to raise there.
  discussed_on date,
  reminder_sent_at timestamptz,
  supplement_item_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, supplement_item_id) references public.supplement_items (user_id, id) on delete set null
);

create table public.care_entry_specialties (
  user_id uuid not null default auth.uid() references auth.users(id),
  entry_id uuid not null,
  specialty_id uuid not null,
  primary key (entry_id, specialty_id),
  foreign key (user_id, entry_id) references public.care_entries (user_id, id) on delete cascade,
  foreign key (user_id, specialty_id) references public.doctor_specialties (user_id, id) on delete cascade
);

-- Google Drive files linked to a care entry — a pointer, not the file:
-- `drive_file_id` + the metadata the UI renders (name, type, the Drive
-- "open" link, the file-type icon). Nothing is uploaded or copied; the file
-- stays in the user's Drive. Write-once rows, same shape as
-- care_entry_specialties.
create table public.care_entry_files (
  user_id uuid not null default auth.uid() references auth.users(id),
  entry_id uuid not null,
  drive_file_id text not null,
  name text not null,
  mime_type text,
  web_view_link text,
  icon_link text,
  added_at timestamptz not null default now(),
  primary key (entry_id, drive_file_id),
  foreign key (user_id, entry_id) references public.care_entries (user_id, id) on delete cascade
);

create index care_entries_user_date_idx on public.care_entries (user_id, happened_on desc);
create index care_entries_remind_idx on public.care_entries (user_id)
  where remind_on is not null and reminder_sent_at is null;
create index care_entry_specialties_specialty_idx on public.care_entry_specialties (user_id, specialty_id);

-- Doctors -> Results: a blood/lab-results tracker. A `lab_marker` is one
-- measurement followed over time (TSH, Ferritin) — its unit and optional
-- reference range live on the marker; a `lab_result` is one dated value.
-- Markers group into user-named `lab_panels` (Hormones, Liver); a marker
-- with no panel shows ungrouped. Owner-only, same class as care_entries.
-- The composite (user_id, id) uniques + composite FKs keep a marker/panel
-- reference from ever crossing the user boundary, same guard the
-- doctor_appointments -> doctors FK uses.
create table public.lab_panels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  sort_order int not null default 0,
  -- Custom appearance from ui/customIcons; both null falls back to the
  -- page's existing hardcoded look.
  icon text,
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.lab_markers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  panel_id uuid,
  name text not null check (char_length(trim(name)) > 0),
  unit text,
  ref_low numeric,
  ref_high numeric,
  optimal_low numeric,
  optimal_high numeric,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, panel_id) references public.lab_panels (user_id, id) on delete set null
);

create table public.lab_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  marker_id uuid not null,
  measured_on date not null default current_date,
  value numeric not null,
  lab text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, marker_id) references public.lab_markers (user_id, id) on delete cascade
);

create index lab_markers_user_panel_idx on public.lab_markers (user_id, panel_id, sort_order);
create index lab_results_user_marker_idx on public.lab_results (user_id, marker_id, measured_on);

-- Medical -> Vitals: blood pressure and weight over time. Unlike lab
-- results these are taken more than once a day, so the timestamp is a
-- `measured_at timestamptz`, not a `date`. Blood pressure is one paired
-- reading (systolic/diastolic, optional pulse) with a single free-text
-- note; weight is one number. Two purpose-named tables rather than a
-- generic `vitals(kind, value)` — they read differently and never need to
-- be queried together. Owner-only, direct-to-Supabase, same class as
-- care_entries / lab_*.
create table public.blood_pressure (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  measured_at timestamptz not null default now(),
  systolic int not null check (systolic between 40 and 300),
  diastolic int not null check (diastolic between 20 and 200),
  pulse int check (pulse between 20 and 300),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  measured_at timestamptz not null default now(),
  kg numeric not null check (kg between 10 and 500),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create index blood_pressure_user_time_idx on public.blood_pressure (user_id, measured_at desc);
create index weight_logs_user_time_idx on public.weight_logs (user_id, measured_at desc);

-- One optional weight-goal range per user — shaded as a reference band on
-- the Vitals weight chart. `user_id` is the primary key (one row per user);
-- the client upserts on it and deletes by it. Owner-only, direct-to-Supabase.
create table public.weight_target (
  user_id uuid primary key default auth.uid() references auth.users(id),
  low_kg numeric(5, 1) not null check (low_kg > 0),
  high_kg numeric(5, 1) not null check (high_kg >= low_kg),
  updated_at timestamptz not null default now()
);

-- Reminders -> Home: the same three concepts as Personal above, but shared
-- with a linked partner (see partner_links, defined earlier) instead of
-- owned outright. `owner_id` is whoever created the row; visibility/edit
-- rights extend to their linked partner via is_household_member below, so
-- either person can view, edit, and complete the other's rows — same
-- "shared, not just visible" rule Notes uses for reading/archiving/
-- favouriting a thread either participant is part of.
create or replace function public.is_household_member(target_user_id uuid)
returns boolean
language sql
security invoker
stable
as $$
  select exists (
    select 1 from public.partner_links pl
    where (pl.user_a_id = target_user_id and pl.user_b_id = auth.uid())
       or (pl.user_b_id = target_user_id and pl.user_a_id = auth.uid())
  );
$$;

create table public.household_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  title text,
  body text not null check (char_length(trim(body)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.household_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(trim(title)) > 0),
  notes text,
  due_at timestamptz,
  recurrence_days int check (recurrence_days is null or recurrence_days > 0),
  last_completed_at timestamptz,
  last_completed_by uuid references auth.users(id),
  assigned_to uuid references auth.users(id),
  is_archived boolean not null default false,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.household_task_completions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.household_tasks(id) on delete cascade,
  completed_by uuid not null default auth.uid() references auth.users(id),
  completed_at timestamptz not null default now()
);

-- A checkable sub-item nested under a household_tasks row — same idea as
-- personal_task_subitems, pair-visible/editable like the parent task
-- instead of owner-only (its RLS joins back to household_tasks, same
-- pattern as household_task_completions below, but with update allowed
-- since checking a sub-item off is an ordinary edit, not an immutable log
-- entry).
create table public.household_task_subitems (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.household_tasks(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  is_done boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Home -> Expiration: household products/items tracked by expiry date, not
-- tied to any item/category dimension elsewhere in this schema (its own
-- standalone shape, same reasoning as stool_logs/period_logs). Reminders
-- fire remind_days_before the expiry date — see the cron section below.
create table public.household_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  expires_on date not null,
  remind_days_before int not null default 3 check (remind_days_before >= 0),
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Home -> Codes: discount/promo/loyalty codes both partners can reach.
-- `expires_on` is optional; when it is set and in the past the client
-- deletes the row the next time either partner opens the list (see
-- fetchHouseholdCodes) — no cron, unlike household_items' reminders.
create table public.household_codes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  code text not null check (char_length(trim(code)) > 0),
  name text not null check (char_length(trim(name)) > 0),
  comment text,
  expires_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Log -> Home: the home and self-care tasks counted each month (one sticker
-- per time done), for Trends -> Home's who-does-what stats. A shared task is
-- visible and countable by both partners; a personal one only by its owner.
-- `repeat` and `per_period` say how often it's done (twice a day is
-- daily / 2), which sets the "done of possible" figures. `note`, `days`
-- (0 = Monday; empty = every day), `page`, `section` and `icon` lay out the
-- printed sticker sheets.
create table public.home_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  category text not null default '',
  is_shared boolean not null default true,
  repeat text not null default 'daily' check (repeat in ('daily', 'weekdays', 'weekly', 'monthly', 'quarterly', 'twice-yearly')),
  -- Once in so many days, weeks or months, from the one `starts_on` is in.
  every smallint not null default 1 check (every between 1 and 30),
  starts_on date,
  per_period smallint not null default 1 check (per_period between 1 and 15),
  sort_order int not null default 0,
  is_archived boolean not null default false,
  note text not null default '',
  days smallint[] not null default '{}' check (days <@ '{0,1,2,3,4,5,6}'::smallint[]),
  page text not null default '',
  section text not null default '',
  icon text,
  -- On the printed sheet only, never counted in Home (supplements are logged in Log → Supplements).
  print_only boolean not null default false,
  -- Whether the note stands on the printed sheet too.
  print_note boolean not null default true,
  -- An email reminds of it when it is due, from this day on and at this hour,
  -- every week until it is done. home-reminders notes the last day it did.
  remind_from date,
  remind_at text not null default '09:00' check (remind_at ~ '^([01][0-9]|2[0-3]):00$'),
  reminded_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One logged batch: `amount` times one person did a task, counted toward
-- `month` (its first day). A null `person_id` means you both did it
-- together (shared tasks only): once for each of you, once as done. `added_by` is whoever logged it, which may be
-- the partner. Entries are never edited, only deleted; a month's count is
-- the sum of its entries, and a month with none wasn't counted, which the
-- stats keep apart from a logged 0. `date` is the first day of what the entry
-- `covers`: a day, or the week, month or quarter one circle of a printed sheet
-- stands for. Month totals from before have neither.
create table public.home_task_entries (
  id uuid primary key,
  -- A task with entries can't be deleted, only archived.
  task_id uuid not null references public.home_tasks(id) on delete restrict,
  person_id uuid references auth.users(id),
  month date not null check (extract(day from month) = 1),
  amount numeric(5, 1) not null check (amount >= 0 and amount * 2 = floor(amount * 2)),
  date date,
  covers text check (covers in ('day', 'week', 'month', 'quarter')),
  added_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  constraint home_task_entries_date_covers check ((date is null) = (covers is null))
);

-- What two linked people set for their home together: where the tasks are
-- tracked, and the start date, country and bank holidays of the printed sheets.
-- If both have a row, the older one counts.
create table public.home_settings (
  owner_id uuid primary key default auth.uid() references auth.users(id),
  prefs jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A shared printed page's picture and write-in rows (a page is shared when
-- any task on it is), so both partners print it the same way. `kind` + `name`
-- match the page's `kind/name` key; a personal page keeps these in its
-- owner's `user_preferences.prefs.homeSheets` instead. If both partners save
-- the same page at once, the newest row wins.
create table public.home_sheet_pages (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id),
  kind text not null check (kind in ('daily', 'weekly', 'monthly', 'seasonal')),
  name text not null check (char_length(trim(name)) > 0),
  icon text,
  write_in smallint not null default 0 check (write_in between 0 and 4),
  updated_at timestamptz not null default now(),
  unique (owner_id, kind, name)
);

-- Home -> Wishlist: shared lists of saved links both partners can add to,
-- grouped into user-named categories. An item is one URL plus a title
-- (fetched from the page by the fetch-link-metadata Edge Function, or
-- typed by hand) and an optional note. Newest item first within a
-- category; deleting a category takes its items with it. `owner_id` is
-- whoever added the row — either partner — with pair visibility via
-- is_household_member, same "shared, not just visible" rule as the tables
-- above. `icon` / `color` are an optional per-category look set from the
-- category form (icon key + colour key or hex, see customIcons.tsx); left
-- null they fall back to a heart glyph and a position-keyed
-- accent.
create table public.wishlist_categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(trim(name)) > 0),
  icon text,
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  category_id uuid not null references public.wishlist_categories(id) on delete cascade,
  url text not null check (char_length(trim(url)) > 0),
  title text not null check (char_length(trim(title)) > 0),
  note text,
  -- Who the item is for — one of the two household members, or null for
  -- "either / unspecified". Same shape as household_tasks.assigned_to.
  for_user_id uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index household_notes_owner_updated_idx on public.household_notes (owner_id, updated_at desc);
create index household_tasks_owner_due_idx on public.household_tasks (owner_id, due_at);
create index household_task_completions_task_idx on public.household_task_completions (task_id, completed_at desc);
create index household_task_subitems_task_idx on public.household_task_subitems (task_id, sort_order);
create index household_items_owner_expires_idx on public.household_items (owner_id, expires_on);
create index household_codes_owner_created_idx on public.household_codes (owner_id, created_at desc);
create index home_tasks_owner_idx on public.home_tasks (owner_id, sort_order);
create index home_task_entries_task_idx on public.home_task_entries (task_id, month);
-- Home -> Wishlist: a personal capture token so a phone Share Sheet
-- shortcut can POST a link to the wishlist-share Edge Function without a
-- Supabase session. One token per person (the app shows it in the Wishlist
-- tab's "Add from your phone" panel and can regenerate it — rotation is a
-- delete + insert, so there's no update policy). The Edge Function reads it
-- with the service-role key, so a token stays private to its owner and
-- authenticates as exactly that one account. Android adds links through the
-- PWA share target instead and never needs this.
create table public.wishlist_share_tokens (
  token text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  unique (owner_id)
);

-- Log -> Workout: a personal token so an iOS Shortcut reading Apple Health
-- can POST a day's walking, steps, weight and blood pressure to the health-import Edge Function
-- without a Supabase session. Separate from the wishlist token so each
-- shortcut can only do its one job. Same shape: one per person, rotated by
-- delete + insert, read by the function with the service-role key.
create table public.health_import_tokens (
  token text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  unique (owner_id)
);

create index wishlist_categories_owner_created_idx on public.wishlist_categories (owner_id, created_at);
create index wishlist_items_category_created_idx on public.wishlist_items (category_id, created_at desc);

-- Per-user correction for the Food dashboard's nutrition-group keyword
-- matching (src/taxonomy/nutritionGroups.ts) — one row means "classify
-- this item as exactly this group, skip the keyword lookup entirely" for
-- the food named `item` (case/whitespace as typed; the app normalizes both
-- sides the same way it normalizes for the keyword match). No row means
-- automatic classification still applies. `item` rather than a foreign key
-- to `food_items` because the override should survive a rename/re-add of
-- the item and is keyed the same way `nutritionGroupsForFood` already is.
create table public.food_nutrition_groups (
  user_id uuid not null default auth.uid() references auth.users(id),
  item text not null,
  group_id text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, item)
);

-- Row-level security: every table, same shape — a user can only read or
-- write rows where user_id matches their own auth.uid().
alter table public.categories enable row level security;
alter table public.food_items enable row level security;
alter table public.food_products enable row level security;
alter table public.food_product_ingredients enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.supplement_items enable row level security;
alter table public.habit_items enable row level security;
alter table public.symptom_items enable row level security;
alter table public.workout_items enable row level security;
alter table public.food_logs enable row level security;
alter table public.meals enable row level security;
alter table public.checkins enable row level security;
alter table public.supplement_logs enable row level security;
alter table public.habit_logs enable row level security;
alter table public.symptom_logs enable row level security;
alter table public.food_diary enable row level security;
alter table public.supplement_diary enable row level security;
alter table public.supplement_paper_days enable row level security;
alter table public.habit_diary enable row level security;
alter table public.symptom_diary enable row level security;
alter table public.workout_diary enable row level security;
alter table public.stool_logs enable row level security;
alter table public.stool_options enable row level security;
alter table public.coffee_items enable row level security;
alter table public.coffee_options enable row level security;
alter table public.coffee_logs enable row level security;
alter table public.coffee_settings enable row level security;
alter table public.color_palette enable row level security;
alter table public.user_preferences enable row level security;
alter table public.workout_logs enable row level security;
alter table public.workout_plans enable row level security;
alter table public.period_logs enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.habit_reminders enable row level security;
alter table public.journal_entries enable row level security;
alter table public.notes_digest_state enable row level security;
alter table public.partner_invites enable row level security;
alter table public.partner_links enable row level security;
alter table public.notes enable row level security;
alter table public.reminder_lists enable row level security;
alter table public.personal_notes enable row level security;
alter table public.personal_tasks enable row level security;
alter table public.personal_task_completions enable row level security;
alter table public.personal_task_subitems enable row level security;
alter table public.personal_items enable row level security;
alter table public.doctor_specialties enable row level security;
alter table public.doctors enable row level security;
alter table public.doctor_appointments enable row level security;
alter table public.doctor_appointment_tasks enable row level security;
alter table public.care_entries enable row level security;
alter table public.care_entry_specialties enable row level security;
alter table public.care_entry_files enable row level security;
alter table public.lab_panels enable row level security;
alter table public.lab_markers enable row level security;
alter table public.lab_results enable row level security;
alter table public.blood_pressure enable row level security;
alter table public.weight_logs enable row level security;
alter table public.weight_target enable row level security;
alter table public.household_notes enable row level security;
alter table public.household_tasks enable row level security;
alter table public.household_task_completions enable row level security;
alter table public.household_task_subitems enable row level security;
alter table public.household_items enable row level security;
alter table public.household_codes enable row level security;
alter table public.home_tasks enable row level security;
alter table public.home_task_entries enable row level security;
alter table public.home_sheet_pages enable row level security;
alter table public.home_settings enable row level security;
alter table public.wishlist_categories enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.wishlist_share_tokens enable row level security;
alter table public.health_import_tokens enable row level security;
alter table public.food_nutrition_groups enable row level security;

create policy "categories_all_own" on public.categories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "food_items_all_own" on public.food_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "food_products_all_own" on public.food_products for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "food_product_ingredients_all_own" on public.food_product_ingredients for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "recipes_all_own" on public.recipes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "recipe_ingredients_all_own" on public.recipe_ingredients for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supplement_items_all_own" on public.supplement_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "habit_items_all_own" on public.habit_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "symptom_items_all_own" on public.symptom_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "workout_items_all_own" on public.workout_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "food_logs_all_own" on public.food_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "meals_all_own" on public.meals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "checkins_all_own" on public.checkins for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supplement_logs_all_own" on public.supplement_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "habit_logs_all_own" on public.habit_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "symptom_logs_all_own" on public.symptom_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "food_diary_all_own" on public.food_diary for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supplement_diary_all_own" on public.supplement_diary for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supplement_paper_days_all_own" on public.supplement_paper_days for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "habit_diary_all_own" on public.habit_diary for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "symptom_diary_all_own" on public.symptom_diary for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "workout_diary_all_own" on public.workout_diary for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "stool_logs_all_own" on public.stool_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "stool_options_all_own" on public.stool_options for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "coffee_items_all_own" on public.coffee_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "coffee_options_all_own" on public.coffee_options for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "coffee_logs_all_own" on public.coffee_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "coffee_settings_all_own" on public.coffee_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "color_palette_all_own" on public.color_palette for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_preferences_all_own" on public.user_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "workout_logs_all_own" on public.workout_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "workout_plans_all_own" on public.workout_plans for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "period_logs_all_own" on public.period_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "push_subscriptions_all_own" on public.push_subscriptions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "habit_reminders_all_own" on public.habit_reminders for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "journal_entries_all_own" on public.journal_entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Select only — the cron (service role) does every write; a client has no
-- reason to touch this and shouldn't be able to reset its own digest state.
create policy "notes_digest_state_select_own" on public.notes_digest_state for select using (auth.uid() = user_id);
create policy "personal_notes_all_own" on public.personal_notes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "reminder_lists_all_own" on public.reminder_lists for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "personal_tasks_all_own" on public.personal_tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "personal_task_completions_all_own" on public.personal_task_completions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "personal_task_subitems_all_own" on public.personal_task_subitems for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "personal_items_all_own" on public.personal_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "doctor_specialties_all_own" on public.doctor_specialties for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "doctors_all_own" on public.doctors for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "doctor_appointments_all_own" on public.doctor_appointments for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "doctor_appointment_tasks_all_own" on public.doctor_appointment_tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "care_entries_all_own" on public.care_entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "care_entry_specialties_all_own" on public.care_entry_specialties for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "care_entry_files_all_own" on public.care_entry_files for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "lab_panels_all_own" on public.lab_panels for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "lab_markers_all_own" on public.lab_markers for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "lab_results_all_own" on public.lab_results for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "blood_pressure_all_own" on public.blood_pressure for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "weight_logs_all_own" on public.weight_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "weight_target_all_own" on public.weight_target for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- partner_invites: only the creator can see/manage their own pending
-- invite (e.g. to show "your code is still waiting"). Redemption by the
-- *other* person goes through redeem_partner_invite above, which bypasses
-- RLS as a security-definer function — nothing here needs to grant a
-- stranger SELECT access to look a code up themselves.
create policy "partner_invites_all_own" on public.partner_invites for all using (auth.uid() = created_by) with check (auth.uid() = created_by);

-- partner_links: visible to either linked participant. No INSERT/UPDATE
-- policy at all — the only way a link is created is redeem_partner_invite
-- (security definer, bypasses RLS); regular clients can only read their
-- own link and delete it (unlinking).
create policy "partner_links_select_participant" on public.partner_links for select using (auth.uid() = user_a_id or auth.uid() = user_b_id);
create policy "partner_links_delete_participant" on public.partner_links for delete using (auth.uid() = user_a_id or auth.uid() = user_b_id);

-- notes: visible to either participant. Insert must be as yourself, to
-- your actual linked partner (not any user_id a buggy/malicious client
-- might set — see the exists() subquery against partner_links), and a
-- reply's thread_root_id must point at a thread you're actually part of.
-- Update is shared between both participants (read/favourite are both
-- legitimately theirs to set) — see notes_lock_identity_columns above
-- for why sender_id/recipient_id/thread_root_id don't ride along on that
-- same policy. Either participant can delete a conversation: deleting the
-- root removes it for both, and its replies go with it (on delete cascade).
create policy "notes_select_participant" on public.notes for select using (auth.uid() = sender_id or auth.uid() = recipient_id);
-- The thread_root_id reference inside the exists() below MUST be qualified
-- as `notes.thread_root_id` (the new row being inserted), not left bare —
-- `notes` itself has a thread_root_id column, so an unqualified reference
-- resolves to the subquery's OWN `root.thread_root_id` instead (the
-- closest matching scope wins), silently turning the check into
-- `root.id = root.thread_root_id` — never true for a real reply. That bug
-- meant every reply, from anyone, was always rejected here; caught by
-- supabase/tests/rls.test.sql's reply-insert check, not by hand-testing.
create policy "notes_insert_to_partner" on public.notes for insert with check (
  auth.uid() = sender_id
  and exists (
    select 1 from public.partner_links pl
    where (pl.user_a_id = auth.uid() and pl.user_b_id = recipient_id)
       or (pl.user_b_id = auth.uid() and pl.user_a_id = recipient_id)
  )
  and (
    thread_root_id is null
    or exists (
      select 1 from public.notes root
      where root.id = notes.thread_root_id
        and (root.sender_id = auth.uid() or root.recipient_id = auth.uid())
    )
  )
);
create policy "notes_update_participant" on public.notes for update using (auth.uid() = sender_id or auth.uid() = recipient_id) with check (auth.uid() = sender_id or auth.uid() = recipient_id);
create policy "notes_delete_participant" on public.notes for delete using (auth.uid() = sender_id or auth.uid() = recipient_id);

-- household_notes/household_tasks/household_items: visible to the owner and
-- their linked partner (is_household_member, defined with these tables
-- above); insert is always as yourself. update/delete are pair-wide too —
-- unlike notes' identity columns, there's no per-row "which side am I"
-- distinction to lock down, so a plain shared using()/with check() is
-- enough for either partner to edit or complete the other's row.
create policy "household_notes_select_pair" on public.household_notes for select using (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "household_notes_insert_own" on public.household_notes for insert with check (auth.uid() = owner_id);
create policy "household_notes_update_pair" on public.household_notes for update using (auth.uid() = owner_id or public.is_household_member(owner_id)) with check (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "household_notes_delete_pair" on public.household_notes for delete using (auth.uid() = owner_id or public.is_household_member(owner_id));

create policy "household_tasks_select_pair" on public.household_tasks for select using (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "household_tasks_insert_own" on public.household_tasks for insert with check (auth.uid() = owner_id);
create policy "household_tasks_update_pair" on public.household_tasks for update using (auth.uid() = owner_id or public.is_household_member(owner_id)) with check (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "household_tasks_delete_pair" on public.household_tasks for delete using (auth.uid() = owner_id or public.is_household_member(owner_id));

-- household_task_subitems has no owner_id of its own — same join-back-to-
-- the-parent-task shape as household_task_completions, but with an update
-- policy too since checking a sub-item off is an ordinary edit.
create policy "household_task_subitems_select_pair" on public.household_task_subitems for select using (
  exists (select 1 from public.household_tasks t where t.id = task_id and (auth.uid() = t.owner_id or public.is_household_member(t.owner_id)))
);
create policy "household_task_subitems_insert_pair" on public.household_task_subitems for insert with check (
  exists (select 1 from public.household_tasks t where t.id = task_id and (auth.uid() = t.owner_id or public.is_household_member(t.owner_id)))
);
create policy "household_task_subitems_update_pair" on public.household_task_subitems for update using (
  exists (select 1 from public.household_tasks t where t.id = task_id and (auth.uid() = t.owner_id or public.is_household_member(t.owner_id)))
) with check (
  exists (select 1 from public.household_tasks t where t.id = task_id and (auth.uid() = t.owner_id or public.is_household_member(t.owner_id)))
);
create policy "household_task_subitems_delete_pair" on public.household_task_subitems for delete using (
  exists (select 1 from public.household_tasks t where t.id = task_id and (auth.uid() = t.owner_id or public.is_household_member(t.owner_id)))
);

create policy "household_items_select_pair" on public.household_items for select using (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "household_items_insert_own" on public.household_items for insert with check (auth.uid() = owner_id);
create policy "household_items_update_pair" on public.household_items for update using (auth.uid() = owner_id or public.is_household_member(owner_id)) with check (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "household_items_delete_pair" on public.household_items for delete using (auth.uid() = owner_id or public.is_household_member(owner_id));

create policy "household_codes_select_pair" on public.household_codes for select using (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "household_codes_insert_own" on public.household_codes for insert with check (auth.uid() = owner_id);
create policy "household_codes_update_pair" on public.household_codes for update using (auth.uid() = owner_id or public.is_household_member(owner_id)) with check (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "household_codes_delete_pair" on public.household_codes for delete using (auth.uid() = owner_id or public.is_household_member(owner_id));

-- home_tasks: a shared task follows the household pair rule; a personal one
-- stays with its owner.
create policy "home_tasks_select" on public.home_tasks for select using (auth.uid() = owner_id or (is_shared and public.is_household_member(owner_id)));
create policy "home_tasks_insert_own" on public.home_tasks for insert with check (auth.uid() = owner_id);
create policy "home_tasks_update" on public.home_tasks for update using (auth.uid() = owner_id or (is_shared and public.is_household_member(owner_id))) with check (auth.uid() = owner_id or (is_shared and public.is_household_member(owner_id)));
create policy "home_tasks_delete" on public.home_tasks for delete using (auth.uid() = owner_id or (is_shared and public.is_household_member(owner_id)));

-- home_task_entries joins back to its task. An entry is logged as yourself,
-- for you or your partner on a shared task, or for the owner on a personal
-- one. No update: a mistake is deleted and logged again.
create policy "home_task_entries_select" on public.home_task_entries for select using (
  exists (select 1 from public.home_tasks t where t.id = task_id and (auth.uid() = t.owner_id or (t.is_shared and public.is_household_member(t.owner_id))))
);
create policy "home_task_entries_insert" on public.home_task_entries for insert with check (
  added_by = auth.uid()
  and exists (
    select 1 from public.home_tasks t where t.id = task_id
      and (auth.uid() = t.owner_id or (t.is_shared and public.is_household_member(t.owner_id)))
      and (case when t.is_shared then person_id is null or person_id = auth.uid() or public.is_household_member(person_id) else person_id = t.owner_id end)
  )
);
create policy "home_task_entries_delete" on public.home_task_entries for delete using (
  exists (select 1 from public.home_tasks t where t.id = task_id and (auth.uid() = t.owner_id or (t.is_shared and public.is_household_member(t.owner_id))))
);

-- home_sheet_pages: only shared pages live here, so the pair rule applies to every row.
create policy "home_sheet_pages_select_pair" on public.home_sheet_pages for select using (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "home_sheet_pages_insert_own" on public.home_sheet_pages for insert with check (auth.uid() = owner_id);
create policy "home_sheet_pages_update_pair" on public.home_sheet_pages for update using (auth.uid() = owner_id or public.is_household_member(owner_id)) with check (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "home_sheet_pages_delete_pair" on public.home_sheet_pages for delete using (auth.uid() = owner_id or public.is_household_member(owner_id));

-- home_settings: both read and change either row. Nobody deletes one.
create policy "home_settings_select_pair" on public.home_settings for select using (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "home_settings_insert_own" on public.home_settings for insert with check (auth.uid() = owner_id);
create policy "home_settings_update_pair" on public.home_settings for update using (auth.uid() = owner_id or public.is_household_member(owner_id)) with check (auth.uid() = owner_id or public.is_household_member(owner_id));

-- wishlist_categories / wishlist_items: same pair shape as household_* above.
-- An item's INSERT additionally checks that its category is one the caller
-- can actually see, so a client can't attach items to an arbitrary
-- category id. Deleting a category cascades to its items in Postgres, so
-- there's no separate item cleanup path here.
create policy "wishlist_categories_select_pair" on public.wishlist_categories for select using (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "wishlist_categories_insert_own" on public.wishlist_categories for insert with check (auth.uid() = owner_id);
create policy "wishlist_categories_update_pair" on public.wishlist_categories for update using (auth.uid() = owner_id or public.is_household_member(owner_id)) with check (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "wishlist_categories_delete_pair" on public.wishlist_categories for delete using (auth.uid() = owner_id or public.is_household_member(owner_id));

create policy "wishlist_items_select_pair" on public.wishlist_items for select using (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "wishlist_items_insert_own" on public.wishlist_items for insert with check (
  auth.uid() = owner_id
  and exists (
    select 1 from public.wishlist_categories c
    where c.id = category_id and (auth.uid() = c.owner_id or public.is_household_member(c.owner_id))
  )
);
create policy "wishlist_items_update_pair" on public.wishlist_items for update using (auth.uid() = owner_id or public.is_household_member(owner_id)) with check (auth.uid() = owner_id or public.is_household_member(owner_id));
create policy "wishlist_items_delete_pair" on public.wishlist_items for delete using (auth.uid() = owner_id or public.is_household_member(owner_id));

-- wishlist_share_tokens: strictly personal, never pair-visible — a token
-- authenticates as one account, so only its owner can read, create or
-- regenerate it. The Edge Function looks it up with the service-role key.
create policy "wishlist_share_tokens_select_own" on public.wishlist_share_tokens for select using (auth.uid() = owner_id);
create policy "wishlist_share_tokens_insert_own" on public.wishlist_share_tokens for insert with check (auth.uid() = owner_id);
create policy "wishlist_share_tokens_delete_own" on public.wishlist_share_tokens for delete using (auth.uid() = owner_id);
-- health_import_tokens: the same rules as wishlist_share_tokens.
create policy "health_import_tokens_select_own" on public.health_import_tokens for select using (auth.uid() = owner_id);
create policy "health_import_tokens_insert_own" on public.health_import_tokens for insert with check (auth.uid() = owner_id);
create policy "health_import_tokens_delete_own" on public.health_import_tokens for delete using (auth.uid() = owner_id);
create policy "food_nutrition_groups_all_own" on public.food_nutrition_groups for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- household_task_completions has no owner_id of its own (it's a log of
-- who/when, not a thing anyone "owns"), so its policies join back to the
-- parent task's pair-visibility instead. No update policy — a completion
-- record is immutable once inserted, same "no editing history" rule as
-- notes' read-receipt timestamps.
create policy "household_task_completions_select_pair" on public.household_task_completions for select using (
  exists (select 1 from public.household_tasks t where t.id = task_id and (auth.uid() = t.owner_id or public.is_household_member(t.owner_id)))
);
create policy "household_task_completions_insert_pair" on public.household_task_completions for insert with check (
  completed_by = auth.uid()
  and exists (select 1 from public.household_tasks t where t.id = task_id and (auth.uid() = t.owner_id or public.is_household_member(t.owner_id)))
);
create policy "household_task_completions_delete_pair" on public.household_task_completions for delete using (
  exists (select 1 from public.household_tasks t where t.id = task_id and (auth.uid() = t.owner_id or public.is_household_member(t.owner_id)))
);

-- Schedule the reminder-cron Edge Function: it walks every supplement/
-- habit item's reminder_time, plus personal_tasks/household_tasks (due_at)
-- and personal_items/household_items (expires_on - remind_days_before) for
-- anything due, and sends the daily unread-notes digest.
-- Run this once, filling in your own project ref. The job authenticates
-- with the project's secret key (Dashboard -> Project Settings -> API Keys ->
-- Secret keys), kept in Supabase Vault rather than typed into the job, and
-- sent on the `apikey` header — reminder-cron is deployed without the JWT
-- gate and checks that key itself. Needs the pg_cron and pg_net extensions,
-- enabled below (Database -> Extensions in the dashboard works too).
--
-- create extension if not exists pg_cron with schema extensions;
-- create extension if not exists pg_net with schema extensions;
--
-- select vault.create_secret('YOUR_SB_SECRET_KEY', 'reminder_cron_key');
--
-- select cron.schedule(
--   'reminder-cron',
--   '*/15 * * * *',
--   $$
--   select net.http_post(
--     url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/reminder-cron',
--     headers := jsonb_build_object(
--       'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'reminder_cron_key'),
--       'Content-Type', 'application/json'
--     ),
--     body := '{}'::jsonb,
--     timeout_milliseconds := 150000
--   );
--   $$
-- );
--
-- A run takes over a minute, so the request timeout sits at the Edge
-- Function's own 150s limit; pg_net's 5s default logs a timeout every run.
--
-- Home reminders: the same job as above, under the name 'home-reminders' and
-- with the url ending in /functions/v1/home-reminders. It uses the same key.
--
-- pg_cron appends a row to cron.job_run_details on every job run and never
-- prunes it, so it grows without bound. This second, independent job trims it
-- to the last 7 days. It only ever deletes old diagnostic rows — it never
-- touches scheduled jobs or any application data, and is completely separate
-- from reminder-cron and its schedule. cron.schedule() upserts by job name, so
-- re-running this is idempotent and updates any existing job of that name
-- rather than creating a duplicate.
--
-- select cron.schedule(
--   'cron-job-run-details-cleanup',
--   '17 * * * *',
--   $$ delete from cron.job_run_details where end_time < now() - interval '7 days' $$
-- );
--
-- After running, confirm reminder-cron is untouched — exactly one row, still
-- every 15 minutes:
--   select jobname, schedule from cron.job order by jobname;
