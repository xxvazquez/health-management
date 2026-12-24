<img src="public/logo.webp" alt="" width="64">

# Lauva

A personal health tracker for the phone, being built anew one part at a time. **So far it has stool.**

It isn't live yet: it opens with invented records and is connected to no database. The app at [lauva.pl](https://lauva.pl) is the [earlier one](docs/old/README.md), which this one will replace.

## Contents

- [What it has](#what-it-has)
- [Getting started](#getting-started)
- [Tech stack](#tech-stack)
- [How saving works](#how-saving-works)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Good to know](#good-to-know)
- [More docs](#more-docs)

---

## What it has

One screen, `/day`.

| Part | What it does |
|---|---|
| **Week** | Seven days with each stool and its hour. Swipe for earlier weeks |
| **Calendar** | Stools and period days by month. Tap a day to open it. A period can't be entered yet |
| **Stool** | Tap a type from 1 to 7 to add one, today or on an earlier day |
| **Stool details** | Hour, symptoms, how it was, pellets, pieces, size, colour, paper, cleaned with, time and a note. Every tap is saved |
| **Edit stool** | Move or hide sections, set two side by side, switch choices off, add your own words |
| **Needs your answer** | Shows a change that couldn't be sent. If two devices changed the same record, you choose which version stays |

---

## Getting started

Needs **Node 24** (see `.nvmrc`).

```bash
npm install
npm run dev
```

Open [localhost:3000/day](http://localhost:3000/day). It needs no setup and no account; what you add stays in that browser. The other addresses open the earlier app.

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
| Styling | One stylesheet, `src/day/day.css` |
| On the device | IndexedDB: the records and the changes still to send |
| Database | Supabase (Postgres), not connected yet |
| Tests | Vitest, Playwright |

---

## How saving works

```mermaid
flowchart LR
  tap["A tap"] --> store[("On the device<br/>record + unsent change")]
  store --> screen["Screen"]
  store -->|"sent when online"| check{"Same version<br/>as last seen?"}
  check -->|yes| server[("Database")]
  check -->|"no, different settings"| merge["Combined"] --> server
  check -->|"no, anything else"| ask["The person chooses"] --> server
  server -->|"loaded"| store
```

- **A change is stored on the phone first,** together with its record, and waits there until the database confirms it.
- **Nothing is overwritten unseen.** The database here is still an imitation in the browser.

Full detail: **[docs/architecture.md](docs/architecture.md#day-the-new-app)**.

---

## Project structure

```
src/
  app/day/            the page
  day/                the Day screen: week, calendar, answers
    parts/            what every card can use
    stool/            what only stool uses
  data/               saving and loading
supabase/schema.sql   the database
e2e/day.spec.ts       browser tests of Day
docs/                 the detail behind this page
  old/                the earlier app
```

The rest of `src/` and `supabase/functions/` belong to the earlier app.

---

## Deployment

The new app is on the branch `feature/day-first-app`. Pushing that branch runs the checks and publishes nothing. **A push to `main` goes live.**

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

- **It can't reach the live project.** The build refuses any Supabase project except one on this computer, a placeholder, or the test project named in `LAUVA_TEST_PROJECT`.
- **The logo and app icons** are made from `docs/images/logo.webp` by `node scripts/icons.mjs`. Run it again instead of editing them by hand.

---

## More docs

| Doc | Read it for |
|---|---|
| [Architecture](docs/architecture.md#day-the-new-app) | Files, saving, days and times, Edit stool |
| [Data model](docs/data-model.md) | What is stored, and where |
| [Design system](docs/design-system.md#day-the-new-app) | Colours, sizes and icons |
| [The earlier app](docs/old/README.md) | Its screens, tables and setup |

---

All rights reserved. The source is visible for reference, not for reuse. See [LICENSE](LICENSE).
