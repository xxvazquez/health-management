<img src="public/logo.webp" alt="" width="64">

# Lauva

A personal health tracker for the phone, for stool, workout and home tasks. It is live at [lauva.pl](https://lauva.pl).

Built with a Supabase project it asks to sign in; without one it opens with sample data.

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

One screen, Day, for whoever signs in. Shared, at the bottom, is for what two people do together. `/demo` has the same with sample data, open to anyone. Once opened, it also works without a connection.

| Part | What it does |
|---|---|
| **Week** | Seven days with each stool and its hour, and the last weight of each exercise done. Swipe for earlier weeks; an arrow at the top goes back to today |
| **Calendar** | Stools and period days by month. Tap a day to open it, or the legend to see only some of them. |
| **Stool** | Tap a type from 1 to 7 to add one, today or on an earlier day |
| **Stool details** | Hour, symptoms, how it was, pellets, pieces, size, colour, paper, cleaned with, time and a note. Every tap is saved |
| **Edit stool** | Move or archive sections, archive choices, add and rename your own words |
| **Workout** | Tap an exercise to add a weight, starting from the last one. Several weights a day, today or on an earlier day |
| **Edit workout** | Add exercises in kg, minutes, repetitions or a unit of your own, rename, sort, move or archive them |
| **Our home** | The home tasks, on Shared. Choose app or paper in Edit. In the app, tap a task to mark it as done by you, your partner or both. From paper, fill in a month with a tap for each task |
| **Edit our home** | Add tasks, say how often they come and how they stand on paper, sort or archive them |
| **Print** | The sheets of a month as one PDF, by page: daily, weekly, monthly and yearly. A whole month or from the 17th. Bank holidays can be crossed out for the categories chosen |
| **Email reminder** | A home task can ask for one. It comes once the task is overdue, to both people, and its link opens Shared |
| **No connection** | A line at the top says how many changes are only on this phone. They are sent once it is connected |
| **Needs your answer** | Appears only when a change couldn't be saved by itself. Example: one phone sets a stool's size to large while another, offline, sets it to small. Both versions are shown and you keep one |
| **Settings** | Your account, which areas Day shows, a copy of all your records in one file, Help, and Sign out |

---

## Getting started

Needs **Node 24** (see `.nvmrc`).

```bash
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000). It needs no setup and no account; what you add stays in that browser until the next day.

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
| Styling | Plain CSS in `src/day/styles/`, one file for each area |
| Printed sheets | pdf-lib, Inter, Lucide pictures |
| On the device | IndexedDB: the records and the changes still to send |
| Database | Supabase (Postgres) |
| Emails | A Supabase Edge Function, sent through Resend |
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
- **Nothing is overwritten unseen.** In the demo the database is an imitation in the browser.

Full detail: **[docs/architecture.md](docs/architecture.md#saving)**.

---

## Project structure

```
src/
  app/                the pages: Day at / and /day, the demo at /demo
  day/                the Day screen: week, calendar, answers
    parts/            what every card can use
    stool/            what only stool uses
    workout/          what only workout uses
    home/             what only home tasks use, with the printed sheets
  data/               saving and loading
  lib/                sign-in, the copy of all records, reordering a list, the version
supabase/schema.sql   the database
e2e/                  browser tests
supabase/functions/   home-reminders sends the reminder emails
scripts/              make the icons, the lettering and the licences
docs/                 the detail behind this page
```

---

## Deployment

**A push to `main` goes live** once the checks pass.

| Workflow | Runs | Does |
|---|---|---|
| `deploy.yml` | Push to `main` | Runs the `check.yml` and `check-supabase.yml` checks and, only if they all pass, publishes to GitHub Pages at `lauva.pl` |
| `check.yml` | Pushes to a `feature/` branch, pull requests, and every deploy | Lint, types, tests, build and smoke tests |
| `check-supabase.yml` | `supabase/` changes on a `feature/` branch or a pull request, and every deploy | Edge Function and RLS checks |
| `deploy-functions.yml` | Changes to `supabase/functions/` or to this file | Deploys the Edge Functions and their secrets |
| `backup.yml` | Sundays | Emails an encrypted dump of the whole database ([restoring](docs/architecture.md#database-backups)) |

Schema changes aren't deployed: run them in Supabase's SQL editor **before** pushing code that needs them.

---

## Good to know

- **Only the deploy reaches the live project.** Any other build refuses a Supabase project that isn't on this computer, a placeholder, or the test project named in `LAUVA_TEST_PROJECT`.
- **The logo and app icons** are made from `docs/images/logo.webp` by `node scripts/icons.mjs`. Run it again instead of editing them by hand.

---

## More docs

| Doc | Read it for |
|---|---|
| [Architecture](docs/architecture.md) | Files, saving, days and times, Edit stool, testing, backups |
| [Data model](docs/data-model.md) | What is stored, and where |
| [Design system](docs/design-system.md) | Colours, sizes and icons |

---

All rights reserved. The source is visible for reference, not for reuse. See [LICENSE](LICENSE).

Icons, typeface and libraries by others keep their own licences, listed in `public/licenses.txt`. After changing a dependency, run `node scripts/licenses.mjs`.
