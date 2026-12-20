# Architecture

How Lauva stores, syncs and sends data. For the schema itself see [data-model.md](data-model.md).

- [Sync and the local cache](#sync-and-the-local-cache)
- [Data shapes](#data-shapes)
- [Direct-to-Supabase features](#direct-to-supabase-features)
- [PWA shell](#pwa-shell)
- [Background jobs](#background-jobs)
- [Email](#email)
- [Google Drive](#google-drive)
- [Testing](#testing)
- [Deployment details](#deployment-details)

---

## Sync and the local cache

**Supabase is the source of truth. IndexedDB is a cache.**

### Reading

- IndexedDB is refreshed from Supabase on sign-in, tab focus, reconnect, and every 60 s while the tab is visible.
- Writes still waiting in the outbox are replayed on top of each fresh copy (`replayUnsyncedWrites`), so they never disappear from the screen.
- Every pull of a user's own table filters `.eq("user_id", …)` explicitly rather than trusting RLS alone.
- Shared tables are the exception: `household_*` (filtered by RLS to the owner or their household pair), `notes` (filtered by `sender_id`/`recipient_id`) and `partner_*` (one link per person) rely on their RLS policies.
- Tables that can pass Supabase's 1000-row response cap are read page by page in primary-key order (`fetchPaged` in `paged.ts`), so no row is dropped or repeated between pages.

### Writing

- Every write goes to IndexedDB first, so the UI never waits on the network.
- It's then queued in the **outbox**, which drains to Supabase oldest-first with retry and backoff. Writes to one row go strictly in order: while an earlier one is backing off, later ones for that row wait. A drain starts about a second after anything is queued (`setOutboxEnqueueListener`, wired in `DataContext`), as well as on every full sync.
- Sends time out after 30 s (`withSendTimeout` in `outbox.ts`) and are retried rather than left hanging.
- One write lock (`withDataLock` in `indexedDb.ts`) stops a pull from landing in the middle of a local write.
- A pull installs its snapshot in one IndexedDB transaction (`replaceAllDataInternal`), so it holds that lock — and any tap waiting on it — only briefly.

### When things go wrong

| Problem | What the user sees |
|---|---|
| Writes waiting to sync | `SyncStatus`: a floating status above the tab bar (phone) or the sidebar footer (desktop) opens a sheet with Retry now, a per-item list, and "Save a Copy" |
| A queued write the server rejects | The record, the reason, and Retry / Discard |
| A direct write the server rejects (`directWrite.ts`) | The change is undone (every direct feature re-reads via `emitCloudRefresh`) and `StorageErrorBanner` says it couldn't be saved |
| Refused login token (`PGRST301`–`303`) | Nothing. The drain refreshes the session once and resends |
| IndexedDB rejects a save (out of space, blocked) | `StorageErrorBanner` warns that the last change may not be kept |
| The browser drops the IndexedDB connection (WebKit in the background, storage reset) | Any read or write that hits the dead connection discards it, so the next call reopens it instead of failing until a reload |
| Local storage can't be read at all | Pages still show what Supabase returned; the offline snapshot is skipped (`readSnapshot`/`writeSnapshot` are best-effort), never an error screen |
| Log can't read its day from the local cache (`useLogSnapshot`) | The last day read stays on screen; with none yet, Log's lists and Summary timeline show "Couldn't load this day's log" instead of an empty day, and the next refresh reads again |
| A Log save fails (any tap, sheet or add form) | `StorageErrorBanner` says "A change couldn't be saved. Try it again." (`reportSaveFailure` in `lib/saveFailure.ts`, called by `usePendingWrites` and Cycle/Workout); the control is released, an open sheet or form stays open, the day is re-read so a partly saved change shows as it is, and the error itself only goes to the console. A storage problem's own message is never replaced by it |

### Checks on read

- A server row missing its id, date or name is skipped during a pull, never half-installed (`REQUIRED_COLUMNS` in `sync.ts`).
- An outbox entry with no usable payload is dead-lettered instead of sent (`isSendableOutboxEntry`).
- A snapshot that doesn't match its envelope is dropped and refetched (`readSnapshot`).

### Export

Settings → "Your data" exports straight from Supabase (`src/lib/exportData.ts`):

- **JSON:** the whole account in one file
- **CSV:** one section or everything. One table → a `.csv`; several → a `.zip`
- Signed-in only; includes messages you sent or received and household reminder checklists; sharing/push/import tokens are left out
- `exportData.test.ts` fails if a table in `schema.sql` is neither exported nor on its short skip list, so a new table can't be forgotten

### Weekly email export

`weekly-export.yml` emails the same JSON every Sunday at 06:00 UTC (or on demand from the Actions tab):

- `.github/scripts/weekly-export.mjs` reads the table list from `exportData.ts`, pulls your rows in one query over `SUPABASE_DB_URL`, zips the JSON, encrypts the zip with `gpg` (AES-256, the same `BACKUP_PASSPHRASE` as the database backup) and sends it through Resend
- Nothing lands on GitHub: no artifact, and the log shows only row counts
- Secrets: `SUPABASE_DB_URL`, `RESEND_API_KEY` and `BACKUP_PASSPHRASE` (all already set), plus `EXPORT_EMAIL` (your account's address, where it's sent) and optionally `EXPORT_FROM`. Without `EXPORT_FROM`, Resend's test sender only delivers to the Resend account's own address
- The email itself says how to open it: `gpg -d <file> > <file without .gpg>`, then unzip

### Restore

"Restore from a backup" loads a JSON export back in (`src/lib/restoreData.ts`):

- Refuses a file that isn't an export or belongs to another account
- Keeps only rows this account owns (messages: only ones it sent) and drops generated columns (`name_key`)
- Shows a per-section row count in a sheet before anything is written
- Inserts in `RESTORE_ORDER` (foreign-key safe, guarded by `restoreData.test.ts`) with `ON CONFLICT DO NOTHING`: rows already there stay as they are, nothing is deleted
- A batch the database refuses is retried row by row, so one clash (e.g. a name reused by a newer item) is skipped and counted instead of blocking the rest; a connection failure stops it
- Finishes with a full sync so the local cache picks up the restored rows

---

## Data shapes

### Items, logs, diary, categories

Used by Food, Supplements, Habits, Symptoms and Workout.

- An **item** (what you track) has a category and many **logs**, one per occurrence
- An optional **diary** entry per day
- Built-in categories from `taxonomy/categories.ts` apply until a user creates a real category row
- A category can have a custom icon and colour (`categories.icon` / `color`), used on the Log page
- **Archive** hides an item but keeps its history. **Delete** is only allowed with zero history (FKs are `on delete restrict`)

### Domains with their own tables

| Domain | Tables | Notes |
|---|---|---|
| Stool | `stool_logs`, `stool_options` | Option chips are user-editable; logged values are plain text, so hiding a chip never rewrites history |
| Workout | `workout_items`, `workout_logs`, `workout_plans` | App code uses exercise names; `item_id` is resolved only at the sync boundary. Plans are direct-to-Supabase (`useWorkoutPlans`); weekly targets are derived, never stored |
| Cycle | `period_logs` | One row per period day. Length, cycle day and predictions come from `aggregations/cycle.ts` |
| Coffee | `coffee_items`, `coffee_logs`, `coffee_options`, `coffee_settings` | Catalog + one row per cup; editable chips like Stool; currency is a per-user setting |

### Ownership rules

- Every FK between user-owned tables is a **composite `(user_id, id)`** (plus `item_type` for categories), so a row can't point at another user's data, whatever the RLS says.
- `supabase/schema.sql` is authoritative.

---

## Direct-to-Supabase features

Messages, Agenda, Health, Journal, Wishlist, Codes, Vitals and Coffee talk to Supabase directly instead of mirroring everything in IndexedDB. **They still work offline.**

### Offline reads: snapshots

- Each hook caches its shaped result in the `snapshots` store (`useSnapshotCache.ts`), keyed `${userId}:${feature}`
- On mount it renders the snapshot instantly, then refetches
- Each snapshot write carries its fetch time, so a slow fetch can't overwrite a newer one
- `cloudRefresh.ts` refetches on the same triggers as a normal pull
- A fetch is never applied while the outbox still holds a write for that feature, so an offline delete can't be undone by stale server data

### Offline writes: `directWrite.ts`

Each write tries Supabase first, and falls back to the shared outbox if the network fails. A record that still has a queued write goes straight to the outbox behind it, so the older write can't land last. Ids are generated client-side, so the optimistic row and the synced row are the same record.

One-row-per-user settings (`user_preferences`, `color_palette`) save through `queueRowSave`: one change at a time, each applied onto the latest saved copy — only the preference entries it changed, or the colour it added/removed — so two devices don't overwrite each other.

| Function | Use for |
|---|---|
| `upsertDirect` | A create, or an edit of an owner-only row |
| `updateDirect` | An edit of a partner-visible row (`household_*`, `wishlist_*`) — needed for the split RLS policies |
| `insertDirect` | Write-once rows (`care_entry_specialties`, `*_task_completions`), `ON CONFLICT DO NOTHING` |
| `deleteDirect` / `deleteWhereDirect` | Delete by id, or by column match for rows with no id |

Parent-and-child writes (an appointment with tasks, a whole blood draw) queue parent first; the outbox drains in order, and a child that still hits a missing parent stays queued (not failed) while earlier writes are pending.

### Feature notes

- **Messages** (`notes`)
  - Two accounts link by redeeming an invite code (`redeem_partner_invite`), creating a `partner_links` row
  - A reply is a `notes` row with `thread_root_id`; a trigger keeps `last_message_at` and read state current
  - Read state is per side; favourite is shared; deleting a conversation removes it for both
- **Personal vs household**
  - `personal_*` tables are owner-only
  - `household_*` tables are visible to the creator and their linked partner (`is_household_member()`)
  - "Shared" means "which table the row is in" — there's no `is_shared` column
- **Reminders and expiry** (`*_tasks`, `*_items`) show together on Agenda
  - A task is one-off (`recurrence_days` null) or recurring (`due_at` advances on completion)
  - Each completion writes a `*_task_completions` row; Undo drops the latest one
  - A reminder can carry a checklist (`*_task_subitems`)
  - `reminder_sent_at` is the only guard against duplicate notifications
- **Reminder lists** (`reminder_lists`): deleting a list moves its tasks to the default bucket (`on delete set null`)
- **Codes** (`household_codes`): a code past its `expires_on` is deleted client-side the next time the list opens
- **Wishlist** (`wishlist_categories`, `wishlist_items`)
  - Link titles come from the `fetch-link-metadata` Edge Function (the browser can't, because of CORS); it only answers a signed-in user
  - Android shares straight in via the PWA `share_target` (`/personal/?url=…`)
  - iOS uses a Shortcut that posts to the `wishlist-share` function with a per-account token
- **Apple Health import:** a nightly iOS Shortcut posts the day's walking minutes, steps, latest weight and blood pressure (each optional; iPhone `steps` and Watch `watchsteps` are read apart and the higher kept) to `health-import` with its own token; a backfill posts a `days` list (each with its own `date`, up to 400) in one request (`health_import_tokens`, shared helpers in `phoneTokens.ts`)
  - Minutes and steps become one Walking / Steps `workout_logs` row per day (Steps is created on first import); weight and BP one `weight_logs` / `blood_pressure` reading per day, timed at midday
  - Each row has a stable id from (user, kind, date), so a re-run overwrites it and a 0 deletes it; typed entries of the same kind that day are deleted so nothing double-counts
  - `src/lib/appleHealth.ts` recomputes those ids so Log and Vitals can label imported entries; workout rows arrive on the next sync pull, Vitals reads Supabase directly
- **Health** (`doctor_*`, `care_entries`, `lab_*`)
  - The route is `/medical`, but the code and tables keep the `doctor_` name
  - An appointment freezes a copy of the doctor's specialty, so later edits never rewrite history
  - The next-appointment date lives on `doctor_specialties`
  - The overview (`HealthOverview.tsx`) reads the existing hooks only — no tables of its own. A booked visit's follow-ups are the open tasks whose appointment has that specialty; its "to raise" are care entries tagged to that specialty since the last visit there (a visit logged today counts) and not yet marked discussed (`care_entries.discussed_on`). The last blood test is `lastDraw` (`aggregations/labs.ts`): the newest result date, read against each marker's optimal or reference range as Results does, its rows out of range first then A–Z. A previous reading is only compared when `comparableReadings` allows it (not two different labs); this applies to the overview, the visit summary and a marker's "Change since …" row
  - Care entries are observations, notes or decisions, tagged to specialties. They can carry a `remind_on` date, and a decision can link a supplement
  - Care entries can link Google Drive files (`care_entry_files`), as pointers, never copies
  - A doctor's Visit summary (`/medical/summary/`) is built entirely client-side from the same hooks (`visitSummary.ts`, `markerHighlights`) and printed by the browser; `print:hidden` drops the app chrome, and it prints in light colours whatever the theme
- **Icons and colours:** one shared picker (`IconColorPicker.tsx`, `customIcons.tsx`) for categories, wishlist lists, reminder lists, specialties and lab panels — Lauva's own glyphs plus the full Lucide set (`lucide-react`; the grid loads it in one chunk only when a picker opens, a saved icon loads per icon), and brand hues plus any custom colour
- **Home sheets** (`homeSheets.ts`, `homeSheetsPdf.ts`): the layout rules are pure functions; the PDF is drawn with pdf-lib in the browser, loaded only when printing, with Inter embedded and icons turned into stroked paths. Start date, bank-holiday country and per-page picture and write-in rows live in `prefs.homeSheets`; holidays come from date.nager.at (country and year only) and are cached in `localStorage`
- **Voice input** on Expiration and Codes uses the browser's Web Speech API

---

## PWA shell

- `public/manifest.webmanifest` + `public/sw.js` cache the app shell separately from the data cache
- Long-pressing the app icon offers shortcuts (manifest `shortcuts`): Log food, Check in, Agenda, Journal. Android and desktop Chrome show them; iOS ignores them
- The app icon shows the unread message count (Badging API): set by the app while it's open (`useUnreadNoteCount` → `lib/appBadge.ts`) and by `sw.js` from the `badge` field that `notify-note` and the daily digest add to their push. On iOS it needs notifications allowed
- The service worker cache name includes the deploy's git SHA, so each deploy gets a fresh cache
- An open tab picks up a new deploy by reloading the next time it goes to the background, never while it's on screen
- Pages are network-first, but a slow network gets 3s before the cached page is served; the request carries on and refreshes the cache
- Offline, a page with a query (`/log/?tab=food`, `/notes/?thread=…`) falls back to any cached copy of that page, then to the home page
- The loading splash clears as soon as a saved session is found on the device (`readStoredSession` in `AuthContext.tsx`) instead of waiting for `getSession()` to refresh an expired token over the network
- Pinch-zoom is off; pages bounce vertically like native iOS lists but never drag sideways or trigger the browser's pull-to-refresh reload

---

## Background jobs

A static site can't run anything in the background, so Supabase's `pg_cron` / `pg_net` calls `reminder-cron` every 15 minutes with a 150s request timeout (setup SQL is commented out in `schema.sql`). The job sends the project's secret key, kept in Supabase Vault, on the `apikey` header; the function is deployed without the JWT gate and checks that key itself.

| Phase | Sends |
|---|---|
| 1. Habit and supplement reminders | A push when an item's `reminder_time` has passed, it isn't logged today and its schedule (`prefs.itemSchedules`) still expects it — not on a day off, not once an N×-a-week item has its N days, never for No schedule or As needed (`reminder-cron/schedule.ts`, which mirrors the app's `ItemSchedule`). Also `habit_reminders` per tracked section |
| 2. Due things | Push + email for due tasks (not a one-off already ticked), follow-up tasks past `reminder_at`, and — from 09:00 in the user's timezone — expiring items and care entries on their `remind_on` date |
| 3. Message digest | After 09:00 Warsaw time, one "N unread messages" email + push per user, at most once a day |

- **Instant message push:** sending a message calls `notify-note`, which pushes the sender's name with "Sent you a message", with no content in the payload
- **Unread reminder:** "Remind <partner>" in a conversation's ⋯ menu (offered while your last message is unread) calls `notify-note` with `remind: true`, which re-pushes them (refused once they've read it). The daily digest keeps going until they do
- **Push layout:** iOS-style — a short one-line title (sender, "Supplements", "Due", "Expiring soon"…) and the item's own text in the body, since Android truncates the title to one line but expands the body. The status-bar badge is `public/icons/badge-96.png`, a white-on-transparent silhouette of the logo mark
- **Push taps:** every push carries a `url` — a supplement/habit or section reminder opens its Log section, tasks and expiries open Agenda, a follow-up opens its visit on Health → Visits, revisits open Visits, the digest opens Messages
- **Push to every device:** `push_subscriptions` is keyed on `(user_id, endpoint)`, so each of a user's devices gets the push. Never a partner's devices
- **Cleanup:** a second cron job trims `cron.job_run_details` to 7 days
- **Digest sender name:** the partner's `display_name` from Supabase auth metadata, else a name made from their email

---

## Email

- Needs a **verified Resend domain**. The shared `onboarding@resend.dev` sender only delivers to the Resend account owner
- `NOTES_FROM` / `REMINDERS_FROM` must be on exactly the verified domain: `send.lauva.pl`, e.g. `Lauva <reminders@send.lauva.pl>`. The parent `lauva.pl` is rejected
- Bug reports go to `BUG_EMAIL` (the account owner), so they work either way. `report-bug` takes signed-in callers only, so Feedback is hidden when signed out

---

## Google Drive

- Uses Google Identity Services' token client: no backend, no client secret
- Scopes: `drive.metadata.readonly` (browse) and `drive.file` (upload attachments into a "Lauva attachments" folder)
- The token lives in memory only; signing out of Lauva disconnects Drive
- Local setup: an OAuth **Web application** client with `http://localhost:3000` authorized, both scopes on the consent screen, and the Drive API enabled

---

## Testing

| Layer | Covers |
|---|---|
| Vitest (`src/**/*.test.*`) | Calculations, sync, the outbox and components. IndexedDB is faked; component tests run in jsdom |
| Playwright (`e2e/`) | The built site, signed out, on desktop Chrome and a 375px Android phone |
| RLS (`supabase/tests/`) | One user can't reach another's rows, on a throwaway Postgres in CI |
| Deno | `deno check --no-lock --node-modules-dir=none supabase/functions/*/index.ts` |

### Smoke tests

Build with a placeholder Supabase project, as CI does, then run them:

```bash
npx playwright install --only-shell chromium   # once
NEXT_PUBLIC_SUPABASE_URL=https://smoke.invalid NEXT_PUBLIC_SUPABASE_ANON_KEY=smoke npm run build
npm run test:smoke
```

- They cover every page's demo content at both sizes, redirects, the 404 page, navigation, Log's sections and the main sheets and discard prompts
- Any console error, failed request or call to another origin fails the test (`e2e/fixtures.ts`)
- When CI fails, the `smoke-test-results` artifact holds each screenshot and trace for 7 days. Open one with `npx playwright show-trace <trace.zip>`
- Demo data is read-only, so writes and sync are left to Vitest
- Each section of the demo data (`src/lib/demoData.ts`) has its own seeded stream, so changing one never reshuffles another. Today's lunch is fixed (`DEMO_TODAY_LUNCH`) for tests to assert on

---

## Deployment details

- **App:** `deploy.yml` builds with full git history (for the version number) and publishes to GitHub Pages
- **Edge Functions:** `check.yml` type-checks them with `deno check` on every push; `deploy-functions.yml` deploys on changes to `supabase/functions/` and pushes only secrets that have a value, so an empty GitHub secret can't wipe one set by hand. Changing a secret's value alone doesn't trigger it; run it manually
- **API keys:** functions read the project's new keys from the injected `SUPABASE_SECRET_KEYS` / `SUPABASE_PUBLISHABLE_KEYS` (`_shared/keys.ts`), falling back to the legacy `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_ANON_KEY` only if those are missing. Shared code lives in `supabase/functions/_shared/`, which the deploy loop skips
- **Database backups:** see below
- **RLS tests:** CI applies `schema.sql` to a throwaway Postgres and runs `supabase/tests/rls.test.sql`; `sync.test.ts` covers the client's own `user_id` scoping, including an account switch
- **Content Security Policy:** GitHub Pages can't set response headers, so the CSP (`src/app/layout.tsx`) ships as a `<meta>` tag instead — it can't cover `frame-ancestors`/`X-Frame-Options` (meta-ineffective per spec), and `script-src` needs `'unsafe-inline'` because the App Router's per-page RSC payload is an inline script that differs every build

### Database backups

The Supabase project is on the Free plan, which has no downloadable backups, so `backup.yml` makes one every Sunday at 02:30 UTC (or on demand from the Actions tab):

- `supabase db dump` writes `roles.sql`, `schema.sql` and `data.sql` (auth users included)
- The three are tarred and encrypted with `gpg` (AES-256, `BACKUP_PASSPHRASE`) into `lauva-db-<date>.tar.gz.gpg`
- It's emailed to `EXPORT_EMAIL` through Resend (`.github/scripts/email-backup.mjs`), the same address and sender as the weekly export
- If the email fails (or the file outgrows Resend's attachment limit, ~28 MB encrypted), it's kept as a workflow artifact for 90 days instead and the run fails, so GitHub emails about it
- Secrets: `SUPABASE_DB_URL` (the Session pooler string — the direct host is IPv6-only), `BACKUP_PASSPHRASE`, and the weekly export's `RESEND_API_KEY`, `EXPORT_EMAIL` and optional `EXPORT_FROM`
- The repo is public, so a fallback artifact is downloadable by anyone signed in to GitHub; only the passphrase protects it, which is why email is the normal route
- Old backups pile up in your inbox; delete them there as you like

To restore, save the attachment (or the fallback artifact), then:

```bash
gpg -d lauva-db-<date>.tar.gz.gpg | tar -xz
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql --dbname "<new project's connection string>"
```

Restore into a fresh project; for one account's rows, Settings → "Restore from a backup" with a JSON export is the gentler route.
