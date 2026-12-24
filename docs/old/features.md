# Features of the earlier app

What each screen does, and the rules behind the numbers. For how it's built see [architecture.md](../architecture.md).

- [Everywhere](#everywhere)
- [Log](#log)
- [Agenda](#agenda)
- [Trends](#trends)
- [Health](#health)
- [Notes](#notes)
- [Messages](#messages)
- [Settings](#settings)
- [Rules](#rules): [days and times](#days-and-times) · [scoring](#scoring) · [food groups](#food-groups) · [patterns](#patterns-1) · [cycle](#cycle-1)

---

## Everywhere

- **Detail screens** slide in from the right on a phone. Back, the edge swipe or tapping the tab again closes them.
- **Row actions** open on long-press (phone) or right-click (desktop):

| Row | Actions |
|---|---|
| Log timeline entry | Edit · Show trends · Delete |
| Journal entry | Open · Edit · Delete |
| Code | Copy · Share · Edit · Delete |
| Wishlist item | Open · Share · Edit · Delete |

---

## Log

The day screen holds the **check-in**, **Stool** (phones) and the **Symptoms, Supplements, Cycle and Habits** sections. **Workout, Journal, Paper entry and Timeline** are screens of their own, and so are Home, Food and Coffee while they're switched on.

### Getting around

| | Phone | Tablet | Desktop |
|---|---|---|---|
| Check-in | On top; one line with Edit once all three are answered | First in the section list | On top |
| Sections | Rows naming what the day has logged, each opening its own screen; "‹ Log" returns | A list with counts on the left, the open one on the right | Rows naming what the day has logged, opening in place, one at a time |
| Stool | Logged here | Shown in Timeline | Shown in Timeline |
| Search | In ⋯ and on each section | Always in the header | Always in the header |
| Other screens | ⋯ **More in Log** | Same list | Tabs under the header; Home, Food and Coffee in ⋯ |

- The header is the day: arrows step it, tapping the date opens the calendar, which has Today. Home steps by month and Paper entry by week or month.
- **Reading a day:** each section has its own icon and colour. Logged items are listed on its row with a filled mark, symptoms with their level; an empty box means not logged.
- **Log always opens on the day.** Clicking Log from a section goes straight back to it, however many sections you switched through.
- **Categories** follow your order from Settings, one after another; items inside are A–Z, two columns on a phone and tablet and as many as fit on desktop.
- **Trends links** ("Symptom trends", "Digestion trends"…) sit beside each section; Symptoms opens Patterns. Home and Food have theirs in ⋯.
- **Search** looks through Symptoms, Supplements and Habits, or only the open section on a phone. A name that isn't tracked can be added to any of them. Food has its own search, with meal and time.
- **Time logged** under a section sets the time new entries get.
- **Deep links:** `/log/?tab=<section>`, e.g. `?tab=workout`. A Stool link opens the day.

### Tapping

| Section | A tap |
|---|---|
| Check-in | Picks 1 to 5; tapping the chosen number clears it |
| Symptoms | Cycles level 1 → 2 → 3 → clear; the box shows the level |
| Supplements | Adds a dose: ✓ → 2 → 3 → clear (App log) |
| Habits, Food | Logs the item, or clears it |
| Sleep | Picks a band, `<5h` to `9h+` |
| Cycle | Picks the flow; tapping it again clears the day. Collection methods appear once a flow is set |
| Stool | A type opens the form with it picked, + an empty one; nothing is saved until **Add** |

**Undo** shows for six seconds after a symptom, supplement, habit or Sleep tap. It takes back that one tap: an entry it changed or cleared returns with its own time and value, and nothing else is touched.

Symptoms noted as observations in Health → Visits also appear under Symptoms, in an **Isolated symptoms** row.

### Supplements: App log or Paper log

Settings → Supplements → **Tracking** picks how you track them; it's yours only. Both write the same daily records, so switching never changes one.

| | App log (default) | Paper log |
|---|---|---|
| Daily tracking | Tapping doses in Log → Supplements | Stickers on the printed sheet |
| Log → Supplements | Daily doses | Opens **Paper entry**: week or month stepper, a calendar per supplement switched **On paper**, entered afterwards |
| Reminders | Per supplement, as set | Paused; back as set when you switch to App log |
| Trends | Daily, as logged | The same daily records, in every dashboard and in Patterns |

#### Entering a paper period

- Each supplement has its own **On paper** switch; only those switched on are entered. The rest are listed under Not on paper. Switching one off keeps what was already entered.
- Pick **Week** or **Month**; each supplement on paper shows that period as a calendar.
- Scheduled days start as taken (every day, or its weekdays). Tap the days you missed; tap a day off the schedule to add it. N× a week and As needed start empty.
- Days already logged are filled in solid and never changed here; future days and days before a supplement existed can't be marked.
- **Save** asks first, then writes one daily record per dose and marks each of those supplements' days as entered from paper. Reopened, an entered day assumes nothing: only its saved doses show.
- Entering one supplement never marks another as tracked. A day it already had a record for isn't marked either.
- An archived supplement shows read-only, under Archived, in periods where it has records.
- A paper dose has a date and no time. The day timeline shows "Paper" instead of a time, with no time to edit.
- Analytics count a supplement's entered day as tracked even when it wasn't taken, so a missed day is a real miss, never a gap.
- A supplement's period runs from its first dose or paper day; an archived one ends at its last dose or paper day. Only doses count as taken.
- A supplement entered from paper but never taken still gets its card and counts toward the Supplements overview, at its real rate.

### Food

- **This meal:** its foods sit above the list as removable chips. "Save as recipe" starts a recipe from them; "Copy to…" logs them under another meal or day.
- **Usual:** what you log most at that meal, the last 60 days first.
- **In season:** this month's foods you haven't eaten lately. Tap to log, × to hide.
- **Recipes:** tap one to log its foods, skipping any already in the meal. ⓘ edits its foods, amounts, steps and rating, or shares it as text.
- **Products:** log a whole product's ingredients in one tap.

### Stool

- Tap a Bristol type (1–7) to open the entry sheet with that type and the current time filled in.
- Every field is one tap: Bristol types (several allowed), amount (pellets, pieces or both), size, colour, floatation, time on toilet, symptoms and hygiene.
- The day's entries are listed below; tap one to edit or delete it.
- On a day with none, a line can say when the last one was and what was noted. Off until switched on in Settings → Stool options.
- Values show in sentence case ("Partly floats"); the stored words never change.

### Workout

- **Log:** every exercise by category with a `− value +` stepper. Drag or tap the number for fine steps.
- **Plan:** the day's targets from your active plans, and a week row of done, missed and short days. Logging a plan set writes a normal workout log.
- Logging a timed or counted exercise again the same day asks first, then adds onto that entry. Sets in kg stay separate.
- Tap a value in a row's "today" line to edit or delete it.

#### Apple Health

An iOS Shortcut sends the day's figures each evening (set up in Settings → Workout → Apple Health).

| Figure | Goes to |
|---|---|
| Steps, walking minutes | Workout |
| Weight, blood pressure | Health → Vitals |

- Steps come from the iPhone and the Watch separately. The day keeps the higher count, so one walk isn't counted twice.
- There's one imported entry per kind per day. A re-run overwrites it, and it replaces one typed in by hand.
- Imported values are read-only and labelled "Apple Health".
- A one-off backfill Shortcut sends past days, up to 400 per run.

### Coffee

- Grouped by brand. Tapping a coffee opens a form for the cup: café, price, brewing, water temperature and tasting notes.
- The day's cups are listed below; tap one to edit or delete it.

### Home

Monthly counts of home and self-care tasks, stepped by month instead of by day.

- **Shared** and **Personal** tabs, grouped by category; tap a category to fold it (remembered on every device). Each row shows how often the task is done and this month's count per person.
- A row opens a sheet to add what was done this time (halves allowed); the month adds it up.
- **Both** is for something you did together: it counts once for each of you, and once in the times it was done.
- The sheet lists the task's entries, and **History** the whole month's, with who did and added each. Tap one to delete a mistake.
- A month with nothing logged reads "Not counted", never 0.
- A task with **Count in Home** off (the supplements) prints on the sheet but isn't listed or counted here; its record lives in Log → Supplements.
- **⋯ → Print sheets** saves the month's sticker sheets as one A4 landscape PDF: pick the month, daily sheets from the 17th only, and which pages to include. Weekly and yearly pages are ticked when a new sheet starts that month.
- **⋯ → Manage tasks** opens [Settings → Home](#settings--home).

#### Printed sheets

| Rule | How it prints |
|---|---|
| Pages | Each task goes on its page (its category when none) under its section; pages are named after their sections when they run over |
| Circles | 9 mm for 8 mm stickers, one per time a period; never shrunk, a full page goes on to the next |
| Daily | Days 1–16 on the front and 17–end on the back, a line before each Monday |
| Weekly / yearly | 15 weeks, or 12 months (seasonal: one column per quarter), counted from the start date |
| Crossed out | Days a task isn't on; for workday tasks also weekends and the chosen country's bank holidays (date.nager.at, kept on the device); every other quarter for twice-yearly tasks |
| Extras | A task's note under its name, its picture, and write-in rows at the end of a page |

### Check-in and Timeline

- **Check-in:** mood, energy and overwhelm from 1 (low) to 5 (high). A day that already has a note shows it under the scales.
- **Timeline:** everything logged that day. Tap a row to edit or delete it.
- **Meals** are one row ("Dinner · 9 foods"). The sheet lists the foods and takes a 1–5 star rating and a note.

---

## Agenda

One list sorted by urgency: reminders, expiring products, doctor follow-ups and appointments.

- Filters: All, Mine, Shared, Expiry, Medical.
- A ticked reminder or doctor follow-up stays for a moment so a second tap can undo it. Later, tapping its tick in Done reopens it.
- A product is cleared as used up or thrown away from its sheet.
- Tapping a doctor follow-up opens its visit, where it is edited. The tick updates the same Health record.
- Appointments are read-only. They show their time when one is set and leave Agenda once their day ends.

Every kind of item is filed by the same dates, and the day changes at midnight:

| Section | Holds |
|---|---|
| Overdue | Past due, never an appointment |
| Today, Tomorrow, Next 7 days | Due within a week |
| Next 30 days | Due in 8–30 days |
| Later | More than 30 days off, folded under All |
| No date | Reminders and follow-ups without a date, folded under All |
| Done | Every completed one-off reminder and follow-up with its completion date, latest first, folded |

---

## Trends

Highlights first, then a dashboard for each visible section that has one. Coffee has none, and symptoms are covered by Patterns.

| Time range | Dashboards |
|---|---|
| Picked in the title row, opens on 30 days, kept between dashboards | Food, Digestion, Workout |
| A month or a year at a time | Supplements, Habits |
| Picked in months | Home |
| Fixed: last 30 days against the 30 before | Highlights |
| Whole history | Patterns, Cycle |

Data starts on 1 Jan 2026, except Workout and Cycle, which keep everything.

- Every window ends on the log day (3 AM rollover), so the same choice gives the same dates on each dashboard.
- Every section caption names its period: the picked window ("Last 30 days", "All time" or the dates), or its own fixed one ("Since April", "Last 6 cycles").
- A window longer than a section's history starts at its first entry; entries dated after today are left out.
- Food's Plant foods figure always counts the 30 days up to the window's end: "last 30 days", or "30 days to 12 Dec" when the window ends earlier.

### Highlights

| Card | Shows |
|---|---|
| Needs attention | Hard or loose stools, a symptom, low mood or energy, or high overwhelm on more than half the tracked days in each of the last three 30-day periods |
| Health | The last blood test's two results furthest outside their range (tests over a year old are left out), plus blood pressure averaging Low or Stage 1+ over 30 days (3+ readings), or else a weight outside your goal. Each row opens its Health detail |
| Changed | What changed most against the 30 days before, as paired bars. Small changes and unscheduled items are left out |
| Areas | One row per area with its 30-day figure and a 60-day line |

### Food

Overview (meals a week against your targets), Variety, Meal patterns, Combinations (including your best-rated) and Ingredients.

### Supplements and Habits

- A card per item: the days you logged it, and its [consistency](#scoring) against its schedule. Days entered from Paper log count like any other, missed ones included.
- Sleep shades each day by hours slept and shows the typical band instead.
- Archived items list their course dates and consistency.

### Digestion

- **Main chart:** each movement as a dot at its Bristol type, with a smoothed trend line over the normal 3–4 band. Tap the legend to toggle a layer.
- **Above it:** normal, hard and loose shares, the mix of types, and the usual (median) and most frequent type. They follow the week or month under your finger.
- **Regularity:** movements a day, days without one, longest gap, usual time.
- **Cycle phases:** normal share and type mix per phase, for phases with at least 8 movements.
- **Also:** possible links from Patterns, what came with bowel movements, symptom days, and usual colour, size, amount, hygiene and time.
- A movement logged as several types counts once, as their average; a half rounds toward normal.

### Workout

- Each exercise with its latest value, change and a sparkline. It opens a per-session chart with best, average and last.
- Training days: the weekly average and a bar per week. Step counts aren't sessions.
- Steps show the daily average, best day, latest and the previous period's average.

### Cycle

- Current cycle day and the next period, or how late it is.
- Typical length (the median predictions use), average period and variation over the last 6 cycles, and every past cycle.
- A length chart from three cycles on.
- Mood, energy and overwhelm per phase, for phases with at least 3 ratings.

### Patterns

- Symptoms, hard or loose stools, low mood or energy (1–2) and high overwhelm (4–5) that show up more or less often after a food or supplement, or in a cycle phase.
- A link opens a sheet comparing how strong the symptom was with and without the trigger.
- **Compare** picks any symptom and trigger yourself.
- How links are tested: [Rules → Patterns](#patterns-1).

### Home

Compares the chosen months with the same stretch before them.

| Tab | Shows |
|---|---|
| Shared | Each person's share of recorded chore completions and its change, then the split by category and by task (times done beside how often it's planned), and by month (count or share), with each task's monthly count |
| Personal | A consistency ring, each routine's rate (tap for its tasks), what's going well, what needs attention, and the rate by month |

- Shared shows no completion rate: nothing records which days the paper sheets' counts cover.
- A chore done together counts once for each person, so the two counts can add up to more than the times it was done.
- Personal's possible counts each task by its repeat, over the days that are over. Today counts once it ends.
- A three-monthly or twice-yearly task counts once per quarter or half-year it was counted in.
- Months a task wasn't counted are left out (a dash in the monthly counts), never zero.

---

## Health

Opens on an overview; each list is its own screen behind it. Links like `/medical/#results` open one directly.

### Overview

- **Coming up:** each booked visit with its open follow-ups and the notes tagged to that doctor type since the last visit. Tick one once discussed. "Prepare for this visit" opens the Visit summary.
- **Other to-dos:** follow-ups not tied to a booked visit.
- **Last blood test:** out-of-range results first, the rest behind "Show more". Each names the previous reading when the two are comparable (not from different labs).
- **Visits:** a 12-month timeline and the three latest.
- **+** adds an appointment, a past visit, something to raise, blood test results or a vitals reading.
- **Desktop:** two columns — Coming up and Visits on the left, Last blood test and the list links on the right. A phone reads them top to bottom.

### Its screens

| Screen | Contents |
|---|---|
| Visits | Upcoming dates, decisions, notes and observations, and past visits with their follow-ups, under one specialty filter |
| Results | Every lab marker on a range bar with value, unit, H/L flag and date. Tap one for its trend and readings. Opens on each marker's latest result; readings over a year old look softer. Names switch between Polish and English |
| Vitals | Blood pressure (ACC/AHA categories) and weight, with an optional goal band |
| Doctors | A read-only directory; editing is in Settings. Each doctor has a Visit summary |

### Visit summary

`/medical/summary/?doctor=<id>` gathers symptoms, blood results, vitals, supplements, that specialty's notes, open follow-ups and visits over 3, 6 or 12 months, ready to print or save as a PDF.

---

## Notes

| Tab | Contents |
|---|---|
| Journal | Private entries. An unsaved one stays on the device until saved or discarded. Can be locked behind Face ID |
| Wishlist | Lists of saved links; search finds items across all of them |
| Codes | Shared discount codes. Tap Copy to copy, or the row to edit |

- **Desktop:** Journal's entries stay in a column beside the open entry or its editor, as in Notes on the Mac.

Recipes, wishlist items and codes can be shared from their sheets.

---

## Messages

Private messages with one linked partner; hidden until one is linked.

- **List:** newest first, All or Favourites. Unread rows have a filled icon and bold text.
- **Desktop:** the list stays beside the open conversation, as in Messages on the Mac.
- **Row actions:** favourite, mark read or unread, delete, by swipe, hover or long-press.
- **Writing:** a new conversation is a type and the text. On desktop Return sends and Shift-Return adds a line.
- **On a message:** long-press or right-click for a tapback or Reply, which quotes it.
- **Conversation ⋯ menu:** remind your partner about an unread message, or delete the conversation for both.

---

## Settings

Everything editable lives here.

- **Phone:** a grouped list; each row opens its own screen.
- **Desktop:** opens on the first section. The title reads "Settings › section", beside a Settings list of every section's icon and name under its group.
- **List:** only as wide as the longest name, and always in the layout, pushing the content over rather than covering it.

| Group | What's in it |
|---|---|
| Tracking | Items and categories per section, food products, food targets, workout plans, Apple Health, coffees, home tasks, names and printed sheets, stool options, hidden pattern links |
| Health | Doctors, doctor types, lab markers and panels, weight goal |
| Lists | Reminder lists, wishlist lists |
| App | Appearance, visible sections, log reminders, usual times, Journal lock, your data |

The App group also links to **Nutrition evidence**, the studies behind the food guidance.

### Arranging

- **Order:** drag ≡ to reorder; it syncs to every device.
- **Icons and colours:** Lauva's own icons plus the [Lucide](https://lucide.dev) set, and any colour via +. A picked colour is saved to **Your colours**.
- **Visible sections:** hiding one removes it from Log, Trends and its Settings rows, on every device.
- **Edit links** elsewhere in the app go straight to the right section and item (`settingsHref`).

### Settings → Home

- **Tasks** are grouped by category, which folds on a phone. Hidden tasks fold under Hidden.
- **Desktop:** Shared and Personal are two sheets side by side. Each is headed by its people, a bar of its sections in their Trends → Home colours, and a legend of every section (name and count) whose entries filter the sheet to the sections picked. Past a screen of scrolling, a ↑ button in the corner returns to the top.
- **Section band:** icon tile, name and its mix of repeats.
- **Rhythm calendar** beside each task's frequency, with the days or months spelled out on hover:

| Repeat | Drawn as |
|---|---|
| Daily, weekdays | Seven positions, filled on its days (split in two for twice a day) |
| Weekly | A tinted week with the count across it |
| Monthly | Twelve filled months |
| Every three months, twice a year | The year in quarters or halves, the periods Trends counts them in |

- **Filter:** Daily / Weekly / Monthly / Less often toggles in the title row, any combination, not saved. Print-only tasks are left out, with a line saying so.
- **Sections** renames a category on all its tasks (history kept; an existing name merges them) or starts a new one with its first task.
- **Printed sheets:** start date, bank holidays, and each page's title, picture and write-in rows. A shared page's are the same for both of you; a personal page's are yours.

### Targets and plans

- **Food targets:** start from a diet (Everything, Pescatarian, Vegetarian, Vegan), then set each food group to at least or at most so many meals a week, or Off.
- **Workout plans:** lifts with a starting weight and weekly gain, and which days get +kg or a % of that week's base.

### Reminders and privacy

- **Log reminders:** an optional daily time per section, skipped once that day is logged. Home has none, as it's counted monthly.
- **Notifications** are asked for on your first tap after signing in. The bell at the top of Settings turns them off, per device.
- **Journal lock:** Face ID, Touch ID or the device passcode, locking again after a minute away. The setting syncs; each device makes its own key. It's a privacy screen, not encryption, and a device without biometrics just shows Journal.

### Your data

- **Export:** the whole account as JSON, or one section or everything as CSV.
- **Restore:** loads a JSON export back in. It only adds missing rows; nothing is changed or deleted.

---

## Rules

### Days and times

- **The day rolls over at 3 AM.** Anything logged before then counts toward the previous day.
- **Health uses calendar days.** Appointments and due dates switch at midnight.
- **The meal is picked by time:** Breakfast before noon, Lunch before 6 PM, then Dinner. It's re-picked after 30 minutes away.
- **Logging late uses the usual time.** Another meal or a past day starts at that meal's time from Settings → Usual times, never later than now.

### Scoring

**A day that wasn't logged is never counted as zero.**

- **Supplements and habits** are measured against their schedule: every day (default), N× a week, or set weekdays.
- **No schedule** (habits) and **As needed** (supplements) are never scored or reminded.
- **Counting starts at an item's first log** and stops at an archived item's last one. Today isn't a miss until it's over. Under 7 scheduled days reads "New".
- **Food targets** divide by the days with food logged, not the calendar.
- **"Vs previous period"** only shows when both periods were logged on a similar number of days.

### Food groups

- **A garnish isn't a serving.** Lemon, garlic, ginger, juices, powders and breadcrumbs count toward variety, not targets. Settings can change this per food.
- **Sweets:** syrups, honey and milk chocolate count toward the Sweets & sugar limit; dark chocolate doesn't.

### Patterns

- **Only days both sides were tracked are compared.** A section counts from its first entry until it goes quiet for two weeks (a month for symptoms). Food counts only on days it was logged.
- **Like with like.** Days are compared within the same month and cycle phase, so a change over time or a food eaten mostly before a period isn't mistaken for a cause. Links are then tested for chance.
- **Symptoms and supplements are by date.** They're recorded for a day, not a time, so a same-day link to a symptom or from a supplement never depends on what was logged first.
- **Order matters for stools.** A same-day food counts against a bowel movement only if it was logged before it.
- **Triggers that always come together are one link.** Foods or supplements sharing at least 85% of their days show as "Folate + Vitamin D".

### Cycle

- Only period days are stored; length and predictions are always derived.
- One unlogged day inside a period is bridged.
- A cycle under 15 days, or about twice the usual length, looks like a missed log and is left out of averages and predictions.
