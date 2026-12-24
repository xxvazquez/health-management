<img src="public/logo.webp" alt="" width="64">

# Lauva

A personal health tracker. Log food, symptoms, supplements, habits, digestion, workouts, cycle, coffee and home tasks with a tap, then see what they add up to.

**Live at [lauva.pl](https://lauva.pl)**. Signed out, it opens with example data.

| Log | Trends | Digestion | Health |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/log.png" alt="Log: the day's check-in, stool types and sections" width="190"> | <img src="docs/images/trends.png" alt="Trends: highlights of the last 30 days" width="190"> | <img src="docs/images/digestion.png" alt="Digestion: Bristol types over the last 30 days" width="190"> | <img src="docs/images/health.png" alt="Health: the next visit and what to raise" width="190"> |

- **Works offline** and syncs through Supabase once you sign in
- **Installs as an app** on iPhone (Safari) and Android (Chrome), and runs as a website on desktop
- **Feels like a native iOS app:** tap to log, swipe, drill down

## Contents

- [What's in the app](#whats-in-the-app)
- [Getting started](#getting-started)
- [Tech stack](#tech-stack)
- [How it fits together](#how-it-fits-together)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Good to know](#good-to-know)
- [More docs](#more-docs)

---

## What's in the app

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

Every screen and the rules behind its numbers: **[docs/features.md](docs/features.md)**.

### Day, the new app

One phone screen (`/day`) that will replace the pages above. So far it has the week, the calendar and stool. It shows invented records and is connected to no database. How it works: **[docs/architecture.md](docs/architecture.md#day-the-new-app)**.

---

## Getting started

Needs **Node 24** (see `.nvmrc`).

```bash
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000). It runs on example data with no setup.

### Connect Supabase

1. Create a Supabase project
2. Run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor
3. Copy `.env.local.example` to `.env.local` and fill it in
4. Choose **Log in** in the app's menu

| Variable | Enables |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sign-in and sync |
| `LAUVA_TEST_PROJECT` | Host of the Supabase test project. On this branch the build refuses any other remote project |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Push notifications (also needs the `VAPID_PRIVATE_KEY` secret in Supabase) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google Drive ([setup](docs/architecture.md#google-drive)) |

### Commands

| Command | Does |
|---|---|
| `npm run dev` | Dev server on port 3000 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm run test` | Unit and component tests (Vitest) |
| `npm run build` | Production build into `out/` |
| `npm run test:smoke` | Browser tests against `out/` ([how to run them](docs/architecture.md#testing)) |

---

## Tech stack

| | |
|---|---|
| App | Next.js 16 (App Router, static export), React 19, TypeScript |
| Styling | Tailwind CSS 4, design tokens in `src/app/globals.css` |
| Backend | Supabase: Postgres, Auth, Row-Level Security, Edge Functions |
| On the device | IndexedDB: a cache plus a queue of unsent changes |
| Charts, icons | Recharts, Lucide |
| PDF | pdf-lib with fontkit and Inter (`public/fonts/`), loaded only when printing |
| Tests | Vitest, Playwright |

---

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

Full detail: **[docs/architecture.md](docs/architecture.md)**.

---

## Project structure

```
src/
  app/                one folder per page; (old)/ holds the earlier screens
  components/         UI by area; ui/ holds the shared primitives
  data/               saving and loading for the new Day app
  day/                the new Day screen
    parts/            what every card can use
    stool/            what only stool uses
  lib/
    aggregations/     the calculations behind each dashboard
    canonical/        items + logs → the shape dashboards read
    db/               IndexedDB cache and write lock
    supabase/         client, sync, outbox, direct writes
  taxonomy/           categories, food groups, naming rules
supabase/
  schema.sql          full schema and RLS: the source of truth
  functions/          Edge Functions: reminders, push, email, imports
  tests/              RLS isolation tests
e2e/                  Playwright smoke tests
docs/                 the detail behind this page
```

---

## Deployment

**A push to `main` goes live.**

| Workflow | Runs | Does |
|---|---|---|
| `deploy.yml` | Push to `main` | Runs the `check.yml` and `check-supabase.yml` checks and, only if they all pass, publishes to GitHub Pages at `lauva.pl` |
| `check.yml` | Pushes to `feature/day-first-app`, pull requests, and every deploy | Lint, types, tests, build and smoke tests |
| `check-supabase.yml` | `supabase/` changes on `feature/day-first-app` or a pull request, and every deploy | Edge Function and RLS checks |
| `deploy-functions.yml` | `supabase/functions/` changes | Deploys the Edge Functions and their secrets |
| `weekly-export.yml` | Sundays | Emails your data as encrypted JSON ([setup](docs/architecture.md#weekly-email-export)) |
| `backup.yml` | Sundays | Emails an encrypted dump of the whole database ([restoring](docs/architecture.md#database-backups)) |

Schema changes aren't deployed: run them in Supabase's SQL editor **before** pushing code that needs them.

---

## Good to know

- **Styling:** use the design tokens and the shared components in `src/components/ui/`.
- **The logo and app icons** are made from `docs/images/logo.webp` by `node scripts/icons.mjs`. Run it again instead of editing them by hand.
- **Password reset** needs `https://lauva.pl/reset/` and `http://localhost:3000/reset/` in Supabase → Auth → Redirect URLs.
- **Email** needs a verified Resend domain ([details](docs/architecture.md#email)).
- **One partner per account,** by design. There's no in-app unlink yet.
- **Version:** the footer shows `v<major.minor>.<commit count>`, the commit hash and its date.

---

## More docs

| Doc | Read it for |
|---|---|
| [Features](docs/features.md) | What each screen does and how figures are calculated |
| [Architecture](docs/architecture.md) | Sync, offline, background jobs, email, testing, backups |
| [Data model](docs/data-model.md) | The database schema, with ER diagrams |
| [Design system](docs/design-system.md) | Colours, type and shared components |

---

All rights reserved. The source is visible for reference, not for reuse. See [LICENSE](LICENSE).
