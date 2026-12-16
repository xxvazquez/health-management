# Lauva

A personal health tracker: food, symptoms, supplements, habits, stool, workouts, cycle, coffee and home tasks, plus dashboards to make sense of it. Live at **[lauva.pl](https://lauva.pl)**.

- Works fully offline, syncs to Supabase once you sign in
- Installs as a PWA on iPhone and Android, and works as a normal desktop site
- Designed to feel like a native iOS 26 app

---

## Contents

- [Pages](#pages)
- [How logging works](#how-logging-works)
- [Tech stack](#tech-stack)
- [Running it locally](#running-it-locally)
- [Project structure](#project-structure)
- [Architecture at a glance](#architecture-at-a-glance)
- [CI and deployment](#ci-and-deployment)
- [Maintainer notes](#maintainer-notes)
- [Further docs](#further-docs)

---

## Pages

Five main areas, in the phone tab bar and the desktop sidebar. Messages appears only once a partner is linked.

- A detail screen (a journal entry, a conversation, a visit, a marker, a wishlist, a Log section, a workout exercise) slides in from the right on a phone and closes with Back, the edge swipe, or by tapping its tab again.
- Long-press a row on a phone (right-click on desktop) for its actions: Log timeline entries (Edit · Show trends · Delete), journal entries (Open · Edit · Delete), codes (Copy · Share · Edit · Delete), wishlist items (Open · Share · Edit · Delete).

| Area | Route | What it's for |
|---|---|---|
| **Log** | `/log` | Tap-to-log for every tracking domain, plus a Summary of the day |
| **Agenda** | `/agenda` | One urgency-sorted list: reminders, expiring products, doctor follow-ups (tap one to open its visit), appointments; a switcher narrows it to Mine, Shared, Expiry (grouped Today → This week → … → Next year) or Medical; a ticked reminder stays for a moment so a second tap can undo it; a product is cleared as used up or thrown away from its sheet |
| **Trends** | `/analytics` | A dashboard per Log domain, plus Patterns |
| **Health** | `/medical` | An overview (coming visits, last blood test, the year's visits) that opens Visits, lab Results, Vitals and Doctors |
| **Notes** | `/personal` | Journal (an unsaved entry is kept on the device until saved or discarded; can be locked behind Face ID), Wishlist (search finds items across lists), shared discount Codes (one list; tap Copy, the row to edit, or swipe left for Delete). A recipe, wishlist item or code can be shared from its sheet |
| **Messages** | `/notes` | Private messages with a linked partner: All and Favourites, newest first, each row is the type's icon in a tinted circle, the latest message and its time, with a star before the time for favourites; unread rows fill the circle and show the text in bold and the time in the accent, read rows are greyed; swipe, hover or long-press a row to favourite, mark read/unread or delete; a new message is a type and the text; Return sends on desktop (Shift-Return for a new line); long-press or right-click a message for a tapback (❤️ 👍 👎 😂 😢 😘 🥰) or Reply, which quotes it in your bubble (↩ on hover replies too); a conversation's ⋯ menu reminds your partner about a message they haven't read, or deletes it for both after a confirmation |

Secondary pages:

| Page | Route | Where it lives |
|---|---|---|
| Settings | `/manage` | Sidebar foot / phone menu. Every editable list and option in the app |
| Help | `/help` | Sidebar foot / phone menu. Searchable plain-language reference |
| Google Drive | `/my-drive` | Account menu. Read-only Drive browser |

Old routes redirect: `/overview` → `/agenda`, `/doctors` → `/medical`, `/home` → `/personal`.

### Log

Sections: **Food · Symptoms · Supplements · Habits · Stool · Workout · Cycle · Coffee · Home · Summary**

#### Getting around

- **Phone:** Log opens on a list of your sections, each with the day's count (or the period day for Cycle), with Summary below it. "‹ Log", Back, an edge swipe or tapping Log in the tab bar returns to the list.
- A section's ⋯ menu and the app menu sit on the "‹ Log" row, so its title and date share the next one.
- **Desktop:** the sections are a tab row, with Summary as the last tab.
- Log always opens on Summary; clicking Log in the tab bar or sidebar from a section goes straight back to it, however many sections you switched through (Forward reopens them).
- Left open overnight, Log moves on to the new day; after 30+ minutes away the meal is re-picked for the time of day.
- **Deep links:** `/log/?tab=<section>` opens a section, e.g. `?tab=workout` or `?tab=summary`. Settings → Workout links back this way.
- **Toolbar:** search (or add), meal (Food), time. On desktop it sits beside the page title.
- **⋯ menu:** each section's title row has Manage items (its Settings section) and Show trends (its Trends dashboard).
- **Search:** tapping a result logs it and clears the search, keeping the field (and phone keyboard) up for the next one; × clears without closing the keyboard.
- **Categories:** a scrolling rail on a phone, a sidebar with logged counts on desktop. They follow your order from Settings (A–Z until you set one); items inside are A–Z.

#### Food

- The current meal's foods sit above the list as removable chips ("Dinner · 3"); the row is always there, so the first food fills it in place. "Save as recipe" opens a new recipe with those foods filled in; "Copy to…" logs them under another meal or day.
- **Usual:** what you log most at the chosen meal, most-logged first (the last 60 days count first).
- **In season** (under Usual): this month's in-season foods you haven't eaten lately; tap to log, × to hide.
- **Recipes** (a row under Usual, opens a sheet): tap one to log its foods (any already in that meal are skipped, so it never doubles up); ⓘ edits its foods, amounts (g, ml…), steps and rating, or shares it as text.
- **Products:** log a whole product's ingredients in one tap.

#### Supplements

- Tap a supplement once per dose: ✓, then 2, 3; a fourth tap clears the day.

#### Stool

- Tap a Bristol type (1–7) to start an entry; a sheet opens with that type picked and the time set to now.
- Every field in the sheet is one tap: Bristol types (several allowed), amount (pellets, pieces or both), size, colour (one row of swatches), floatation and time on toilet as cells (tap again to clear), symptoms as a checklist folded into one row that shows how many are ticked.
- Hygiene is two rows: the paper grade (one of four sheet glyphs, its name in the caption) and what you washed with. Stored values stay the full words ("Slightly Dirty", "Water and soap").
- Floatation reads as a scale with water-line glyphs: Floats, then Partly floats. Values show in sentence case everywhere ("Dark brown", "Partly floats"); Supabase keeps the stored words unchanged.
- The day's entries are listed below; tap one to edit or delete it.

#### Summary

- **Check-in** at the top: mood, energy and overwhelm, 1 (low) to 5 (high), each one row: name, stepped slider, and the chosen level named ("Unpleasant", "High"…), plus a wrapping note. Tap the current step again to clear it. On a phone it sits above the section list.
- **Last bowel movement** under the check-in, off until switched on in Settings → Stool options: when it was (up to the day shown), its Bristol type and band (hard / normal / loose), amount and size, colour, floating and anything noted with it. Tap it to open Stool.
- A timeline of everything logged that day, coffee included (a cup opens the Coffee section).
- On a wide desktop window the check-in and last bowel movement sit in a left column, with the timeline beside them; narrower windows and phones stack everything in one column.
- A meal is one row ("Dinner · 9 foods", its stars if rated). It opens a sheet to see its foods, rate it (1–5 stars), add a note or "Save as recipe" (a new recipe with its foods, rating and note filled in).
- Other rows show the useful detail on the right: a symptom's intensity, the sleep band. Tap any row to edit or delete it.

#### Workout

- A Log / Plan switch beside the time.
- **Log:** every exercise by category, with a `− value +` stepper (drag or tap the number for fine steps).
- **Plan:** the day's targets from your active plans, and a week row showing done, missed or short days. Logging a plan set writes a normal workout log.
- Logging a timed or counted exercise that's already in today asks first, then adds onto that entry. kg sets stay separate.
- Tap a value in a row's "today" line to edit or delete it.
- **Apple Health:** an iOS Shortcut can send each day's walking minutes and steps every evening (Settings → Workout → Apple Health). They land on Walking and Steps (created on first import); weight and blood pressure go to Health → Vitals.
- A one-off backfill shortcut sends past days as a `days` list or just the day objects joined by commas (up to 400 per run), e.g. a year of daily step totals.
- Steps come from the iPhone and, separately, the Watch; the day keeps the higher count, so a walk both recorded isn't doubled.
- One imported entry per kind per day: a re-run overwrites it with the latest value, and it replaces one typed in by hand that day.
- Imported values are read-only: on Log the row shows just the value and "Apple Health" (Steps always, Walking once imported); Vitals marks them "Apple Health".

#### Coffee

- Grouped by brand. Tapping a coffee opens a per-cup form: café, price, brewing, water temperature, tasting notes.
- The day's cups list below the coffees; tap one to edit or delete it.

#### Home

- Monthly counts of home and self-care tasks (one per time done), stepped by month instead of by day.
- Shared and Personal tabs; tasks grouped by category, each row showing how often it's done ("Every week", "Twice a day") and that month's count for you and your partner.
- A row opens a sheet to add what was done this time (− / + per person, halves typed as 3.5); the month's total adds it up. A month with nothing logged shows "Not counted", which the stats keep apart from 0.
- Shared tasks also take **Both**, for something you did together: it counts once for each of you, and once toward done of possible.
- Every entry is kept with who did it, who added it and when: the task's sheet lists its entries, and **History** (last row) the whole month's. Tap an entry to delete a mistake.
- Tasks, their category, how often they can be done, and the two names shown live in Settings → Home.

### Trends

Highlights first, then one dashboard per Log section, plus Patterns. The time range sits in the title row and opens on the last 30 days; a picked window (say 7 days) keeps rolling forward and carries to the other dashboards. Highlights, Patterns and Cycle have no range picker; Patterns and Cycle read the whole history. Trends starts on 1 Jan 2026, except Workout and Cycle, which keep everything (Apple Health back-fills steps further).

| Dashboard | Shows |
|---|---|
| Highlights | Needs attention, Health, Changed, then Areas. Health: the last blood test's two results furthest outside their range (value, unit, range, test date and age; tests over a year old are left out, "N more" opens Health), plus blood pressure averaging Low or Stage 1+ over the last 30 days (3+ readings), or else the latest weight in that time outside your own goal; each row opens its Health detail (`lib/healthLinks.ts`: a marker via `/medical?marker=<id>#results`, weight via `/medical?vitals=weight#vitals`), and the card is hidden when nothing qualifies. Areas: one row per area (Digestion, Symptoms, Mood, Energy, Overwhelm, Sleep, Cycle, Activity, Supplements, Habits) with its last-30-days figure and a 60-day line, "Not enough logged" when too little was logged, "Shown above" when Changed already shows that figure. Needs attention: hard or loose stools, a symptom, low mood/energy or high overwhelm on more than half its tracked days in each of the last three 30-day periods (enough days logged in each), with each period's figure; it replaces that item's Changed card. Changed: what changed most: the last 30 days (to yesterday) against the 30 before, as paired bars. Steps, training days, sleep, mood, energy, overwhelm, symptom days, supplement and habit consistency, food variety, hard stools and loose stools (each its own card). Only days a section was logged count; small changes are left out, as are items set to No schedule or As needed; a card opens its dashboard |
| Food | Overview (meals a week against your food targets), Variety, Meal patterns, Combinations (including the combos you rate highest), Ingredients |
| Patterns | Symptoms, hard or loose stools (Bristol 1–2 / 5–7, each movement at the average of its logged types), low mood and low energy (a check-in of 1–2) and high overwhelm (4–5) that show up more or less often after a food or supplement, or in a cycle phase, compared only within the same month (and cycle phase) so things that merely changed over time never link, then tested for chance; links are grouped under the symptom or outcome they share, strongest first; a link's sheet compares how strong the symptom was (1–3) with and without the trigger; Compare picks any symptom and trigger from searchable lists |
| Supplements, Habits | A card per item with the days you logged it and consistency against its schedule over the days the section was logged (under 7 scheduled days reads "New"); items set to No schedule (habits) or As needed (supplements) show only their days, never a score; Sleep shades each day by hours slept and shows the typical band instead; archived ones list their course dates and consistency |
| Digestion | One main chart: every movement as a dot at its Bristol type 1–7 with a smoothed trend line over the normal 3–4 band (each layer toggles from its legend), headed by the normal share, hard and loose shares, a thin bar of the type 1–7 mix, the usual (median) type and the most frequent type with its share — all following the week or month under the finger; a movement logged as several types counts once, as their average (a half rounds toward normal); regularity (movements a day, days without one, longest gap, usual time); each cycle phase as a row with its normal share, movement count and type mix bar, with a footer naming the most and least normal phase when they differ by 15 points or more (phases with at least 8 movements, shown once two qualify; follows the range, unlike Patterns' phase links); Patterns' possible links to hard or loose stools, over the same whole history and opening the same sheet; what came with bowel movements and which type it skews to; symptom days and each digestive symptom's own screen; usual colour, size, amount, hygiene and time |
| Workout | Each exercise first (latest value, change and a sparkline), then training days (step counts aren't sessions): the weekly average and a bar per Monday–Sunday week; an exercise opens its per-session chart with best, average and last; Steps instead shows the daily average with bars (a day each up to a month, weekly then monthly averages beyond), best day, latest and the previous period's daily average (when your history covers it) |
| Home | This month, 3 or 6 months, a year, all time or any custom run of months (`DateRangeFilter` in months), compared with the same stretch before it. Shared: each person's share and its change, done and done-of-possible, a two-sided bar per task, a month-by-month chart (counts per person, share, or done of possible), the split per category, done against possible, and each task by month as a shaded grid. Personal: an overall consistency ring and its change, each routine's rate in its own colour (tap for its tasks), what's going well and what needs attention, the rate month by month split by routine, and each task by month. Every task counts toward possible by its repeat, over the days that are over (today counts once it ends); a three-monthly or twice-yearly one once per quarter or half-year it was counted in. Months a task wasn't counted are left out, never zero |
| Cycle | Current cycle day and the next period (or how late it is), typical cycle length (the median the prediction uses), average period, variation, every cycle as a history row, a length chart from three cycles, mood, energy and overwhelm per phase (phases with at least 3 ratings, shown once two qualify) |

### Health

Health opens on an overview. Each list below is a screen of its own behind it ("‹ Health" goes back); `/medical/#results`-style links open one directly.

| Screen | Contents |
|---|---|
| Overview | **Coming up:** each booked visit by date and its optional time, with its open follow-ups and the notes tagged to that doctor type since the last visit there (tick one once it's been discussed; it stays in the care log marked "discussed" and the note's Discussed switch undoes it), plus "Prepare for this visit" (the Visit summary). Follow-ups not tied to a booked visit sit under **Other to-dos**; overdue ones show how many days late. **Last blood test:** the newest draw's count outside range (high/low/in range), its out-of-range results first as the same range-bar rows Results uses (band limits, value, unit, H/L), then the rest of that test behind "Show N more"; each row names the reading before when it's comparable (no lab recorded on either, or the same lab); tapping one opens its trend. **Visits:** a 12-month timeline, the three latest visits (each opens its sheet), then the way into Doctors and Vitals. The + adds an upcoming appointment, a past visit, something to raise, blood test results or a vitals reading |
| Visits | Grouped lists: upcoming dates, decisions/notes/observations, past visits with open follow-ups — one specialty filter over both; each visit opens in a sheet (Edit, follow-ups that open to edit, Delete visit) |
| Results | Every lab marker on a range bar (same band position on every row), value and unit in aligned columns, H/L flags, and the date each value was measured (an average shows the months it spans). A row whose newest reading is over a year old has a softer name and bar; its value, H/L flag and date stay as they are. The window menu opens on Latest (each marker's newest result, however old), then 6 months, 1/2/5 years and All time. Tap one for an Apple Health-style trend (6M–All, drag to read a point, swipe through time) and its readings. A PL/EN switch shows panel and marker names in Polish or English |
| Vitals | Blood pressure (low readings marked, ACC/AHA categories) and weight, in the same trend card as Results; optional weight-goal band. Readings can come in from Apple Health |
| Doctors | Read-only directory; editing is in Settings. Each doctor has a Visit summary (`/medical/summary/?doctor=<id>`): symptoms, blood results, vitals, supplements, that specialty's notes, open follow-ups and visits over 3, 6 or 12 months, ready to print or save as a PDF |

### Settings

A grouped list where each row opens its own screen. Everything editable in the app lives here.

| Group | What you can do |
|---|---|
| Tracking | Add, rename, archive or delete items and categories. Edit products, coffees and the Stool and Coffee option chips (Stool options also turns on the Summary's last bowel movement). Set food targets. Build workout plans. Home tasks (shared or personal, how often) and the names shown for you and your partner |
| Health | Doctors, doctor types, lab markers and panels, the weight goal |
| Lists | Reminder lists and wishlist lists |
| App | Appearance, visible sections, daily log reminders, usual meal times, Journal lock, data export and restore |

- **Order:** drag ≡ to reorder categories, sections, lists, doctor types, lab panels and option chips. Orders sync to every device.
- **Icons and colours:** ~1,900 searchable icons (Lauva's own plus [Lucide](https://lucide.dev)) and any colour via +. A picked colour is saved to **Your colours** and offered in every picker. Built-in categories start with their own icon; a new one gets its section's icon.
- **Food targets:** start from a diet (Everything, Pescatarian, Vegetarian, Vegan), then set each food group to at least / at most so many meals a week, or Off. Trends → Food measures against them.
- **Links in:** every Edit / Manage / Goal link elsewhere goes straight to its section, and to the doctor or list it came from (`settingsHref` → `/manage/?section=<title>&item=<id>`).
- **Food products** and **Workout plans** open from a row at the bottom of the Food and Workout screens.
- **Workout plans:** lifts with a starting weight and weekly gain, and which days get +kg or a % of that week's base.
- **Visible sections:** show or hide each Log section (also hides it on Trends and its rows in Settings).
- **Log reminders:** an optional daily "remind me to log" time per shown section, skipped once that day is logged (not Home, which is counted monthly).
- **Notifications** are on by default once you sign in: the app asks for permission on your first tap and quietly re-subscribes the device if the subscription lapses. Only the bell at the top of Settings turns them off, per device, and they stay off until switched back on.
- **Your data:** export the whole account (messages included) as JSON, or one section or everything as CSV.
- **Restore:** load a JSON export back in; it only adds rows that are missing and never changes or deletes anything.
- **Journal lock:** Journal asks for Face ID, Touch ID or the device passcode (WebAuthn), and locks again after a minute away. Turning it on or off asks too. The setting syncs; each device makes its own key on first unlock. It's a privacy screen, not encryption, and a device without biometrics just shows Journal.

---

## How logging works

- **Tap-only.** No forms on the tracking tabs: pick a category, tap an item.
- **Symptoms** cycle through intensity 1 → 2 → 3 → clear. **Sleep** takes a band (`<5h` … `9h+`).
- **One-off symptoms** logged as observations in Health → Visits show under Symptoms as an **Isolated symptoms** row that opens them in a sheet.
- **A logged item** gets a filled circle with a tick (Reminders-style); a symptom's circle shows its level.
- **The day rolls over at 3 AM.** Anything logged before 3 AM counts toward the previous day.
- **Health's dates use the calendar day.** Appointment countdowns, booking, late to-dos and "Revisit on" switch at midnight, not 3 AM.
- **The meal is auto-picked by time:** Breakfast before noon, Lunch before 6pm, Dinner after that.
- **Time is editable** per entry, and the date stepper opens a calendar.
- **Logging later uses the usual time.** Another meal, or a past day, starts at that meal's time from Settings → Usual times (Breakfast 08:00 … Dinner 19:00), never later than now. A symptom's sheet asks when it started.
- **Days before you start logging an item don't count against it.** A supplement or habit is measured from its first log; an archived one stops at its last log.
- **Supplements and habits can have a schedule:** every day (default), N× a week, or specific weekdays. Consistency on Trends is measured against it; days off the schedule and today (until logged) never count as misses.
- **Or none:** a habit can be set to No schedule and a supplement to As needed. Neither is scored on Trends nor sent a daily reminder.
- **A garnish isn't a serving.** Lemon, garlic, ginger, any juice or powder, breadcrumbs count toward variety but not toward food targets. In Settings, picking a group for one counts it, and "Garnish" marks any other food as one.
- **Sweets:** syrups, honey and milk chocolate count toward the Sweets & sugar limit; dark chocolate doesn't.
- **A day with no food logged is skipped, never counted as zero.** Food targets and staples divide by the days with food logged in the range, not the calendar, and Patterns test a food only on days some food was logged. A "vs previous period" figure only shows when both periods were logged on a similar number of days.
- **Patterns only compare days both sides were tracked.** A section counts as tracked from its first entry, on days you used the app, until it goes quiet for two weeks (a month for symptoms; food counts only days it was logged).
- **Patterns count a same-day trigger only if it was logged before the symptom.** Changing a symptom's level keeps its logged time, and lowering a dose count removes the latest dose, so edits never reorder the day.
- **Patterns check foods and supplements within each cycle phase** once cycles are logged, so a food eaten mostly before a period doesn't take the blame for that phase's symptoms.
- **Patterns test triggers logged on almost the same days as one.** Foods or supplements sharing at least 85% of their days (Vitamin D and Folate, say) show as one link, "Folate + Vitamin D", comparing days all were taken with days none was; days only some were taken are left out.
- **Cycle** stores only period days. Cycle length and predictions are always derived, never stored.
- **Cycle gaps:** one unlogged day inside a period is bridged. A cycle under 15 days or about twice the usual length looks like a missed log, so averages, variation, predictions and the length chart leave it out.
- **Hiding a section** in Settings hides it from both Log and Trends, on every device.

---

## Tech stack

| | |
|---|---|
| Framework | Next.js 16 (App Router, static export), React 19, TypeScript |
| Styling | Tailwind CSS 4, design tokens in `src/app/globals.css` |
| Backend | Supabase: Postgres, Auth, Row-Level Security, Edge Functions |
| Local store | IndexedDB (`idb`), a cache plus an offline write queue |
| Libraries | Recharts, lucide-react, react-markdown + remark-gfm, jszip |
| Tests | Vitest (+ `fake-indexeddb`, jsdom for components); Playwright smoke tests |

---

## Running it locally

Needs **Node 24** (see `.nvmrc`).

```bash
npm install
npm run dev
```

Logging works straight away with no account. To sync across devices:

1. Create a Supabase project
2. Run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor
3. Copy `.env.local.example` to `.env.local` and fill it in
4. Sign in from the account menu

### Environment variables

All optional. Without them the app runs local-only.

| Variable | Enables |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sync and sign-in |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Push notifications (also needs `VAPID_PRIVATE_KEY` as a Supabase secret) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google Drive |

### Commands

```bash
npm run dev         # dev server on :3000
npm run lint        # eslint
npm run typecheck   # tsc --noEmit
npm run test        # vitest
npm run build       # production build (also type-checks)
npm run test:smoke  # Playwright smoke tests against the build in out/
```

Edge Functions are type-checked with Deno (CI does the same): `deno check --no-lock --node-modules-dir=none supabase/functions/*/index.ts`.

### Smoke tests

- `e2e/` runs the built static export signed out, so every page shows the in-memory demo data.
- Build it as CI does, with a placeholder Supabase project: `NEXT_PUBLIC_SUPABASE_URL=https://smoke.invalid NEXT_PUBLIC_SUPABASE_ANON_KEY=smoke npm run build`. Then run `npx playwright install --only-shell chromium` once.
- Each test runs on desktop Chrome and a 375px Android phone.
- Any uncaught error, console error, failed same-origin request or request to another origin fails the test (`e2e/fixtures.ts`).
- On a CI failure, each failed test's screenshot and trace are uploaded as the `smoke-test-results` artifact (kept 7 days). Open a trace with `npx playwright show-trace <trace.zip>`.
- Covered: every page renders its demo content without horizontal scroll, legacy redirects, the 404 page, primary navigation, Log's phone drill-down and desktop tabs, a timeline sheet, the sign-in sheet a signed-out tap opens, a Messages conversation, a visit summary, a new reminder's validation and discard prompt, and the discard prompt after a flipped switch.
- Demo data is read-only, so writes, sync and persistence stay with the Vitest suite.
- Demo data (`src/lib/demoData.ts`) draws each section from its own seeded stream, so changing one section never reshuffles another; today's lunch is a fixed meal (`DEMO_TODAY_LUNCH`) for tests to assert on.

---

## Project structure

```
src/
  app/                one folder per page (App Router)
  components/         UI — ui/ holds the shared primitives
  lib/
    aggregations/     dashboard calculations, one module per dashboard
    db/indexedDb.ts   local cache, snapshots, write lock
    supabase/         client, sync, outbox, direct writes
    canonical/        items + logs → the shape dashboards read
  taxonomy/           categories, food classification, naming rules
supabase/
  schema.sql          full schema + RLS: the source of truth
  functions/          Edge Functions (cron, push, email, link titles, phone share, Apple Health and card-payment imports)
  tests/rls.test.sql  RLS isolation tests (run in CI)
e2e/                  Playwright smoke tests and the static server they use
docs/
  architecture.md     sync, offline, data shapes, cron, email
  data-model.md       schema map with ER diagrams
  design-system.md    tokens, type scale, shared UI primitives
```

---

## Architecture at a glance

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
- **Writes are local-first.** Each write lands in IndexedDB, then an outbox pushes it with retry.
- **Pulls happen** on sign-in, tab focus, reconnect and every 60 s. Unsynced writes are replayed on top, so they never vanish.
- **Every query on a user's own table filters by `user_id`;** shared household, message and partner tables rely on their pair RLS. Every foreign key between user tables is a composite `(user_id, id)`.
- **Sync problems are visible:** `SyncStatus` for stuck writes: a small floating status above the tab bar on a phone, the sidebar footer on desktop, never in the page flow; pending changes show after 10 s, failed ones straight away; tap for details, `StorageErrorBanner` for local storage failures and changes the server refused (those are undone on screen).

Full detail: **[docs/architecture.md](docs/architecture.md)**.

---

## CI and deployment

| What | How |
|---|---|
| Checks | `check.yml`: lint, typecheck, test, build and smoke tests on every push, plus a Deno type check of the Edge Functions and an RLS test job against a throwaway Postgres |
| App deploy | Push to `main` → `deploy.yml` → GitHub Pages at `lauva.pl`. **A push to `main` is a deploy.** |
| Edge Functions | `deploy-functions.yml` runs when `supabase/functions/` changes, and syncs their secrets |
| Weekly export | `weekly-export.yml` every Sunday: the same JSON as Settings → Your data, zipped and emailed to you; never stored on GitHub ([setup](docs/architecture.md#weekly-email-export)) |
| Database backup | `backup.yml` every Sunday: encrypted dump of the whole database, emailed to you, a workflow artifact only if that fails ([setup and restoring](docs/architecture.md#database-backups)) |
| Version | Footer shows `v<major.minor>.<commit count>`, the commit hash and its date (hidden in an open Messages conversation) |

---

## Maintainer notes

- **Styling:** use the tokens (`var(--…)`) and the shared primitives in `src/components/ui/`. See [docs/design-system.md](docs/design-system.md).
- **Icons:** `public/icons/` are renders of `public/logo-mark.svg`. Regenerate them, don't hand-edit.
- **Password reset:** `https://lauva.pl/reset/` and `http://localhost:3000/reset/` must be listed in Supabase → Auth → Redirect URLs.
- **Google Drive:** needs an OAuth web client with `http://localhost:3000` authorized, the `drive.metadata.readonly` and `drive.file` scopes, and the Drive API enabled.
- **Email:** needs a verified Resend domain. See [docs/architecture.md](docs/architecture.md#email).
- **One partner per account,** by design. There's no in-app unlink yet.
- **Not in git:** `.next/`, `out/`, `data/`, `.claude/`.

---

## Further docs

| Doc | Covers |
|---|---|
| [docs/architecture.md](docs/architecture.md) | Sync, offline writes, data shapes, direct-to-Supabase features, PWA, cron, email |
| [docs/data-model.md](docs/data-model.md) | The database schema, with ER diagrams |
| [docs/design-system.md](docs/design-system.md) | Colours, type, and the shared UI components |

---

## License

All rights reserved. See [LICENSE](LICENSE). The source is visible for reference, not for reuse.
