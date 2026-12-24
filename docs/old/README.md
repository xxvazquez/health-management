# The earlier app

The app that is live at [lauva.pl](https://lauva.pl), until the [new app](../../README.md) replaces it. Its pages are in `src/app/(old)/`. Signed out, it opens with example data.

- [Its screens](#its-screens)
- [Connect Supabase](#connect-supabase)
- [How it fits together](#how-it-fits-together)
- [Good to know](#good-to-know)

## Its screens

| Area | Route | What it's for |
|---|---|---|
| **Log** | `/log` | The day's check-in, stool, symptoms, supplements, cycle and habits, with Workout, Paper entry and a Timeline beside it |
| **Agenda** | `/agenda` | Reminders, expiring products and appointments, most urgent first |
| **Trends** | `/analytics` | What changed lately, dashboards by section, and possible links between symptoms and triggers |
| **Health** | `/medical` | Doctor visits, lab results, vitals and a printable visit summary |
| **Notes** | `/personal` | Journal, wishlists and shared discount codes |
| **Messages** | `/notes` | Private messages with a linked partner; hidden until one is linked |
| Settings | `/manage` | Everything editable: items, targets, lists, appearance, your data |
| Help | `/help` | A searchable guide for users |
| Google Drive | `/my-drive` | Browse Drive files, read-only |

Old routes still redirect: `/overview` → `/agenda`, `/doctors` → `/medical`, `/home` → `/personal`.

Every screen and the rules behind its numbers: **[features.md](features.md)**.

Its tables: **[data-model.md](data-model.md)**.

## Connect Supabase

1. Create a Supabase project
2. Run [`supabase/schema.sql`](../../supabase/schema.sql) in its SQL editor
3. Copy `.env.local.example` to `.env.local` and fill it in
4. Choose **Log in** in the app's menu

| Variable | Enables |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sign-in and sync |
| `LAUVA_TEST_PROJECT` | Host of the Supabase test project. On this branch the build refuses any other remote project |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Push notifications (also needs the `VAPID_PRIVATE_KEY` secret in Supabase) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google Drive ([setup](../architecture.md#google-drive)) |

## How it fits together

```mermaid
%%{init: {"theme": "base", "themeVariables": {
  "primaryColor": "#eef5f3", "primaryBorderColor": "#5c8a7a",
  "primaryTextColor": "#24313a", "lineColor": "#7d9a90",
  "fontFamily": "Inter, -apple-system, sans-serif", "fontSize": "14px"
}}}%%
flowchart LR
    subgraph browser["Browser — Next.js PWA (static export)"]
        ui["React UI"]
        idb[("IndexedDB<br/>cache + snapshots")]
        outbox["Outbox<br/>(queued writes)"]
        ui --> idb
        ui --> outbox
    end
    subgraph supa["Supabase"]
        pg[("Postgres + RLS")]
        auth["Auth"]
        ef["Edge Functions"]
    end
    outbox -->|"drain, retry/backoff"| pg
    pg -->|"pull: sign-in / focus / reconnect / 60s"| idb
    ui --> auth
    ui -.->|"direct features"| pg
    ef -->|"reminder + digest cron"| pg
    ef --> resend["Resend (email)"]
    ef --> push["Web Push"]
```

- **Supabase is the source of truth.** IndexedDB is only a cache.
- **Changes save on the device first,** then an outbox sends them with retry. Failed ones are shown, never dropped quietly.
- **There's no server of our own.** The site is static files; anything in the background runs in Supabase.
- **Every row belongs to a user.** Queries filter by `user_id`, and foreign keys are composite `(user_id, id)`. Tables shared with a partner rely on Row-Level Security.

Full detail: **[architecture.md](../architecture.md)**.

## Good to know

- **Password reset** needs `https://lauva.pl/reset/` and `http://localhost:3000/reset/` in Supabase → Auth → Redirect URLs.
- **Email** needs a verified Resend domain ([details](../architecture.md#email)).
- **One partner per account,** by design. There's no in-app unlink yet.
- **Version:** the footer shows `v<major.minor>.<commit count>`, the commit hash and its date.
