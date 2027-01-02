# Data model

What Lauva stores for **stool**, **symptoms**, **how you feel**, **the journal**, **blood pressure**, **workout**, **meals**, **supplements**, **routines**, **the period**, **home tasks** and **messages**.

- [Tables in use](#tables-in-use)
- [Stool](#stool)
- [Symptoms](#symptoms)
- [Journal](#journal)
- [Blood pressure](#blood-pressure)
- [Workout](#workout)
- [Meals](#meals)
- [Our home](#our-home)
- [Routines](#routines)
- [Supplements](#supplements)
- [Messages](#messages)
- [Settings](#settings)
- [On the phone](#on-the-phone)

## Tables in use

| Table | Holds | In the app |
|---|---|---|
| `stool_logs` | One stool per row | Added, changed, deleted |
| `stool_options` | The person's own words for the stool sheet | Added, archived, deleted. Never renamed here: see `names` under [Settings](#settings) |
| `symptom_items` | The person's symptoms | Added, renamed, moved to another group, archived. Deleted only if nothing is recorded |
| `symptom_logs` | One symptom on one day per row | Added, deleted |
| `symptom_diary` | The note of a one-off symptom, and older notes on other symptoms | Those of one-offs added, changed, deleted. The others only read |
| `checkins` | One row per day, with how it felt, and its two notes | Its numbers and notes added, changed and emptied |
| `journal_entries` | One entry of the [journal](#journal) per row | Added, changed, deleted |
| `blood_pressure` | One reading per row | Added, changed, deleted |
| `health_import_tokens` | The key with which the Shortcut of a person sends [readings from Health](architecture.md#from-apple-health), and when it last did | Added and deleted in Settings |
| `workout_items` | The person's exercises | Added, renamed, archived, extra units turned on and off. Unit changed or deleted only if nothing is recorded |
| `workout_logs` | One weight of one exercise per row, with what else was recorded | Added, changed, deleted |
| `food_items` | The person's ingredients | Added, renamed, moved to another group, archived. Deleted only if nothing is recorded |
| `food_logs` | One ingredient of one [meal](#meals) per row | Added, deleted |
| `meals` | How much a meal was liked, and its note | Added, changed, deleted |
| `categories` | The groups of symptoms and of ingredients, and the group every exercise belongs to in the database | Of symptoms and ingredients added, renamed and moved. Of exercises added when there is none |
| `user_preferences` | The person's [settings](#settings), such as how the stool sheet is arranged | Changed |
| `home_tasks` | The home tasks two people share, and the [routines](#routines) and [supplements](#supplements) of one | Added, changed, archived. Deleted only if nothing is recorded |
| `home_task_entries` | One time a task was done, or several at once | Added, deleted |
| `home_settings` | What the two set for their home | Changed |
| `home_sheet_pages` | The icon and the empty rows of a printed page of the home | Added once something is chosen, changed |
| `partner_links` | Which two people are linked | Only read |
| `notes` | The [messages](#messages) two linked people write to each other | Added, deleted. Of a sent one only the read hour, the favourite and the reactions change |
| `push_subscriptions` | The devices on which a person gets [notifications](architecture.md#notifications), and the address of each | Added when the app opens, deleted when they are turned off or on signing out |
| `notes_digest_state` | The last day `home-reminders` looked for unread messages of a person | Not used by the app |
| `habit_items`, `habit_logs` | Earlier habits, and the days they were marked | Only read, to make a [routine](#routines) of one |
| `period_logs` | One row per day of a period. `intensity` is empty for a day marked in the calendar | Recorded in the calendar of the card Period, and shown as a line in the weeks and in the calendar of Stool |

- The tables are in Supabase, defined in [`supabase/schema.sql`](../supabase/schema.sql).
- Every row belongs to one person (`user_id`), and the database gives a person only their own rows. The tables of the home have an `owner_id`, whoever added the row, and both linked people can read and change it. A routine or a supplement is only for its owner.
- `updated_at` tells two versions of a record apart ([saving](architecture.md#saving)).

## Stool

One row per bowel movement. A day without one has no row.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#e3d6ca", "primaryBorderColor": "#544038", "primaryTextColor": "#1f2b30", "lineColor": "#544038", "tertiaryColor": "#f7f1ec", "attributeBackgroundColorOdd": "#ffffff", "attributeBackgroundColorEven": "#f7f1ec"}}}%%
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
        smallint utc_offset "minutes ahead of world time there, null: unknown"
        smallint bristol_scores "array 1-7, never empty"
        text color
        text floatation
        text amount "pellets"
        text piece_amount "pieces"
        text size "Small / Medium / Large"
        text characteristics "array"
        text hygiene "array: paper and cleaned with"
        text symptoms "array"
        smallint time_on_toilet_minutes "1-60"
        boolean time_on_toilet_or_more "with 30: 30+"
        text note
        timestamptz updated_at
    }
    STOOL_OPTIONS {
        uuid id PK
        uuid user_id FK
        text kind "color / symptom / floatation / characteristic / paper / washed"
        text label "unique per kind"
        text swatch "color only"
        int sort_order
        boolean is_archived "archived"
    }
    USER_PREFERENCES {
        uuid user_id PK
        jsonb prefs "stoolSheet, orders"
    }
```

Solid lines are foreign keys, to `auth.users`. Dotted ones are not: **a stool keeps the word itself, not a link to the option**, so archiving, renaming or deleting an option never changes a past record.

### Where each section is stored

| On the stool sheet | Column | Own words, by `kind` |
|---|---|---|
| Type | `bristol_scores` | |
| Symptoms | `symptoms` | `symptom` |
| Details | `characteristics`, `floatation` | `characteristic`, `floatation` |
| Pellets | `amount` | |
| Pieces | `piece_amount` | |
| Size | `size` | |
| Colour | `color` | `color` |
| Paper | `hygiene` | `paper` |
| Cleaned with | `hygiene` | `washed` |
| Time on toilet | `time_on_toilet_minutes`, `time_on_toilet_or_more` (30 with it means "30+") | |
| Note | `note` | |

## Symptoms

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#dedbe9", "primaryBorderColor": "#5b5478", "primaryTextColor": "#1f2b30", "lineColor": "#5b5478", "tertiaryColor": "#f5f4f9", "attributeBackgroundColorOdd": "#ffffff", "attributeBackgroundColorEven": "#f5f4f9"}}}%%
erDiagram
    CATEGORIES ||--o{ SYMPTOM_ITEMS : groups
    SYMPTOM_ITEMS ||--o{ SYMPTOM_LOGS : "days"
    SYMPTOM_ITEMS ||--o{ SYMPTOM_DIARY : "notes"
    USER ||--o{ CHECKINS : "a note a day"

    CATEGORIES {
        uuid id PK
        text item_type "symptom"
        text name "unique per person"
    }
    SYMPTOM_ITEMS {
        uuid id PK
        text name "unique per person"
        uuid category_id FK
        boolean is_archived "archived"
        date created_date
        timestamptz updated_at
    }
    SYMPTOM_LOGS {
        uuid id PK
        uuid item_id FK
        date date
        numeric value "1 to 5 on a slider, else empty"
        timestamptz updated_at
    }
    SYMPTOM_DIARY {
        uuid id PK
        uuid item_id FK
        date date "one note a symptom a day"
        text title "only in older ones"
        text content "the note"
        timestamptz updated_at
    }
    CHECKINS {
        date date PK
        smallint mood "1 to 5, or empty"
        smallint energy "1 to 5, or empty"
        smallint overwhelm "1 to 5, or empty"
        text note "about how the day felt"
        text symptoms_note "about all symptoms of the day"
        timestamptz updated_at
    }
```

- **A day without a row is unknown.** It never means a day free of symptoms.
- **`value` of a slider** is the number chosen, from 1 to 5. Two rows of one slider on a day, from two phones, show the last changed, and the next tap leaves one.
- **`value` of anything else is empty** in what the app records. Older rows keep theirs, how strong it was from 1 to 3. Up to 28 August 2026 it is always 1, so there it says nothing about how strong a symptom was.
- **Two rows of one symptom on a day** count once, and a tap takes both away.
- **An empty number in `checkins`** is a question without an answer, never a low one.
- **Sliders of your own** are rows of `symptom_items`, all in one category that no screen shows. `feelingGroups` marks it with `"scale"`.
- **One-off symptoms** are rows of `symptom_items` in one category that no screen shows, which `oneOffs` in the settings names. Each has a row of `symptom_logs` for its day, and its note in `symptom_diary`.
- **`symptom_diary`** also has older notes on other symptoms. The app shows them and never changes them.
- **Different columns of `checkins`** changed on two phones go together.
- **Feelings that are there or not,** such as sadness, are symptoms too. `feelingGroups` in the [settings](#settings) says which groups stand below How you feel.

## Journal

```mermaid
erDiagram
    journal_entries {
        uuid id
        date date "the day it is about"
        text title "only on some, empty otherwise"
        text body "never empty"
        timestamptz created_at "its hour"
        timestamptz updated_at
    }
```

- **The words stand as text,** with a sign at the start of a line that is a heading or a point ([which ones](architecture.md#writing)). A line nobody changes stays exactly as it was stored.
- **The hour is that of `created_at`,** by the clock of the phone, and only when it falls on `date`. Otherwise the entry was written down later, and [its hour isn't known](architecture.md#journal).
- **A day without a row** says nothing about that day.

## Blood pressure

```mermaid
erDiagram
    blood_pressure {
        uuid id "made from the time and numbers when sent from Health"
        timestamptz measured_at
        int systolic "40 to 300"
        int diastolic "20 to 200"
        int pulse "20 to 300, empty when unknown"
        text note
        timestamptz updated_at
    }
```

- **High, low and normal** aren't stored. They come from the numbers ([rules](architecture.md#blood-pressure)).
- **A day without a row is unknown.**

## Workout

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#dcdfc4", "primaryBorderColor": "#51562f", "primaryTextColor": "#1f2b30", "lineColor": "#51562f", "tertiaryColor": "#f4f5ea", "attributeBackgroundColorOdd": "#ffffff", "attributeBackgroundColorEven": "#f4f5ea"}}}%%
erDiagram
    USER ||--o{ WORKOUT_ITEMS : "chooses exercises"
    CATEGORIES ||--o{ WORKOUT_ITEMS : groups
    WORKOUT_ITEMS ||--o{ WORKOUT_LOGS : "weights"

    WORKOUT_ITEMS {
        uuid id PK
        text name "unique per person"
        uuid category_id FK
        text unit "kg / minutes / reps / any other word"
        text_array extra_units "what else is asked for"
        boolean is_archived "archived"
        date created_date
        timestamptz updated_at
    }
    WORKOUT_LOGS {
        uuid id PK
        uuid item_id FK
        date date
        numeric weight_kg "in the unit of its exercise"
        jsonb extras "other values by unit, above 0"
        timestamptz updated_at
    }
```

- An exercise can have several weights on one day. A day without one has no row.
- **`extras`** holds the other values by unit: `{"minutes": 25}`. A unit that isn't there wasn't recorded. The database takes only numbers above 0.
- **`extra_units`** only says what is asked for. A unit taken out of it leaves the values in `extras` as they are.
- **Different columns, and different units in `extras`,** changed on two phones go together.
- **Both are sent only when they hold or change something,** so a weight alone is saved as `weight_kg`.
- **A weight has no hour of its own.** Within a day the one saved last, by `updated_at`, counts as the last. Changing an earlier one makes it the last.
- The app doesn't show categories. A new exercise goes to "Cardio" if it is counted in minutes and to "Strength Training" otherwise, or to the person's first workout category if that one is missing.

## Meals

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#d5e6d2", "primaryBorderColor": "#4c6a48", "primaryTextColor": "#1f2b30", "lineColor": "#4c6a48", "tertiaryColor": "#f1f7f0", "attributeBackgroundColorOdd": "#ffffff", "attributeBackgroundColorEven": "#f1f7f0"}}}%%
erDiagram
    USER ||--o{ FOOD_ITEMS : "chooses ingredients"
    CATEGORIES ||--o{ FOOD_ITEMS : groups
    FOOD_ITEMS ||--o{ FOOD_LOGS : "was in"
    USER ||--o{ MEALS : "says of a meal"
    FOOD_LOGS }o..o| MEALS : "same date and meal_tag"

    FOOD_ITEMS {
        uuid id PK
        text name "unique per person"
        uuid category_id FK
        boolean is_archived "archived"
        date created_date
        timestamptz updated_at
    }
    FOOD_LOGS {
        uuid id PK
        uuid item_id FK
        date date
        text meal_tag "which meal, null: not by meal"
        numeric value "how many times, never an amount"
        uuid product_id "kept, always null here"
        timestamptz updated_at
    }
    MEALS {
        uuid user_id PK
        date date PK
        text meal_tag PK
        smallint rating "1-5, null: not said"
        text note
        timestamptz updated_at
    }
```

| `meal_tag` | In the app |
|---|---|
| `Breakfast`, `Lunch`, `Dinner` | The meal of that name |
| `Morning snack`, `Afternoon snack` | Snack, Morning or Afternoon |
| `Snack` | Snack, Unknown: nothing says which part of the day it was. No new one is made |
| Null or anything else | Not by meal |

- **A day without a row is unknown.**
- **A row in `meals`** is there only once something was said of the meal. Emptied again, it stays with both null, and counts as nothing said.

## Our home

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#e3d6e0", "primaryBorderColor": "#5f4358", "primaryTextColor": "#1f2b30", "lineColor": "#5f4358", "tertiaryColor": "#f7f1f6", "attributeBackgroundColorOdd": "#ffffff", "attributeBackgroundColorEven": "#f7f1f6"}}}%%
erDiagram
    PARTNER_LINKS ||--o{ HOME_TASKS : "two people share"
    HOME_TASKS ||--o{ HOME_TASK_ENTRIES : "times done"
    PARTNER_LINKS ||--o| HOME_SETTINGS : "set together"
    PARTNER_LINKS ||--o{ HOME_SHEET_PAGES : "choose together"

    HOME_TASKS {
        uuid id PK
        uuid owner_id FK "who added it"
        boolean is_shared "false is a routine or a supplement"
        boolean is_supplement "on the card Supplements"
        boolean print_only "a routine only on paper"
        text name
        text category "its group"
        text repeat "daily / weekdays / weekly / monthly / quarterly / twice-yearly"
        smallint every "once in so many, 1-30"
        date starts_on "with every: a day in the first one"
        smallint per_period "how many times each, 1-15"
        smallint days "array, 0 is Monday, empty is all"
        text section "a routine's earlier group, empty once changed"
        text note
        boolean print_note
        text icon
        date remind_from "the first day of an email, empty is none"
        text remind_at "09:00"
        date reminded_on "the last email, only written by home-reminders"
        int sort_order
        boolean is_archived
        timestamptz updated_at
    }
    HOME_TASK_ENTRIES {
        uuid id PK
        uuid task_id FK
        uuid person_id FK "empty is both together"
        date date "the first day of what it covers"
        text covers "day / week / month / quarter"
        date month
        numeric amount
        uuid added_by FK
        timestamptz created_at "when it was marked"
        smallint utc_offset "minutes ahead of world time there, null: unknown"
    }
    HOME_SETTINGS {
        uuid owner_id PK
        jsonb prefs "tracking, started, country, holidaysOff"
    }
    HOME_SHEET_PAGES {
        uuid id PK
        uuid owner_id FK "who chose first"
        text kind "daily / weekly / monthly / seasonal"
        text name "such as Daily home tasks"
        text icon "empty is none"
        smallint write_in "empty rows, 0-4"
        timestamptz updated_at
    }
```

- **A day without an entry isn't recorded as not done.**
- **The group of a task** is one name. Read in this order, the first that isn't empty: `section` (only of a routine), `page`, `category`. Once the group is changed, `category` has it and the other two are empty (`tasksFrom`, `ALONE`).
- An entry is never changed: it is taken away and another added.
- **`utc_offset` is null** for an entry marked before the column was there, and for a day taken over from an earlier habit.
- `icon` is a Lucide picture, such as `lucide:sofa`, one of another set in `morePictures.ts`, such as `hugeicons:tongue`, or one of the short names in `pictures.tsx`, such as `bed`.
- If both people have a row of settings, the older one counts.
- **A printed page** has a row only once something was chosen for it. If both people have one for the same page, the one changed last counts.

| Key in `home_settings.prefs` | Meaning |
|---|---|
| `tracking` | `paper` or `phone` |
| `started` | The day the weekly and yearly sheets count from |
| `country` | For the bank holidays, such as `PL` |
| `holidaysOff` | The groups that have the holidays crossed out |

## Routines

They are rows of the same two tables as [Our home](#our-home), with these differences:

| | Our home | Routines |
|---|---|---|
| `home_tasks.is_shared` | `true` | `false` |
| Who can read and change it | Both linked people | Only its owner |
| `home_task_entries.person_id` | Either person, or empty for both | Always the owner |
| Settings | `home_settings`, for both people | `routines` in `user_preferences`, with the same keys |
| Icon and empty rows of a printed page | `home_sheet_pages` | `homeSheets` in `user_preferences` |
| `print_only` | Not in the app | On the printed sheets and in Edit, never recorded |
| `remind_from` | An email to both | Never set |

- **Until a routine setting is chosen,** `started` and `country` are those of the home.
- **Neither list reads the printed pages of the other,** also where the names are the same.
- **An earlier habit becomes a routine** when the person taps Add. Its rows stay as they are.

| From | To |
|---|---|
| `habit_items` | A `home_tasks` row with the same `id`, planned every day. If a routine has that name already, the days go to it |
| `habit_logs` | One `home_task_entries` row for each day, with the `id` of the log. A day the routine has already is left out |
| A `value` of 0 | Nothing: it wasn't done |
| A `value` above 1 | An amount, such as minutes of sleep. That habit isn't offered |

## Supplements

They are stored as [routines](#routines) are, apart from this:

| | Routines | Supplements |
|---|---|---|
| `home_tasks.is_supplement` | `false` | `true` |
| `home_tasks.category` | Any group | `Morning`, `Afternoon`, `Night` or `Daily`. Anything else counts as `Daily` |
| `home_tasks.per_period` | Times each | Planned doses |
| One `home_task_entries` row | One time done | One dose. A day can have more of them than planned |
| Settings | `routines` in `user_preferences` | `supplements`, with the same keys and `appOnly` |

- **Only in the app:** `appOnly` has the `id` of a supplement that stays off the paper, such as `{"<id>": true}`. Absent or `false` = on paper too.
- **Routines and Our home never count them** (`listOf` in `home.ts`).

## Messages

One row per message. The first one of a conversation holds its topic and type, and the others point to it.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#e3d6e0", "primaryBorderColor": "#5f4358", "primaryTextColor": "#1f2b30", "lineColor": "#5f4358", "tertiaryColor": "#f7f1f6", "attributeBackgroundColorOdd": "#ffffff", "attributeBackgroundColorEven": "#f7f1f6"}}}%%
erDiagram
    PARTNER_LINKS ||--o{ NOTES : "two people write"
    NOTES ||--o{ NOTES : "answers, by thread_root_id"

    NOTES {
        uuid id PK
        uuid sender_id FK
        uuid recipient_id FK
        uuid thread_root_id FK "empty is the first message"
        uuid reply_to_id FK "the message it quotes"
        text category "note / reminder / appreciation / question"
        text subject "the topic, empty is the first message itself"
        text body
        timestamptz created_at
        timestamptz last_message_at "of the whole conversation"
        timestamptz sender_read_at "on the first message"
        timestamptz recipient_read_at "on the first message"
        boolean sender_favourited "on the first message"
        boolean recipient_favourited "on the first message"
        text sender_tapback "heart / like / dislike / laugh / sad / kiss / cute"
        text recipient_tapback "the same"
    }
```

- **The database sets the hours**, `created_at` and `last_message_at`, and marks a conversation as read for whoever writes in it.
- **A favourite is shared:** both columns are written together, and one of them is enough.
- **Deleting the first message** takes all the others along.
- `notes` has no `updated_at`. What tells two versions apart are the columns that can change.

## Settings

`user_preferences` is one row per person, with every setting in `prefs`.

| Key | Meaning |
|---|---|
| `stoolSheet` | `order`, `hidden` (archived sections) and `off` (archived choices of a fixed scale). Absent = the built-in arrangement |
| `orders` | The order of the person's own words, under `stool:<section>`, of the exercises, under `workout`, and of the symptoms, under `symptoms`. The groups of a list stand under `symptoms groups`, `feelings groups`, `meals groups`, `routines own groups` and `home own groups`, and how often a task comes under `routines groups` and `home groups`, all only while they are not from A to Z. The parts of the day stand under `supplements groups` once they were moved |
| `oneOffs` | The id of the category of the one-off symptoms. Absent = none was added |
| `feelingGroups` | The groups of symptoms that stand on How you feel, by their id, such as `{"<id>": true}`, and the category of the sliders of your own, with `"scale"`. Absent = all stand on Symptoms |
| `names` | What the person calls a word, by the stored one, under the same list names: `{"stool:how": {"Smelly": "Strong smell"}}`. A word that isn't there goes by its stored name |
| `daysShown` | How many days the dates show, 3 to 7. Absent = 7 |
| `hiddenOnDay` | The areas the person hides from Day, such as `{"workout": true}`. Absent = everything is shown |
| `weeklyEmail` | The hour of the [weekly email](architecture.md#weekly-email), such as `"09:00"`. Absent or null = no email |
| `weeklyWithout` | What that email leaves out, such as `{"stool": true, "home": true}`: `stool`, `symptoms`, `feelings`, `workout`, `meals`, `supplements`, `routines` or `home`. Absent = everything is in it |
| `journalLock` | Whether the [journal is locked](architecture.md#the-lock). Absent = it isn't. The passkey is only on each device |
| `pressureDeleted` | The readings from Health that were deleted, by their id, such as `{"c65e03c9-…": true}`, so that they don't come back |
| `homeDates`, `routineDates`, `supplementDates` | Whether each home task, routine or supplement shows when it was last done. Absent = shown |
| `turned` | The groups, cards and headings that are the other way round than they start, such as `{"stool log": true}`. Absent = as they start |
| `routines`, `supplements` | How [routines](#routines) and [supplements](#supplements) are tracked and printed |
| `homeSheets` | `pages`: the icon and the empty rows of each printed page of the [routines](#routines) and [supplements](#supplements), such as `{"daily/Daily routines": {"icon": "lucide:moon", "writeIn": 2}}`. Absent = none. Its other keys aren't read, and are kept |
| `homeNames` | `partner`: what the person calls the other one. Absent = "Partner" |

## On the phone

Records and unsent changes are kept in the browser's IndexedDB. How they are sent: [architecture → Saving](architecture.md#saving).
