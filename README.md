<img src="public/logo.webp" alt="" width="64">

# Lauva

A personal health tracker for the phone, for stool, symptoms, feelings, a journal, blood pressure, workout, meals, supplements, routines, the period and home tasks. It is live at [lauva.pl](https://lauva.pl).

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

<img src="docs/images/app.webp" alt="Diary, Trends and Home with sample data" width="800">

Three places at the bottom: Diary to record, Trends to see what changed, and Home for what two people do together. `/demo` has the same with sample data, open to anyone. Once opened, it also works without a connection.

| Part | What it does |
|---|---|
| **Dates** | In a band at the top of Stool, Feelings, Journal, Blood pressure, Workout, Meals and Supplements: the last seven, or 3 to 6 as chosen in Settings. A tap goes to that day, and one on today opens the calendar. Swipe for earlier weeks. An icon in the header of Stool, Feelings, Workout, Meals and Supplements hides them |
| **An earlier day** | Each card has a day of its own. While it isn't today, the card says which day it is, with "Back to today" beside it |
| **Below the dates** | What was recorded on those days, each stool with its hour, each reading with its two numbers, and each exercise with its number, on the same line every day. Below it "Log", with what there is to record |
| **A question first** | Before anything is recorded on an earlier day, or that isn't planned for the day |
| **Period** | One line at the end of Diary with your latest period. It opens a calendar to tap its days in, and they show as a line in the weeks and in the calendar of Stool |
| **Calendar** | One for each card, by month, with what was recorded each day. Tap a day to go there, or the legend to see only some. On Home it says how many home tasks each of you did |
| **Stool** | Tap a type from 1 to 7 to add one, today or on an earlier day |
| **Stool details** | Hour, symptoms, how it was, size, colour, paper, cleaned with, time and a note. Every tap is saved |
| **Edit stool** | Move or archive sections, archive choices, add and rename your own words |
| **Symptoms** | Tap one you have, and again to take it away. Each says when you had it last. One note a day for all of them. What happens now and then, such as a nosebleed, is kept by its date with a note of its own |
| **Edit symptoms** | Add symptoms, put them in groups of your own, rename, sort, move or archive them. The groups go from A to Z, or in your own order |
| **Feelings** | Mood, energy and overwhelm from 1 to 5, each on a slider, and sliders of your own. Below them what you feel or not, such as sadness, and a note of its own |
| **What stands where** | A group of symptoms moves to Feelings, and back, with its pencil in Edit |
| **Journal** | The + begins an entry, kept as you write, several a day if you like, with headings and lists that look finished while you write. The week says when you wrote and never what. The list in its header has every entry, with a search |
| **Lock Journal** | In Settings. Opening the journal then asks for your face, finger or the code of the phone, or else for your password |
| **Blood pressure** | The readings of each day, blue when low, red when high and grey when normal. The + adds one, and a tap on one changes or deletes it |
| **From Apple Health** | A Shortcut on the iPhone sends the readings in Health by itself, by hand or on a day you choose. Only new ones are saved. Turned on in Settings, Apple Health |
| **Workout** | Tap an exercise to add a weight, starting from the last one, and whatever else you record with it, such as the time beside the distance. An arrow says whether it was more or less than the time before. Several weights a day, today or on an earlier day |
| **Edit workout** | Add exercises in kg, minutes, repetitions or a unit of your own, choose what else to record with each, rename, sort, move or archive them |
| **Meals** | Breakfast, lunch, dinner and snack, a morning and an afternoon one apart. Tap what was in it, or something you ate before to fill in all of it, or search for either. Say how much you liked it from 1 to 5, and add a note |
| **Edit meals** | Add ingredients, put them in groups of your own, rename, search or archive them, and put the groups in your own order |
| **Supplements** | What you take in the morning, the afternoon, at night or at any time of the day. A tap counts one dose, "1 of 2" when two are planned, and the + adds another one. In the app or on paper |
| **Edit supplements** | Choose app or paper, say how often and how many, and in which part of the day. Sort, move or archive them. One can stay in the app only, also while the others are on paper |
| **Routines** | What you do for yourself, such as a walk or a night routine. In the app, tap one once it is done. Each says when it was last done, in red once it is late. On paper, fill in a whole month at once |
| **Edit routines** | Choose app or paper, add, move, sort or archive routines, give them groups with names of your own, put those in your own order, and bring over earlier habits with their days. On paper, give a printed page an icon and empty rows |
| **Our home** | The home tasks, on Home. In the app, choose who did it once, then tap each task done: its icon takes the colour of that person, or both colours. On paper, fill in a whole month at once |
| **Edit our home** | Choose app or paper, add tasks, say how often they come and in which group they stand, sort or archive them, or drag one to another frequency or group, and put the groups in your own order. On paper, give a printed page an icon and empty rows |
| **Messages** | Conversations with your partner, on Home: the last ones and your favourites, with "New" on what you haven't read and how many at the bottom bar |
| **One conversation** | Write below it and send with Enter. Tap a message twice, or hold it, to react, copy or reply. Below the last one it says whether it was sent or read. What you didn't send stays as a draft on this phone |
| **Notifications** | Your phone says who wrote, never what, and a tap opens the conversation. What is still unread comes back once the next morning, and **Remind** under a message asks again. On an iPhone only in the installed app |
| **Print** | The sheets of a month as one PDF, for supplements, routines or home tasks, one page each for daily, weekly, monthly and yearly, with the groups on it. A whole month or from the 17th. Bank holidays can be crossed out for the groups chosen |
| **Email reminder** | A home task can ask for one. It comes once the task is overdue, to both people, and its link opens Home |
| **Weekly email** | Off until turned on in Settings. On Mondays it shows the results of the week before: stools by kind, the days of each symptom and feeling, how often mood, energy and overwhelm were low, middle or high, the last amount of each exercise, what you ate on most days, at which meal and what you liked most, the days of each supplement and routine, and who did what at home. You choose which of them are in it |
| **Trends** | How stools, exercises and routines changed, on how many days you had a symptom or felt low or high, what you ate on how many days and what you liked most, on how many days you took each supplement, how much you write and with which words, what goes with the cycle, and who did what at home. Over a week, 6 months, everything or a period of your own |
| **As you left it** | Diary, Trends and Home stay where and how they were when you go to another one, and also when the phone closes the app, until the day ends. A task, an exercise or a stool choice not saved yet opens again too |
| **No connection** | A card at the top says how many changes are only on this phone. They are sent once it is connected |
| **Needs your answer** | Appears only when a change couldn't be saved by itself. If two phones changed the same thing, such as the size of a stool, you see what differs, and when each was saved, and keep the old or the new one |
| **Settings** | Which areas Diary shows, how many days stand at the top, whether supplements, routines and home tasks say when they were last done, the lock of the journal, the weekly email, notifications of messages, readings from Apple Health, a copy of all your records in one file, Help, and your account with Sign out |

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
| `npm run clean` | Removes what tests and iCloud leave behind, such as `stool 2.ts`, and names the copies that differ from their original |

---

## Tech stack

| | |
|---|---|
| App | Next.js 16 (App Router, static export), React 19, TypeScript |
| Styling | Plain CSS in `src/day/styles/`, one file for each area |
| Writing in the journal | ProseMirror |
| Printed sheets | pdf-lib, Inter, the pictures of the tasks |
| On the device | IndexedDB: the records and the changes still to send |
| Database | Supabase (Postgres) |
| Emails | A Supabase Edge Function, sent through Resend |
| Notifications | Web push, from Supabase Edge Functions |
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
  classDef person fill:#dcc3d6,stroke:#5f4358,color:#2b1f28
  classDef device fill:#dcdfc4,stroke:#51562f,color:#23260f
  classDef choice fill:#eedfca,stroke:#6b5340,color:#33261a
  classDef cloud fill:#c7cdd3,stroke:#33373a,color:#1f2b30
  class tap,ask person
  class store,screen device
  class check,merge choice
  class server cloud
```

- **A change is stored on the phone first,** together with its record, and waits there until the database confirms it.
- **Nothing is overwritten unseen.** In the demo the database is an imitation in the browser.

Full detail: **[docs/architecture.md](docs/architecture.md#saving)**.

---

## Project structure

```
src/
  app/                the pages: Day at / and /day, Trends at /trends, the demo at /demo
  day/                the Day screen: week, calendar, answers
    parts/            what every card can use
    stool/            what only stool uses
    symptoms/         what only Symptoms and Feelings use
    journal/          what only the journal uses, with its lock
    pressure/         what only blood pressure uses
    workout/          what only workout uses
    meals/            what only meals use
    period/           the card of the period
    trends/           what only Trends uses
    home/             what home tasks, routines and supplements use, with the printed sheets
    messages/         what two linked people write to each other
  data/               saving and loading
  lib/                sign-in, the copy of all records, reordering a list, the version
supabase/schema.sql   the database
e2e/                  browser tests
supabase/functions/   home-reminders sends the emails, notify-message the notifications, blood-pressure receives readings from Apple Health
scripts/              make the icons, the pictures, the lettering, the palette and the licences, and clean up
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
| `deploy-functions.yml` | Changes to `supabase/functions/` or to this file | Runs the same checks and, only if they all pass, deploys the Edge Functions and their secrets |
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
| [Code navigation guide](docs/CODE_NAVIGATION_GUIDE.md) | Which file to open for a change, step by step |
| [Architecture](docs/architecture.md) | Files, saving, days and times, Edit stool, testing, backups |
| [Data model](docs/data-model.md) | What is stored, and where |
| [Design system](docs/design-system.md) | Colours, sizes and icons |
| [Palette](docs/palette.md) | Every colour as a picture, with its code |

---

All rights reserved. The source is visible for reference, not for reuse. See [LICENSE](LICENSE).

Icons, typeface and libraries by others keep their own licences, listed in `public/licenses.txt`. After changing a dependency, run `node scripts/licenses.mjs`.
