# Data model

What the new app stores. So far that is **stool**.

- [Tables in use](#tables-in-use)
- [Stool](#stool)
- [Settings](#settings)
- [On the phone](#on-the-phone)
- [The other tables](#the-other-tables)

## Tables in use

| Table | Holds | In the app |
|---|---|---|
| `stool_logs` | One stool per row | Added, changed, deleted |
| `stool_options` | The person's own words for the stool sheet | Added, switched off, deleted |
| `user_preferences` | How the stool sheet is arranged | Changed |
| `period_logs` | One row per day of a period | Only shown, as marks in the calendar |

- For now the app fills them with invented records, in the browser. The real tables are in Supabase, defined in [`supabase/schema.sql`](../supabase/schema.sql).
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

## Settings

`user_preferences` is one row per person, with every setting in `prefs`. The app uses two of its keys and leaves the rest as they are.

| Key | Meaning |
|---|---|
| `stoolSheet` | `order`, `hidden`, `beside` (pairs sharing a row) and `off` (choices left out of a fixed scale). Absent = the built-in arrangement |
| `orders` | The order of the person's own words, under `stool:<section>` |

## On the phone

Records and unsent changes are kept in the browser's IndexedDB, apart from the earlier app's. How they are sent: [architecture → Saving](architecture.md#saving).

## The other tables

The database has more tables than the new app uses. They stay, with their records, and get their place here once the new app uses them. Until then: [data model of the earlier app](old/data-model.md).
