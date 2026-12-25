# Data model

What Lauva stores. So far that is **stool** and **workout**.

- [Tables in use](#tables-in-use)
- [Stool](#stool)
- [Workout](#workout)
- [Settings](#settings)
- [On the phone](#on-the-phone)

## Tables in use

| Table | Holds | In the app |
|---|---|---|
| `stool_logs` | One stool per row | Added, changed, deleted |
| `stool_options` | The person's own words for the stool sheet | Added, archived, deleted. Never renamed here: see `names` under [Settings](#settings) |
| `workout_items` | The person's exercises | Added, renamed, archived. Unit changed or deleted only if nothing is recorded |
| `workout_logs` | One weight of one exercise per row | Added, changed, deleted |
| `categories` | The group every exercise belongs to in the database | Added when there is none |
| `user_preferences` | How the stool sheet is arranged, the order of exercises | Changed |
| `period_logs` | One row per day of a period | Only shown, as a line in the week and in the calendar |

- The tables are in Supabase, defined in [`supabase/schema.sql`](../supabase/schema.sql).
- Every row belongs to one person (`user_id`), and the database gives a person only their own rows.
- `updated_at` tells two versions of a record apart ([saving](architecture.md#saving)).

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
        boolean time_on_toilet_or_more "with 30: 30+"
        text note
        text import_source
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
| Pieces | `piece_amount`, or `amount` in older rows | |
| Size | `size` | |
| Colour | `color` | `color` |
| Paper | `hygiene` | `paper` |
| Cleaned with | `hygiene` | `washed` |
| Time on toilet | `time_on_toilet_minutes`, `time_on_toilet_or_more` (30 with it means "30+") | |
| Note | `note` | |

## Workout

```mermaid
erDiagram
    USER ||--o{ WORKOUT_ITEMS : "chooses exercises"
    CATEGORIES ||--o{ WORKOUT_ITEMS : groups
    WORKOUT_ITEMS ||--o{ WORKOUT_LOGS : "weights"

    WORKOUT_ITEMS {
        uuid id PK
        text name "unique per person"
        uuid category_id FK
        text unit "kg / minutes / reps / any other word"
        boolean is_archived "archived"
        date created_date
        timestamptz updated_at
    }
    WORKOUT_LOGS {
        uuid id PK
        uuid item_id FK
        date date
        numeric weight_kg "in the unit of its exercise"
        timestamptz updated_at
    }
```

- An exercise can have several weights on one day. A day without one has no row.
- **A weight has no hour of its own.** Within a day the one saved last, by `updated_at`, counts as the last. Changing an earlier one makes it the last.
- An exercise counted in `steps` comes from Apple Health. It stays in the table and isn't shown.
- The app doesn't show categories. A new exercise goes to "Cardio" if it is counted in minutes and to "Strength Training" otherwise, or to the person's first workout category if that one is missing.

## Settings

`user_preferences` is one row per person, with every setting in `prefs`. The app uses these keys and leaves the rest as they are.

| Key | Meaning |
|---|---|
| `stoolSheet` | `order`, `hidden` (archived sections) and `off` (archived choices of a fixed scale). Absent = the built-in arrangement |
| `orders` | The order of the person's own words, under `stool:<section>`, and of the exercises, under `workout` |
| `names` | What the person calls a word, by the stored one, under the same list names: `{"stool:how": {"Smelly": "Strong smell"}}`. A word that isn't there goes by its stored name |
| `homeSheets` | For the printed sheets: `started` (the day the weekly and yearly ones count from), `country` (for the bank holidays, such as `PL`) and `holidaysOff` (the categories that have them crossed out). Absent = none crossed out |

## On the phone

Records and unsent changes are kept in the browser's IndexedDB. How they are sent: [architecture → Saving](architecture.md#saving).
