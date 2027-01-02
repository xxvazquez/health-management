# Architecture

How Lauva is built, saves and is published. For the tables see [data-model.md](data-model.md).

- [Overview](#overview)
- [Files](#files)
- [Saving](#saving)
- [Without a connection](#without-a-connection)
- [Settings](#settings)
- [Save a copy](#save-a-copy)
- [Days and times](#days-and-times)
- [Edit stool](#edit-stool)
- [Symptoms](#symptoms)
- [Feelings](#feelings)
- [Journal](#journal)
- [Blood pressure](#blood-pressure)
- [Workout](#workout)
- [Meals](#meals)
- [Home tasks](#home-tasks)
- [Routines](#routines)
- [Supplements](#supplements)
- [Trends](#trends)
- [Shared parts](#shared-parts)
- [Testing](#testing)
- [Deployment](#deployment)
- [Database backups](#database-backups)

## Overview

One phone screen with three places at the bottom: Diary (`day` in the code, and Day in these pages), [Trends](#trends), and Home (`shared` in the code) for what two people do together.

| Address | Opens |
|---|---|
| `/`, `/day` | The records of whoever signs in (`account.ts`, `SignIn.tsx`). Without a real Supabase project, or with a `.invalid` one, the demo |
| `/trends`, `/demo/trends` | The same as `/` and `/demo`, on Trends, also after signing in |
| `/demo` | The [demo](#the-demo), open to anyone |
| Any of them ending in `#shared` | The same, on Home, also after signing in |

### Signing in

- An email typed without its end gets `@gmail.com`.
- **Forgot password?** emails a link that comes back to `/` and asks for a new password first.
- Supabase only follows that link to addresses on its list: Authentication → URL Configuration → Redirect URLs.

### The demo

- The same screen on sample data and an imitated database (`DemoScreen.tsx`, `trial.ts`). It says that it shows sample data, and reaches nothing outside the browser.
- What is added stays in the browser until the day ends. On a new day, or when the sample data itself has changed, it starts again.
- The sample data (`sample` in `trial.ts`) is made up and the same for everyone. It goes back two years, dated from today, so every period of Trends can be tried: stool that is hard at first and gets softer, two weeks without a record, and records in every other area.
- **Try the demo** on the sign-in page opens it, and its Settings lead back to sign in.

### Which project a build may use

| Build | Supabase project |
|---|---|
| `deploy.yml`, which sets `LAUVA_LIVE` | The live one |
| Any other | One on this computer, a placeholder, or the one whose host name is in `LAUVA_TEST_PROJECT`. Anything else is refused |

### From a tap to the database

The diagram is in the [README](../README.md#how-saving-works), the rules under [Saving](#saving).

## Files

| Folder | File | What it does |
|---|---|---|
| `src/app/` | `layout.tsx` | The document around every page: the letters, the colour of the phone's bars, what the page may load |
| | `error.tsx`, `not-found.tsx` | What stands in for a page that crashed or doesn't exist. Both use `Alone` |
| | `ServiceWorker.tsx`, `public/sw.js` | [Opening without a connection](#without-a-connection), and showing [notifications](#notifications) |
| | `FieldZoom.tsx` | Keeps an iPhone from zooming in on a field |
| `src/testing/` | `leaveScreen.ts` | For tests only: takes a screen away once what it had started is done |
| `src/lib/` | `supabase/` | The connection to Supabase, the sign-in kept on the device, reading a table page by page |
| | `exportData.ts` | Every table of a person, for Save a copy |
| | `deviceLock.ts` | Asks the phone whether its owner is there, for the [lock of the journal](#the-lock) |
| | `healthKey.ts` | The key with which a Shortcut may send blood pressure |
| | `useDragReorder.ts`, `appVersion.ts` | Moving a row by its grip, and the version in Settings |
| `src/data/` | `tables.ts` | The tables Day can save to, and which columns identify a record |
| | `store.ts` | The records on the device, in their own IndexedDB database (`lauva-day`) |
| | `sync.ts` | Sends what waits, then loads the given tables; `settle` applies the person's answer to a problem |
| | `merge.ts` | Combines settings changed on two devices |
| | `server.ts` | The only file that writes records to Supabase |
| | `DataProvider.tsx` | Gives the screens their records and a `save`, and decides when to send and load |
| | `imitation.ts` | Stands in for the database, in memory, in tests and for trying Day |
| `src/day/` | `DayScreen`, `Week`, `Calendar`, `Problems` | The screen, the week strip, the month, where the period is marked, and changes that need an answer |
| | `useStoolDay`, `useSymptomsDay`, `useFeelingsDay`, `useJournalDay`, `usePressureDay`, `useWorkoutDay`, `useMealsDay`, `useOwnDay` (Supplements and Routines), `usePeriod`, `useHomeDay`, `useMessages` | Each in the folder of its area: the card and the sheets it brings (`OnDay` in `parts/`). `DayScreen` only puts them in place, and gives Stool, Feelings, Journal, Blood pressure, Workout, Meals and Supplements the dates that stand in their cards, each with a chosen day of its own |
| | `Settings.tsx` | Opens from the initial at the top right (the first letter of the email, D on the demo), with Sign in beside it on the demo while nobody is signed in. Its four groups stand under [Settings](#settings) |
| | `areas.tsx` | The areas of Day, and which of them the person hides. A hidden one loses its card and its place in the calendar, never its records |
| | `WeeklyEmail.tsx` | Turns the [weekly email](#weekly-email) on, its hour and its areas |
| | `Notifications.tsx` | Turns [notifications](#notifications) off or on, for this device |
| | `AppleHealth.tsx` | Turns [sending from Apple Health](#from-apple-health) on or off, and copies the key. Not shown on Android |
| | `Help.tsx` | The tips in Help: only what the app does and its screens don't show by themselves |
| | `SaveCopy.tsx`, `copy.ts` | [Save a copy](#save-a-copy) |
| | `DemoScreen.tsx`, `trial.ts` | The demo at `/demo`, and its sample data |
| | `time.ts` | When a day starts and ends, and dates in words |
| `src/day/styles/` | | [How everything looks](design-system.md), one file for each area |
| `src/day/parts/` | | [What every card can use](#shared-parts) |
| `src/day/stool/` | `stool.ts` | The rules for one stool: types, amounts, colours, words |
| | `arrange.ts` | The sections of the stool sheet and the person's own words |
| | `StoolSheet`, `StoolRead`, `StoolEdit`, `stoolIcons` | One stool to fill in, one to read, Edit stool, the drawings |
| | `WordSheet.tsx` | The sheet for a new choice, or for one of the person's own words |
| | `useStoolSetup.ts` | How the person set up the sheet, and the ways to change it |
| `src/day/symptoms/` | `symptoms.ts` | The rules: groups, order, what a tap changes, the last day, new ones, which card a group stands on, the note of a day |
| | `feelings.ts` | Everything on a slider, those of the person too: the numbers, what a day has, and saving it |
| | `SymptomsCard`, `Felt`, `DayNote`, `SymptomsEdit`, `SymptomSheet`, `SymptomIcon` | For both cards: the card, its sliders, its note, its Edit, the sheet for a symptom and the card of a group, the picture of each |
| | `useSymptoms.ts` | What one of the two cards has, its groups and everything recorded for them. `WhichCard` says which card |
| `src/day/journal/` | `journal.ts` | The rules: the hour of an entry, its order, the months, its first words, the search |
| | `signs.ts` | How headings, lists and links are stored in the words of an entry, and read back |
| | `writing.ts` | What a key, a button or a paste does while writing, on ProseMirror |
| | `Written.tsx` | An entry to read, the box it is written in and the buttons below it |
| | `useJournalDay`, `EntrySheet`, `EntriesSheet` | The card, one entry to write or read, all of them |
| | `useLock.tsx` | [The lock](#the-lock) |
| `src/day/pressure/` | `pressure.ts` | The rules: high, low and normal, which numbers can be typed, what deleting one remembers |
| | `usePressureDay`, `ReadingSheet` | The card, and one reading |
| `src/day/workout/` | `workout.ts` | The rules: units, order, the last weight of a day, the line of an exercise in the week, how a weight compares, new exercises |
| | `WorkoutCard`, `WorkoutSheet`, `WorkoutEdit`, `ExerciseSheet`, `ExerciseIcon` | The card, one exercise on one day, Edit workout, its sheet for a new exercise or an existing one, the icon of each |
| | `useWorkout.ts` | The exercises and everything recorded for them |
| `src/day/meals/` | `meals.ts` | The rules: the parts of a meal, what a tap changes, what was eaten before, the search, new ingredients and groups. What the emails need too is in `_shared/meals.ts` |
| | `useMealsDay`, `MealSheet`, `MealsEdit`, `FoodSheet`, `FoodIcon` | The card, one meal of one day, Edit meals, one ingredient, the icon of each |
| | `useMeals.ts` | The ingredients, their groups and what was eaten on each day |
| `src/day/trends/` | | [Trends](#trends) |
| `src/day/home/` | `home.ts` | The rules: how often, who, what a circle on paper stands for, what a tap changes |
| | `useHome.ts` | One list, the home tasks, the routines or the supplements (`WhichList`): its tasks, what was done, its people, words and settings |
| | `HomeCard`, `HomeEdit`, `TaskSheet`, `Turns`, `Reminder` | The card of a list, its Edit, one task, a frequency of one's own, its email |
| | `PageSheet` | The icon and the empty rows of one printed page |
| | `OldHabits`, `habits.ts` | The earlier habits that can become routines |
| | `HomePaper`, `Circles`, `WhoBox` | A month filled in from paper, the circles of one task, who did it |
| | `HomePrint`, `sheets.ts`, `sheetsPdf.ts`, `printer.ts`, `holidays.ts` | The Print window, what stands on which sheet, drawing the PDF, keeping what draws it for offline, bank holidays |
| `src/day/messages/` | `messages.ts` | The rules: the conversations out of the records, what is new, sent or read, what each tap changes |
| | `useMessages.tsx` | The card on Home, its windows, and how often it looks for new messages |
| | `Conversation`, `NewMessage`, `useDrafts.ts` | One conversation, beginning one, what was typed and not sent |
| | `useNotifying.ts` | [Notifications](#notifications) while the app is open: a tap on one, the number on the icon |

## Saving

| Rule | How |
|---|---|
| Nothing is half saved | A record and its unsent change are one stored value. A save of several records stores all or none |
| Nothing is lost on the way | A change waits until the server confirms it. A refused one stays, with its content and the reason |
| Nothing is overwritten unseen | A record is changed or deleted only if its `updated_at` is the one this device last saw. Otherwise both versions are shown and the person chooses |
| Nothing is added twice | A change that arrived without an answer is recognised by its own `updated_at` |
| The same exercise is one | Added on two devices with the same name and unit, capitals aside, it becomes one, with the weights of both. So does its category. In different units it is asked about |
| The same ingredient or symptom is one | Added on two devices with the same name, capitals aside, it becomes one, with the days of both. An ingredient keeps the group it got first. A symptom in two different groups is asked about, because one can be a tap and the other a slider |
| The same word is one | A word of a stool list added on two devices is joined, and stays in the list if one of the two has it there |
| Values of one workout go together | The number of a workout and what else was recorded with it, changed on two devices, are combined, and so are the name and the units of an exercise. The same value changed on both is asked about |
| Settings go together | `user_preferences` is one record with many settings. Different ones changed on two devices are combined; the same one is asked about |
| Nothing is added before the records are here | Until the first loading on a device has gone through, Day says that it is loading or couldn't, and offers nothing to add. An empty list would look like lost records |
| One record holds up no other | When the server fails on one record, the rest is still sent and loaded, and that one is tried again |
| Two windows agree | A change stored in one shows at once in another on the same device (`BroadcastChannel` in `store.ts`) |
| Only what changed is read again | The store says in which tables something changed, and `DataProvider` reads only those. The others keep their rows, so nothing is calculated from them again |
| Loading is careful | It asks only for the tables the screen shows. It never touches a record that still waits. An incomplete list, or one given while signed out, isn't used |

## Every screen stays as it was left

| When | What stays |
|---|---|
| Another place is opened at the bottom | Everything: how far down it was, the period, what is folded, and who is chosen. A place that was looked at stays in the page, hidden (`Activity` in `DayScreen`) |
| The place that is open is tapped again | It goes to the top |
| The phone closes the app, or it is loaded again | On the same day: the place, how far down each was, the chosen day, and the period and the folded cards of Trends (`useLeft`, on this device only) |
| A new day | It starts afresh, on Diary and today |
| The phone closes the app while a task, an exercise or a stool choice isn't saved | The form opens again as it was, also on another day, a home task on Home. Save, Discard and Delete take it away |
| A link from an email, or `/trends` | Opens what it is for |

## Without a connection

| When | What happens |
|---|---|
| The app is opened offline | It opens after one earlier visit: the service worker (`public/sw.js`) has kept the page and its files, and the records are on the device |
| The sheets are printed | Who tracks on paper can make even the first PDF: shortly after opening with a connection, what draws it is fetched and kept (`keepPrinter` in `printer.ts`). If it still can't be loaded, Print says that there is no connection, or offers to load Lauva again |
| Signing in | It says that there is no connection |
| Signing out | The person's records leave the device. With a change that isn't sent yet, all of them stay until the next sign-in. Messages typed and not sent, and forms not saved, go in any case, and the question says so |
| The sign-in is too old and can't be renewed | The person still sees their records. Only a no from the server leads to the sign-in page |
| The server can't be reached | A line at the top says how many are only on this phone. With none waiting it says that the records may not be the latest |
| A loading failed | It is tried again every 30 seconds while the app is on screen, when the connection returns and when the app is opened |
| The phone cut the connection to the storage in the background | It is opened again at the next use (`begin` in `store.ts`) |

**The number in Settings,** such as "v1.0.1434": the first two parts are set by hand in `package.json`, the second for something new and the first for a different app. The last counts the commits.

**New versions:** with a connection the page comes from the network, unless that takes over a second, so a new version shows the first time it is opened. Every deploy has a cache named after its commit and clears the one before.

## Settings

One sheet with four groups (`Settings.tsx`). Each heading opens and closes its group and stays as it was left.

| Group | Rows | Shown |
|---|---|---|
| **What you see** | Areas, Days shown (`daysShown.ts`), Last done | Once the settings arrived |
| **Email and notifications** | Weekly email, Message notifications | Signed in. Notifications only with a partner, where the device can |
| **Your records** | Lock Journal, Apple Health, Save a copy | Signed in |
| **Help and account** | Help, the account with Sign out or Sign in, the version | Always, and last, so that Sign out is far from Done |

Areas, Last done, Weekly email, Apple Health and Help open a page of their own inside the sheet. The row of the first three says what is chosen.

## Save a copy

A row in Settings. It puts everything the account holds in the database into one JSON file, `lauva-<day>.json`, table by table.

- The tables are listed in `src/lib/exportData.ts`. A test fails if one in `schema.sql` is left out or is ordered by a column it doesn't have.
- **Our home is in it whole:** also the tasks the other person added, with who did them and when. Their routines aren't, because those are private.
- Changes this device hasn't sent yet are in the file too, under `notSent`.
- No file is made if a table can't be read, the sign-in ends meanwhile or it takes over two minutes.
- It takes two taps, because a phone opens its share sheet only right after one. Where a file can't be shared, it is downloaded.
- The file isn't encrypted.

## Days and times

| What | Rule |
|---|---|
| A day | Runs from 3 in the morning to 3 the next. A stool at 01:30 belongs to the evening before, and `logged_at` holds the real moment |
| The time of a stool | Is the one on the clock where it was recorded: 14:00 in Japan stays 14:00 in Poland. `utc_offset` holds how far that clock was ahead of world time. One without it shows by the clock of the phone |
| A stool added today | Gets the time of that moment |
| A stool added on an earlier day | Starts at the same hour of that day, to change with the wheels |
| Your period | Its card is one line with the latest period, where a single day left out doesn't end it. A tap opens [its calendar](#the-calendar-of-each-card). Hiding the card keeps the lines |
| An earlier day | Stool, Symptoms, Feelings, Journal, Blood pressure, Workout, Meals, Supplements and Routines each have their own (`Choice` in `DayScreen`), and nothing outside a card changes it. It stays chosen until the day ends, then today shows again |
| Where a card says it | The heading Log of Stool, Feelings, Workout and Meals says "Log · Sat 19 Dec", and Symptoms, Journal, Blood pressure, Supplements and Routines have a line with the day, all with "Back to today" |
| The day of Home | Is the date at the top right. A tap on it opens the calendar |
| Dates in Stool, Feelings, Journal, Blood pressure, Workout, Meals and Supplements | The last seven days (`Week`), or 3 to 6 as chosen in Settings. A tap or a swipe chooses a day only for that card. The icon with three columns in the header of Stool, Feelings, Workout, Meals and Supplements hides and shows them, on every device |
| The date at the left of seven days | The last one of the week before. A tap chooses it there, and only a swipe goes to another week |
| The calendar icon | Opens the calendar of that card. On a phone of 350px or less a card with dates leaves it out, and a tap on today opens it |
| A tap on a date | Goes to that day. A tap on today also opens the calendar; a swipe that ends there doesn't |
| Below the dates | What was recorded on those days, each in the column of its date |
| Recording on an earlier day | Asks first: "Record for Thu 24 Dec?" Once for the day chosen in that card, and again after another was chosen (`recordIn` in `DayScreen`) |
| Recording what isn't planned that day | Asks each time: "Record “10-minute break”?" Taking away or opening what is there never asks |
| A time still to come | Isn't saved |
| A saved stool | Opens to read. Changing it takes Edit first, and deleting always asks |

### The calendar of each card

| Opened from | Shows (`Calendar`) | Legend |
|---|---|---|
| Stool | Each stool. One in a day has its hour, several a square each | Period, Hard, Normal, Loose |
| Symptoms | A square for each symptom recorded that day | The symptoms ever recorded, A–Z |
| Feelings | A square for each answer and each feeling of that day. With only one chosen in the legend, its number | Mood, Energy, Overwhelm and the feelings ever recorded, in the order of the card |
| Journal | An entry alone in its day has its hour. Several are small squares | None |
| Blood pressure | A reading alone in its day has its two numbers one over the other. Several stand below each other, each on a line with its numbers, in the colour of high, low or normal. Two fill the box, and with more it grows | Low, Normal, High |
| Workout | A square for each exercise. With only one chosen in the legend, its weight | The exercises ever recorded, A–Z |
| Meals | A square for each meal recorded that day, one for both snacks | Breakfast, Lunch, Dinner, Snack |
| Supplements | A square for each supplement taken that day | The supplements ever recorded, A–Z |
| Routines | A square for each routine done that day | The routines ever recorded, A–Z |
| Period | The days of the period, under "Tap your days": a tap marks one, another takes it away, and one from before is asked about first | None |
| Home | How many tasks each person did, [in their colours](#in-the-calendar) | None |

- **Order in a day:** that of the rows of the card, from the top left.
- **Period in the legend of Stool** only shows the period, and changes nothing.
- **At most four** in a day (`FEW`). When a day has more, an icon in the header shows all, and shows four again.
- **From a weekly or monthly sheet:** it stands on no day, because the sheet doesn't say which.

## Edit stool

| Section | Choices | Can be |
|---|---|---|
| Type | 1–7 | Not changed: it is always first |
| Symptoms, Details, Paper, Cleaned with | The person's own words | Moved. Words added, renamed, moved, sorted A–Z or Z–A, archived, or deleted if no stool has them |
| Colour | Seven colours | Moved, choices archived |
| Size, Time on toilet | A fixed scale | Moved, choices archived |
| Note | A text | Moved |

Every section except Type can also be archived as a whole.

- **Hour:** stands beside Type and is not in Edit.
- **Rows or boxes:** what has a name, such as a symptom, is a row to tap (`Things`), as in Routines. So are size and colour. Minutes are numbers, in small boxes (`Boxes`). Only the types are large.
- **Two columns:** rows are read from top to bottom, and Details has whether it floats at the right.
- **Headings in a window** stay open or closed as they were left, the same in every form of that area (`InWindow` in `Section.tsx`). Only Icon, and Note in the form of a task, start closed every time.
- **Symptoms:** closed on every new stool (`folded` in `STOOL_SHEET`), open on one that has any.
- **Arranging on a stool:** hold one of the person's own words, then drag it. Done ends it, and until then Cancel, Delete and Edit are away.
- **Archived:** choices and sections stand at the end of their list, each with a way back to its own place. Stools that have an archived word still show it.
- **Renaming:** a tap on a word opens it. Every stool that has it shows the new name, but none is changed: the stored word stays, and the name is a setting beside it. So the first name stays taken.
- **Paper and Cleaned with** share a column, so a word can only be in one of them.
- **Stored in:** [data model → Stool](data-model.md#stool).

## Symptoms

| What | Rule |
|---|---|
| A tap | Records the symptom for the day of the card, and another takes it away (`tap`). Tapped again after that, the same record comes back |
| How strong it was | Isn't asked. A record that has a number says so in its row, "Strength 3". Up to 28 August 2026 every one was stored as 1, so there a 1 says nothing and isn't shown (`strengthOf`) |
| A day without one | Is unknown, never a day free of symptoms |
| The last day | At the margin of each row, as in [Routines](#routines): "2d", or the date after a tap. Never in red, because nothing is planned |
| Groups | The person's own, [from A to Z or in an order of one's own](#the-order-of-the-headings). They start open, and stay as they were left. The number beside a name says how many of it are recorded that day |
| An archived symptom | Still stands in the card on a day it was recorded |
| The note | One for each day, about all of its symptoms. Saved while it is typed. On an earlier day it asks first, as a tap does |
| The picture | Found by the words in its name (`SymptomIcon`). One whose name says nothing that can be shown has a thermometer |

### Edit symptoms

- **Renaming:** always possible, because records point to the symptom and not to its name.
- **Names:** two symptoms can't share one, also when one is archived. Adding the name of an archived one brings that one back.
- **Moving a symptom** by its grip, also below the heading of another group of the same card, which then is its group (`arrange`).
- **Groups:** chosen in the sheet of each symptom, or typed there for a new one. The pencil in the heading of a group changes its name, or moves it to [Feelings](#feelings). The name of another group on the same card puts the two together. One on the other card is refused. One without symptoms is shown nowhere, and its name is free on both cards.
- **Deleting a symptom:** only while nothing is recorded for it.
- **One-off symptoms:** what happens now and then, such as a nosebleed, has a part of its own above the note (`oneOffs.ts`, `useOneOffs`).

  | What | Rule |
  |---|---|
  | A new one | A name and a note if wanted, for the day that is open on the card |
  | On the card | Those of that day. **All by date** opens the whole list, year by year |
  | The same one again | Add it on the other day under the same name. It is the same symptom with two days, and a new name holds for both |
  | A name from the rows above | Is refused, because a tap records that one |
  | Older notes on other symptoms | Stand in the list too, only to read |
  | The calendar | Marks all of them as one kind, One-off |
  | Trends | Leaves them out: how often says nothing about something that happens once |

- **Stored in:** [data model → Symptoms](data-model.md#symptoms).

## Feelings

The same card as [Symptoms](#symptoms), from the same code, with sliders above its rows.

| What | Rule |
|---|---|
| Mood, Energy, Overwhelm | From 1, which is low, to 5 (`feelings.ts`). A tap or a drag on the slider chooses a number, and a tap on the chosen one takes it away |
| Sliders of your own | Added in Edit with **Answer** on "Slider from 1 to 5". They stand below Overwhelm and everywhere Overwhelm does: the week, the calendar and Trends. They can be renamed, moved among each other and archived |
| On or off, or a slider | Chosen for a new one and never changed afterwards, because its records are numbers. Nor does an archived one come back as the other kind |
| One without an answer | Has nothing filled and no number. It is unknown, never a 1 |
| The rows below | Felt or not, such as sadness. They are symptoms whose group stands on this card, and everything said about symptoms holds for them |
| Which groups | Those the person puts here: **Card** in the sheet of a group, in the Edit of either card. Their records go along, because they stay as they are |
| The note | One for each day, apart from the one about symptoms |
| An earlier day | It asks before it records, as every card does |
| The week | A box for each number of a day below its icon, on the same line on every day, darker the higher the number. What is there or not stands only in the calendar. A tap on a box goes to its day, where it can be changed |


## Journal

| What | Rule |
|---|---|
| A box in the week | The hour of an entry, and never a word of it. A tap opens it to read |
| A new entry | The + in the header, or in the list. It is a record from its first word on, and saved while it is written (`useEdits`) |
| Leaving one | Keeps it, in every way. Only the bin takes it away, after asking |
| All its words deleted | It asks whether to delete the entry. Until then the last words stay stored |
| Its hour | When it was begun, to change with the wheels. On an earlier day the hour it is now |
| Written down on another day | It has no hour, because that of the writing isn't the one it is about (`clockIn`) |
| A title | Only on entries that have one stored, where it can be changed. A new one has none |
| All entries | By month, the newest first, each with its first line. The search looks in every word, and shows the place it found |

It is private to one person. [Trends](#the-journal-in-trends) counts its words, the weekly email has nothing of it, and nobody is reminded to write. [Save a copy](#save-a-copy) has it.

### Writing

What is written looks as it does to read, and nobody types or sees a sign.

| What | Rule |
|---|---|
| Heading, List | A button below the box turns the line into one, and back. A dash and a space begin a list too |
| Enter | In a list the next point, and on an empty one the end of the list. Below a heading plain words |
| Undo | One step at a time: each line, button and paste is its own |
| A paste | Only its words, without the look they had |
| How it is stored | As text in `body`, with `# ` before a heading and `- ` before a point, or `• ` where a dash could be part of a sentence (`signs.ts`) |
| Older entries | Smaller headings, quotes, links and boxes that were ticked or not show as such too. Nothing makes new ones, and a box can't be tapped. Strong and leaning words look like the others |
| What only looks like a sign | Stays as it was typed, such as `5 * 3`, or one dash right below a sentence |
| Saving | Only the lines that changed are written anew. An entry that is only opened stays exactly as it was |

ProseMirror does the typing itself, because what a phone's keyboard does in a box with headings and lists differs between browsers.

### The lock

| What | Rule |
|---|---|
| Turned on | In Settings, Lock Journal, on every device of the person (`journalLock`). Turning it on or off asks first |
| What asks | Opening an entry, the list, or a new one, and also Needs your answer when an entry is among it, and its card in Trends. The week and the calendar stay, with hours only |
| How it asks | With a passkey of the phone (`deviceLock.ts`): Face ID, Touch ID, a fingerprint or the code. Each device makes its own the first time |
| When the phone can't tell | The password of the account opens it, which needs a connection. The phone then makes a new passkey the next time |
| Locks again | After a minute out of sight, and whenever the app starts |
| What it isn't | Encryption. It hides the journal from whoever holds the open phone |

- **Stored in:** [data model → Journal](data-model.md#journal).

## Blood pressure

| What | Rule |
|---|---|
| High | From 130, or from 80 for the lower number (`levelOf`). It wins when a reading is both |
| Low | Under 90, or under 60 for the lower number |
| Normal | Anything else |
| A box in the week | The two numbers over each other, in the colour of the level, from early to late. A tap opens the reading |
| The dates | Always stand in the card, which has nothing else |
| A new reading | The + in the header. Time, both numbers, and a pulse and a note if wanted. The lower number has to be under the upper one |
| A day without one | Is unknown |

It isn't in Trends or in the weekly email.

### From Apple Health

A web app can't read Apple Health, so a Shortcut on the iPhone sends the readings to the Edge Function `blood-pressure`, by hand or from an automation.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    HEALTH("Apple Health") --> SHORTCUT("Shortcut")
    SHORTCUT -->|"text and key"| SERVER("blood-pressure<br/>Edge Function")
    SERVER --> DB("Supabase")
    DB --> SHOW("Diary")
    SERVER -->|"3 new readings saved"| SHORTCUT
    classDef step fill:#ececec,stroke:#d3d3d3,color:#374449,rx:12,ry:12
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    classDef data fill:#dbe0e4,stroke:#b9c1c8,color:#33373a,rx:12,ry:12
    classDef db fill:#b3bec7,stroke:#93a1ac,color:#1f2b30,rx:12,ry:12
    class HEALTH,SHORTCUT step
    class SHOW screen
    class SERVER data
    class DB db
```

| What | Rule |
|---|---|
| The key | Made in Settings, Apple Health, one for each person. It goes in the header `x-lauva-key`, never in the address. It lets readings in and nothing out. Turning it off deletes it |
| The sign-in | None, because a Shortcut can't sign in. The function is deployed without that check and looks at the key itself |
| Which are sent | All of them, each time. Only new ones are saved |
| The answer | One sentence in plain words, which the Shortcut shows as a notification |
| The iPhone is locked | Health gives nothing, so nothing is sent |

The text has one value on each line, in this order:

| Line | Followed by |
|---|---|
| `Lauva blood pressure 1` | The next heading |
| `systolic times` | The time of each, in ISO 8601 |
| `systolic values` | As many numbers |
| `systolic units` | The unit of each: `mmHg`, `Pa` or `kPa` |
| `diastolic times` | The time of each |
| `diastolic values` | As many numbers |
| `diastolic units` | The unit of each: `mmHg`, `Pa` or `kPa` |
| `end` | Nothing. Without it, not all arrived and nothing is saved |

- **Rules:** `supabase/functions/_shared/pressure.ts`, used by the function and the app.
- **Saved in mmHg:** the first time a Shortcut may read Health it gets Pa, so the unit is sent along and the numbers are converted.
- **Two numbers of one reading** are joined by their time. One without the other isn't saved, and the answer says how many.
- **Never twice:** the id of a reading is made from the person, its time and its numbers (`idOf`), and one typed by hand is known by its minute and numbers.
- **Changed in Lauva:** it stays as it is. One corrected in Health comes as a new one.
- **Deleted in Lauva:** one that came from Health stays deleted. Its id is kept in the setting `pressureDeleted`.
- **Stored in:** [data model → Blood pressure](data-model.md#blood-pressure).

## Workout

### Adding a weight

| What | Rule |
|---|---|
| Opening an exercise | It starts from the last weight recorded, that day or before. Without one it says 0, which is never saved: no weight is made up |
| Done | Keeps the weight on screen |
| Swipe, Back, a tap beside the sheet, leaving the app | Keeps a new weight only if it was changed, so looking records nothing |
| Cancel | Takes a new weight away |
| An exercise already done that day | Is marked. A tap opens what is recorded, with + in the header for another weight, so nothing is added twice by mistake |
| An archived exercise | Still stands in the card on a day it was done |

### What else is recorded

Chosen for each exercise in Edit, such as minutes beside km. An exercise without any has only its number.

| What | Rule |
|---|---|
| In the sheet | A row for each below the number, with the same − and + and wheel, and what it was the time before |
| Left empty | "– min", which means unknown: nothing is saved for it, never 0. − goes back to it from the lowest value |
| Added later | On a saved record, also one from before it was turned on |
| On the card | Below the number and smaller, only when recorded |
| Turned off in Edit | It isn't asked for any more. What was recorded stays on its records and in Trends |
| What goes by the main number only | The arrow, the boxes in the week and the calendar with their shade, the change told in Trends and the weekly email |

### The dates and the arrow

| What | Rule |
|---|---|
| A box below a date | The last number of an exercise on that day, without its unit. A tap opens it, also on another day than the one chosen |
| Its line | The same on every day, in the order of the rows below it (`linesOf`). An exercise without any record has none, and an archived one only in a week it was done |
| The weight in a row | Today the last one, also of an earlier day. On an earlier day only what was done on it, so an exercise not done then stands without a weight |
| The arrow beside a weight | Up or down when it is more or less than the last weight of the day before it on which the exercise was done (`moreThanBefore`). The same, or the first one, has none |
| Several weights on a day | The last one counts, and is never compared with another of its own day |

| To change the number | How |
|---|---|
| A little | − and + beside it, one step for each tap |
| More | Hold − or +, and it goes on by itself |
| A lot, such as 15 to 55 min | Tap the number: the wheel opens above it, and another tap closes it. Sliding the number itself rolls it too. A mouse drags both |
| To one between two steps | It isn't possible. No keyboard opens |
| Done while it still rolls | Keeps the number seen |

| Unit | One step |
|---|---|
| kg | 1.25 |
| Hours | 0.25 |
| kcal | 10 |
| Anything else | 1 |

### Edit workout

- **Units:** kg, minutes, repetitions, or one typed, up to 6 characters. A typed one stays on offer while an exercise has it.
- **Also record:** switches for the same units, kcal and one typed (`extraUnitsOf`). They can change at any time, because every value is kept under its own unit. The window of an exercise offers the same under its numbers, for that exercise from then on.
- **Renaming:** always possible, because records point to the exercise and not to its name.
- **Names:** two exercises can't share one, also when one is archived. Adding the name of an archived one brings that one back, unless it has numbers in another unit. The window then says so.
- **Unit and deleting:** only while nothing is recorded, so numbers keep their meaning.
- **Stored in:** [data model → Workout](data-model.md#workout).

## Meals

What was eaten, by ingredient. A card on Diary, after Workout, with a row for each meal. Once one is recorded it has a tick and says its ingredients.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    M("Breakfast") --> S("Search")
    M --> B("Eaten before")
    M --> G("Ingredients by group")
    S -->|not there| N("New ingredient")
    S --> R("Saved with the tap")
    B --> R
    G --> R
    N --> R
    classDef step fill:#ececec,stroke:#d3d3d3,color:#374449,rx:12,ry:12
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    class M,S,B,G,N screen
    class R step
```

| What | Rule |
|---|---|
| Search | Each word typed begins a word of the name, whatever its accents. It finds ingredients, and meals eaten before with them. After a tap it is empty again, and the keyboard stays |
| Eaten before | The same ingredients at this meal on other days, most often first and then the latest. A tap adds those that are missing, or takes all away when every one is there |
| Dates | A box for each meal of a day, always on the same line, with its icon. A tap opens the meal |
| Snack | One row on the card and one in the calendar and Trends. Inside, Morning and Afternoon are apart, each with its own ingredients, rating and note. It opens on Morning before 12:00 |
| Rating and note | How much it was liked, 1 to 5, and a note, for the whole meal |
| A saved meal | Opens to read. The pencil changes it |
| New ingredient | Asks for its group, one there is or a new one. One with the name of an archived one brings that back |
| Not by meal | Ingredients recorded for a day without a meal. Only read, and never guessed into one |

- **A day without a record is unknown,** never a day without food.
- **Once a day:** an ingredient that two phones added to the same meal shows once.
- **Never here:** calories, nutrients, and links with symptoms or stool.
- **Deleting** a meal takes its ingredients, rating and note together. An ingredient goes only while nothing is recorded with it, otherwise it is archived.

## Home tasks

Two linked people (`partner_links`) have one list. Both see, change and record everything in it: [data model → Our home](data-model.md#our-home). Without a link there is only one person to choose.

### Two people

- Different changes of the two to one task go together. Only the same thing changed twice is asked about.
- The other one's changes arrive when the app is opened or the connection returns.
- Each person has a colour, the same on both phones (`looksOf`), and an initial: the first letter of their own email, and of the name they gave the other one (`MyInitial`, `partnerName`).
- A letter in a box in the header of the card says who the next taps are for. Each tap on it goes on: one, the other, both (`WhoBox`).
- Home has the same date as Diary, chosen in the calendar, which opens from the date at the top, or on paper from the icon beside the month. A row of days is only on Diary. How many each did a day stands [in the calendar](#in-the-calendar).

### In the app or on paper

**Track on paper** in Edit our home is a switch, the same for both people. Off, tasks are tracked in the app and the header has no print button. Changing it keeps everything recorded.

| | In the app | On paper |
|---|---|---|
| Records | One day at a time | A whole month at once, on the card |
| A tap on a task | Marks it at once for whoever the initial in the header shows. If the other one did it already, a window shows who did, and offers only what changes something: both, or taking it away | Marks all its circles up to today |
| Planned several times | Counts up to that, by everyone together, and says "1 of 2" until then. Of a task of 7 times a month the whole month counts (`countOf`), and a day always has room for one | The next tap counts it once more |
| The same again | Takes away what that person did, or both together | Takes the marks away |
| Saved | With every tap | With every tap |

In both, one person never changes what was recorded for the other, but Both takes the place of one (`give`).

**On paper:**

- **Month** starts at the month of the chosen day. On Home it stands at the top of the page in place of the date, with a calendar icon beside it that opens that month. For supplements and routines it is the first row of the card. Another one is picked there, back to the first record and at least a year. Choosing a day in the calendar goes to its month, also the day already chosen.
- A box marked since the app was opened goes to the other person with a tap, once they are chosen in the header. Sliding does so only when it begins on such a box.
- A second tap on a box takes away only what was filled in since the app was opened (`Filled`), also after a look at Diary.
- An opened day task has the weekdays above it and a line between the weeks. Each day stands above its box, and the box shows how often each person did it, as in the calendar: once together counts for both.
- The icon of a task has the colour of who did it and a tick once all its circles up to today are filled in.
- The name of a task opens its circles. A task of once a month or a season has only one, which stands on its row; a season says its months, such as "Oct – Dec". Those without a sticker are taken out by a tap or by sliding. A tap counts when the finger lifts, so scrolling from a box marks nothing.
- **Seasons** count in threes from the month the sheets were first used (`started`), before it too, or from January until there is one. A task of twice a year has every other season, and the one between is crossed out (`comesIn`).
- What was already recorded stays, unless Both is given to a day of one person. Another tap gives it back. Otherwise a tap on such a circle asks before it is taken away.
- A circle left empty isn't recorded: it doesn't mean "not done".
- A circle of a weekly or monthly sheet doesn't say on which day. So an entry keeps what it `covers`, no day is made up, and it isn't in the calendar.

**A task filled in from a sheet, seen in the app:** it counts as done for that week or month and can't be added again. A tap asks whether to take it away.

### Last done, and late

| A task or routine that is | Shows at the right |
|---|---|
| Done that day | A tick on its icon, the hour it was marked, and "Today", or "28 Dec" on an earlier day. For two people the icon has the colour of whoever did it, or both colours. Before all planned times are done it says "1 of 2" and has no tick |
| Not done, but earlier | "2d". A tap on it shows the date there, "26 Dec", in every row of the card, and records nothing (`Ago`) |
| Late | The same in red, with the icon of a warning |
| Not planned on that day, and not late | "Not today", or "Not planned" on an earlier day |
| From a weekly or monthly sheet | Its week or month |
| Never recorded | Nothing |

**The hour** is the one on the clock where it was marked, also elsewhere, as for a stool. One without `utc_offset` shows by the clock of the phone. Marked on a later day, it says 23:59, which is only shown and never saved (`markedAt`).

An exercise has the same box, with its weight in front instead of an hour.

**Last done** in Settings turns these dates off, for Supplements, Routines and Our home each apart (`isDated`).

### Where a task stands

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    OFTEN("How often<br/>Weekly") --> GROUP("Group<br/>Kitchen") --> TASK("Task<br/>Clean the sink")
    classDef home fill:#A0BCB7,stroke:#85a9a3,color:#374449,rx:12,ry:12
    classDef group fill:#CBD7D4,stroke:#85a9a3,color:#374449,rx:12,ry:12
    classDef task fill:#ffffff,stroke:#85a9a3,color:#374449,rx:12,ry:12
    class OFTEN home
    class GROUP group
    class TASK task
```

A [supplement](#supplements) has one level, the part of the day. The others have the same two, with the same names and in the same order, on the card, in Edit, in the month from paper and on the printed sheets.

**How often** is the first heading it fits, by how often it is planned (`GROUPS` in `home.ts`):

| Heading | Holds |
|---|---|
| Daily | Every day |
| Weekdays | Monday to Friday |
| Some days | Only on some weekdays, or once in so many days |
| Weekly, Monthly, Every 3 months, Twice a year | As their name says |

**Its group** is a name of one's own, such as a room or a part of the day (`partsOf`):

| | |
|---|---|
| Chosen | In the form of the task, under Group, from those there are or a new one. Capitals make no difference |
| Shown | As soon as the tasks of one frequency have two groups or more. What has none stands last, under Other |
| Another name | The pencil in its heading in Edit, for all its tasks at once. The name of another group puts the two together (`renameGroup`) |
| Moved to | [By its grip in Edit](#edit-our-home) |

### The order of the headings

The same for how often a task comes, for the groups of Routines and Our home, and for those of Symptoms, Feelings, Meals and Supplements (`useGroupOrder`):

| Question | Answer |
|---|---|
| Until they are moved | From A to Z, also when one is added. Those of Supplements go as the day does: Morning, Afternoon, Night, Daily |
| To move them | The icon beside + in Edit opens **Order**, with a grip for each and a sort. Routines and Our home have two lists there, How often and Groups |
| Once moved | They keep that order, and a new one comes last. Sorted from A to Z again, new ones find their place by themselves |
| Whose it is | One person's, on all their devices. In Our home each of the two has an order of their own |
| On paper | The groups have the same order on the printed sheets. Those go by frequency: daily, weekly, monthly, yearly |

### In the calendar

On Home each day says how many tasks each person did, in their colours (`sidesOf`). Whoever did less has a pale one, and both have the full one when it is the same. One done together counts for both. A week, month or quarter from a paper sheet has no day, so it stands on none.

The date is red once the task is late (`isLate`):

| Task | Late when |
|---|---|
| Every day, working days | A day it is planned on was missed. A routine or a supplement waits a day longer: it is late after more than 2 days |
| Every week | More than 7 days have passed |
| Every month, every 3 months, twice a year | The same date 1, 3 or 6 months on has passed |
| Once in so many days, weeks or months | That many have passed |

### How often

- A task of every day can be planned on some weekdays only (**Days**). Any other frequency is saved without days (`columns` in `home.ts`), and Working days is all five.
- **Other…** makes a task come once in so many days, weeks or months, from one of the person's choice (`every`, `starts_on`). Doing it late doesn't move the next ones.
- Such a task stays on its daily, weekly or monthly sheet, with the circles in between crossed out (`isOn`). In the month from paper those are only marked by a tap of their own.
- **The same name** can stand once for each plan: how often, and on which weekdays (`nameTaken`). An archived task is never in the way, and stays as it is. It can’t be brought back while another has its name and plan, and Edit says so.
- Times goes up to 15, because more circles are higher than a sheet.

### Email reminder

```mermaid
flowchart LR
  on["Reminder on"] --> due{"Overdue?"}
  due -->|no| wait["No email"] --> due
  due -->|yes| mail["Email to both,<br/>at the hour chosen"] --> done{"Done?"}
  done -->|"not after 7 days"| mail
  done -->|yes| due
  classDef person fill:#dcc3d6,stroke:#5f4358,color:#2b1f28
  classDef choice fill:#eedfca,stroke:#6b5340,color:#33261a
  classDef quiet fill:#c7cdd3,stroke:#33373a,color:#1f2b30
  class on,mail person
  class due,done choice
  class wait quiet
```

| | |
|---|---|
| Off or on | Set for each task, off at first. A task planned every day can't have one |
| Never recorded | Nothing says when it is overdue, so the person chooses the day of the first email (`remind_from`) |
| Hour | Chosen in the task (`remind_at`), 9:00 at first. In the time zone of `DIGEST_TIMEZONE`, or Warsaw without it |
| Contents | Everything due at that hour in one email (`emailOf`): since when each is overdue and when it was last done. Its link opens Home |
| Rules | `nextEmail` in `supabase/functions/_shared/homeDue.ts`, the same for the app and the email |

- **Sending:** a job in the database (pg_cron) calls `home-reminders` every 15 minutes, and the emails go out through Resend from `REMINDERS_FROM`. How to set the job up stands at the end of `supabase/schema.sql`.
- **When the clocks inside Supabase differ:** the database refuses a call with "JWT issued at future". `patientFetch` in `supabase/functions/_shared/patient.ts` tries it again up to three times within six seconds. Both functions reach the database through `_shared/client.ts`, so it holds for messages too.
- **If one fails:** a task counts as reminded only once the emails to both were accepted. Until then it is tried again.
- **To try it:** called with `{"example": "<address>"}` and the key of the scheduled call, it sends only that address an email with made-up tasks. With `"weekly": true` as well, it sends the [weekly email](#weekly-email).

### Edit our home

- **The order** is the same on the card and in the month from paper. Each group is sorted by itself, or a whole frequency while it has no groups.
- **Moving a task** by its grip, also to another heading. At the edge of the window the list scrolls along (`moveTask`, `useDragReorder`):

| Moved below | What changes |
|---|---|
| Another frequency, such as from Weekly to Daily, whatever group it lands in | Only how often it comes: it goes to its own group there, and the heading of that one comes back if it was gone. How many times stays, and an email stays only where one is possible |
| Another group of the same frequency | Its group |
| Another heading of Supplements | The part of the day |
| Some days, or to or from Only on paper | Nothing: it goes back, and a line at the top says why |
| A frequency that has the same name already | Nothing, with the same kind of line |

- A task can be deleted only while nothing is recorded for it. The database refuses it too, in case the other person just recorded something. The phone then says so, and Discard keeps the task.
- **Printed pages,** while Track on paper is on, lists every page with what it has of its own. A tap opens its icon and its empty rows (`PageSheet`), and each choice is saved at once.

### Print

| | |
|---|---|
| Paper | A4, landscape, with 9 mm circles for 8 mm stickers. The code that draws it has its own measures, apart from `styles/` |
| Months | Last month, this one and the 12 after it, whole or from the 17th |
| Pages | One for each frequency: daily, weekly, monthly and yearly, with the groups as headings on it. One that doesn't fit goes on over several sheets, and a sheet with one or two groups is named after them. Capitals make no difference: "kitchen" and "Kitchen" are one, written as most tasks have it. The note of a task is printed below its name, on two lines at most, in smaller letters when they are wide, unless **Print** on the note is off |
| Icon of a page | The one chosen in Edit stands before its name on paper. Without one, or with one that Lauva doesn't know, paper has none, and Edit and Print show that of its first task |
| Empty rows | None to 4, chosen in Edit, each with a circle and a line to write on. They end the last sheet of a page. Without room for them, its last section or its last tasks go along to the next sheet |
| Chosen from the start | Every page, also after another month is chosen. A tap leaves one out |
| Weekly and yearly sheets | The first one printed sets the date that later ones count from |

- Where the phone doesn't share the PDF after the first tap, Share asks for another.
- **Bank holidays** are crossed out on the daily sheets for the groups chosen, and the country chosen.
  - They come from [date.nager.at](https://date.nager.at), which is sent only the year and the country, and asked only once a group is chosen.
  - A year is kept on the phone. If one can't be loaded, no PDF is made and Print says so.

## Messages

Two linked people write to each other in conversations on Home. Without a link there is no card, unless conversations are left: those can be read, not answered. Stored in [data model → Messages](data-model.md#messages).

| What | Rule |
|---|---|
| Order | The conversation with the latest message first. Latest shows 3, or as many as it takes to show everything new |
| New | A message of the other person, later than one last had the conversation open and in sight |
| Below the last message | "Sending…" until it is in the database, "Sent", then "Read 19:40" once the other person opened it |
| Looking for messages | Every 10 seconds with a conversation open, every minute otherwise, only while the app is in sight |
| Topic | Whole at the top of the conversation, where it stays while the messages slide. Without one the card shows the first message in its place |
| Drafts | What was typed stays on the device, one for each conversation (`localStorage`) |
| Reactions and favourites | A double tap or a hold opens the reactions, and a screen reader has a button for them after each message. They never ask which version to keep: each person writes only their own reaction, and the last tap on a favourite counts |
| Deleting | The whole conversation, for both people, after a question. An answer to one that was deleted stands under Needs your answer, with its words |

### Notifications

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    A("A message is saved") --> F("notify-message")
    R("Remind") --> F
    C("Every morning from 9:00") --> H("home-reminders")
    F --> W("sw.js<br/>on each device of the other person")
    H --> W
    W --> T("A tap opens the conversation")
    classDef step fill:#ececec,stroke:#d3d3d3,color:#374449,rx:12,ry:12
    classDef mail fill:#e5b0bc,stroke:#cf8f9e,color:#5b2f3a,rx:12,ry:12
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    class C,W step
    class F,H mail
    class A,R,T screen
```

| What | Rule |
|---|---|
| Says | The name that the reader gave the other person, or the beginning of that one's email. Never the words: a locked phone shows it to anyone |
| Off or on | On, for each device apart. The phone asks once, at the first tap in the app, only with a linked partner. Off is kept on the device (`localStorage`) |
| Where | Any browser with web push. On an iPhone only the installed app. The switch is hidden where it can't work, and says so when the device blocks it |
| Several of one conversation | The newest takes the place of the one before |
| Number on the icon | How many conversations have something new. The app corrects it whenever it is open, and with nothing new takes the shown notifications away |
| Reminder | Once a day, for what is still unread at the first run after 9:00, in the time zone of the email reminder |
| Remind | Beside "Sent" below the last own message. It says when the other person has no device with notifications |
| Signing out | The device is forgotten first, so the next person there never sees who writes |

- **If it fails:** the message is there all the same, and the next morning reminds of it.
- **Keys:** a pair for web push (VAPID). The app has the public one (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`), the Edge Functions both and `VAPID_SUBJECT`. All three are secrets in GitHub, passed on by `deploy.yml` and `deploy-functions.yml`.
- **Rules:** `supabase/functions/_shared/unread.ts` (what is unread, what the reminder says) and `src/lib/push.ts` (this device).

## Routines

What one person does for themselves, on Day. They have the same card, windows, paper and print as [home tasks](#home-tasks), from the same code.

| | Our home | Routines |
|---|---|---|
| Place | Home | Day, and can be hidden in Settings |
| Seen by | Both people | Only the person |
| Who did it | Chosen above the tasks | Not asked |
| App or paper | One choice for both people | A choice of its own |
| Email reminder | For each task | None |
| Calendar | How many each person did | What was done each day |
| Trends | Who did how much | On how many days of a week, [and what changed](#routines-in-trends) |
| PDF | "Home sheets" | "Routine sheets" |

- **On paper** nobody has to be chosen.
- **Only on paper:** a routine of this kind stands on the printed sheets and in Edit, never on the card.
- **Your earlier habits,** in Edit routines, lists the habits that aren't routines yet. The plus brings one over with its days: [data model → Routines](data-model.md#routines).
- **Added twice or on two phones,** a habit still comes over once, because everything keeps its id.

## Supplements

A card of its own on Diary, after Meals, from the same code as [Routines](#routines) and with everything in its table, except:

| | Supplements |
|---|---|
| Headings | Morning, Afternoon, Night and Daily (`PARTS_OF_DAY`), one for each supplement, chosen in its form under Group or by [its grip in Edit](#edit-our-home). The same on the card, in Edit and on paper |
| A tap | One planned dose more, "1 of 2", and after the last one it clears the day. A dose above what is planned goes first, by itself |
| Dates | A box for each one taken on a day, with "2×" when it was more than once. A tap goes to that day. On paper the month stands there instead |
| How many doses | Chosen in its form, such as twice a day. A day with more recorded than that says "3 times" |
| While tracked on paper | **On paper** in its form can be turned off. Then it stands under "Only in the app", with a tap as usual, and isn't printed (`appOnly`) |
| Trends | On how many days each was recorded, [with its first and last day](#supplements-in-trends) |
| [The weekly email](#weekly-email) | A card of its own. Routines don't count them |
| PDF | "Supplement sheets", with pages such as "Daily supplements" |

## Trends

How things went over a period, up to today. It only reads the records and changes none.

| What | Rule |
|---|---|
| Weeks | Seven days each, counted back from today, so 1 week is the last 7 days in every card. The first one begins at the first record |
| What is usual, and a change | Only from the weeks before the last 7 days, because those can still become more |
| Dates below the title | The first and the last day of the period, or only its months when it is longer than 3 |
| Records used | From 1 January 2026 on |
| Period | 6 months at first. A menu offers 1 and 2 weeks, 1, 2, 3, 6 and 9 months, 1 and 2 years, everything, or a number of one's own, and never more than is recorded |
| An area hidden in Settings | Is left out here too |
| A card | Opens and closes with a tap on its header. From the bar at the bottom or the email all are open |
| Opened from a card | The last icon on Stool, Symptoms, Feelings, Journal, Workout, Meals, Supplements, Routines and Our home opens Trends with only that card open and the others closed. The phone's Back, or the place it came from at the bottom, leads to the same spot |

### Workout

| What | Rule |
|---|---|
| Value | The most of each week, for each exercise that isn't archived. When it is from before the last 7 days, the row says its day. The card on Day shows the last weight of the day instead |
| Exercises | The first five of the card, and the others with "All 12" in the heading. The months stand below the last graph |
| Days | On how many there was a workout, week by week, or by four weeks when there are more than 60. A day counts whatever was done, also an exercise archived since |
| What else was recorded | A graph of its own in the opened exercise, under its own heading, with the most of each week. Left out when the period has none. No change is told of it |
| The best | The most of each exercise, with the first day it was reached, in the opened exercise |
| Trend | The dashed line, and in the row what it was in the first week of the period: "up from 40 kg". The opened exercise says since when. Both numbers are recorded ones, so there are no words when the last went against the line, such as one easy week. Told only if it is at least one step of the weights. |

- **How a trend is found:** the middle of the slopes between every two weeks (Theil-Sen), tested with Mann-Kendall at 5%, from 6 recorded weeks on.
- **Weeks that resemble the one before count for less** (`likeness`), so a run of good weeks isn't taken for a trend.
- **Many exercises at once** find something by chance, so the more there are with 6 recorded weeks, the clearer each has to be (Benjamini-Hochberg, 5%).
- **Nothing told isn't "the same".** It means the records are too few or too uneven to say.

### Stool

| Part of the card | What it says | From when |
|---|---|---|
| **Header** | "Harder than before", "Looser than before" or "More normal now". See the next section | The period and the time before |
| **Bars** | The share of hard (1 and 2), normal (3 and 4) and loose (5 to 7), with a band from each kind to the same one in the time before. A tap on a kind shows only that, here and in every graph of the card that has the kinds | The period and the time before |
| **Over time** | How many stools of each kind, in one bar for each week (up to 3 months) or month, normal at the bottom. For up to 2 weeks every stool is a point on its day and type, joined by a line. A tap chooses one, and the line above the graph opens its stools with how many there were of each type, each to its record | The period |
| **Days from one to the next** | How many days pass from one day with a stool to the next, and the longest with its dates | The period |
| **Time of the day** | At what time of the day stools come | The period |
| **With your cycle** | The kinds of stool in each phase | All finished cycles, whatever the period. Their months stand beside the heading, from January 2026 on |
| **What came with it** | Each symptom, and straining, as "8 of 90 stools" with its first and last day | The period |
| **Minutes on the toilet** | How many stools took how long, and the middle one | The period |

- **A stool of two types** counts once, half as each: one of types 2 and 5 is half hard and half loose, so there can be "4.5 hard". One of three types is split in three. There is never an average type on the screen, because it can be one that was never recorded.
- **What isn't marked is unknown.** Symptoms are only counted, never compared with stools without them or with anything else.
- **Every stool is taken to be recorded,** so a day without one counts as a day without a stool. This holds for stool only, never for its symptoms.
- **Fewer than 7 days of a month** at either end of the period go together with the month beside them, so that month doesn't look nearly empty.
- **"Every 2 days"** is the middle one of all the times between two days with a stool, or "Every 1–2 days" when it lies between them. One that began before the period and ended in it counts too. It is told from two of them on.
- **"Between 6 and 9"** is the part of the day with the most stools, or "At different times" when two have as many.

#### With your cycle

| Phase | Its days |
|---|---|
| Period | As recorded |
| Follicular | After it, until 16 days before the next period |
| Ovulation | 13 to 15 days before the next period |
| Luteal | The 12 days before the next period |

- **Finished cycles only,** of 18 to 45 days: a longer one most likely has a period that wasn't recorded.
- **"Harder before your period · 8 of 12 cycles"** compares the average type of the luteal phase with that of the follicular one, cycle by cycle. It is told from 6 cycles on, when they differ by at least half a type and chance does as much in at most 5% (a sign-flip test).
- **"8 of 12"** counts only the cycles that differ by at least half a type themselves, out of all with stools in both phases.
- **Fewer than 6 such cycles:** the section isn't there. A phase with stools on fewer than 7 days says "too few".

### Normal stools against the time before

| What | Rule |
|---|---|
| The time before | As long as the period, or as long as there are records, but at least half of it. For Stool that is from the first stool on, even when other records are older. With less there is none to compare, and a line below the bar says so |
| Each stool | Counts once, split evenly between its types |
| Percentages | Each rounded by itself, so 8 of 15 is always 53%. A row of them can add up to 99 or 101. Out of fewer than 10 stools the numbers stand there instead |
| Told only if | Both have at least 6 recorded weeks, the shares differ by at least 10 points, and chance is an unlikely reason |
| The test | A permutation test: the weeks of both are dealt out at random 2,000 times, and at most 5% may differ as much. Weeks are dealt whole, because the stools of one week resemble each other. The same records always give the same answer |
| Less normal | "Looser" when at least half of what normal lost went to loose, else "Harder" |
| As many normal | "Looser" or "Harder" when both the hard and the loose ones clearly changed, one up and the other down |
| Otherwise | "No clear difference", or nothing when there are too few weeks |

### Routines in Trends

| Part of the card | What it says | From when |
|---|---|---|
| **Days a week** | Each routine of every day with a small column for every week, out of 7, and the middle of them at the right. A week without a record is a gap. A tap opens it | One record for the columns, 6 recorded weeks for the middle. With fewer, "9 days in all" |
| **A clear change** | Those routines stand first, with "5", "up from 2" below the name and the dashed trend. Both are the line of the change, at its end and its beginning. The opened routine says since when. The others have no line | 6 recorded weeks |
| **Which days** | A box for every weekday, with more colour the more of the recorded weeks it was done in | 8 recorded weeks |
| **Weekly and less often** | How many times, and the last one | One record |
| **One routine, opened** | How often it is planned, the days of every week out of 7 with their dates below, where the middle half of the weeks lies, and how often on each weekday, out of the weeks before the last 7 days | One record |

- **A week without a record is unknown,** so it is left out and never counts as none. A day counts once, however often it was done.
- **The plan stands in the routine, opened,** and beside those that come less often, never a rate of it.
- **The week a routine began in** isn't used for what is usual when it began after its first day.
- **Changes** are found as in [Workout](#workout), and are at least one day a week.
- **Many routines at once** are held to the same rule as many exercises.
- **Up to 5 weeks** every day has a mark of its own, up to today. With more, each week is a column of 7 days.
- **The last 7 days** count in "9 days in all", but not in what is usual, in a change or in which days.
- **Not here:** archived routines, and those only on paper.

### Meals in Trends

| Part of the card | What it says |
|---|---|
| **Days recorded** | On how many days of the period each ingredient was recorded, with a small column for every week, out of 7, and its first and last day. Those of most days stand first |
| **At which meal** | For the same ingredients a box for each meal, with more colour the more often |
| **Liked most** | The same ingredients together at one meal, when they were given 4 or 5 the last time it was said, and how many times they were eaten |
| **One ingredient, opened** | The same larger, and how many times at each meal |

- **A day counts once,** however often the ingredient was eaten. An ingredient recorded without a meal counts for its day.
- **Never more or less than before,** because a day without a record is unknown. A week without any meal is a gap.
- **Not here:** archived ingredients.

### Supplements in Trends

| Part of the card | What it says |
|---|---|
| **Days recorded** | On how many days of the period each supplement was recorded, with a small column for every week, out of 7. Below its name the first and the last record there is, whatever the period, also from before 2026. Those of most days stand first |
| **Not recorded in these weeks** | Those with only older records, with their first and last day |
| **One supplement, opened** | The same larger, **Days in a row** and **Days by doses** once a day has more than one: on how many days there was one dose, two, and so on |

- **A day counts once,** however many doses it has.
- **A day without a record is unknown.** There is never a rate of the plan. A week in which no supplement was recorded is a gap. One with only others has an empty column.
- **Days in a row** are days with a record: the longest first with its dates, how often each number came, and the one that goes on, "now 7 days". A row that began before the period counts whole. Where one ends nothing was recorded, which never reads as missed. Without two days in a row it isn't there.
- **From a sheet by the week or month** the day isn't known, so it stands apart as "2 times on paper", and its weeks are never empty.
- **Not here:** archived supplements. Their records only tell that something was recorded in that week.

### Symptoms and Feelings in Trends

Both only count days with a record. They say when something was recorded more or less often than before, never that it got better or worse, and never join it with food, sleep or anything else.

| Part of the card | What it says |
|---|---|
| **Days with symptoms, or feelings** | Each with a small column for every week, out of 7, and "14 of 90 days" at the right. Those of most days stand first |
| **Beside the time before** | Below each name "9 of 28 before": as many days earlier as the period has, or as long as there are records, but at least half of it. On top the same for the days with any of them. What clearly changed stands first, with "Recorded more often" or "Recorded less often" |
| **From 1 to 5** | For Mood, Energy, Overwhelm and each slider of your own, how many of the answered days were 1–2, 3 and 4–5, never an average. On Feelings only |
| **One symptom or feeling, opened** | Its days or weeks with the last one, now and before, days in a row and between, by weekday from 8 weeks on, and the phases of the cycle |
| **Days in a row, days without a record between** | For how many days in a row it is recorded, and how many days pass without a record until the next: the usual number, how often each, and the longest with its days. From 3 pauses on. What began before the period and ended in it counts whole. The pause up to today isn't over, so it is told only once it is the longest |
| **A number, opened** | Its answers beside those of the time before, joined by bands, when that has 7 answered days or more, its months, and the phases of the cycle |

- **Out of how many days:** from the first record of that card, or the beginning of the period, up to today.
- **Up to 5 weeks** every day has a mark of its own, strong when it was recorded, and the last is named Today. With more, each week is a column of 7 days.
- **A day without a record is unknown.** A week in which nothing of the card was recorded is a gap. One with only other symptoms has an empty column. A day without an answer isn't in low, middle and high.
- **More or less often** is told as in [Normal stools](#normal-stools-against-the-time-before): at least 6 weeks with a record in both, 10 points apart, and unlikely by chance. The more symptoms there are, the clearer each has to be (Benjamini-Hochberg, 5%). Otherwise "No clear difference", or only the numbers. The words are left out when the days beside them went the other way, which can be because the test looks only at weeks with a record.
- **The last 7 days** count in "14 of 90 days", but not in more or less often or by weekday, because they can still become more.
- **Recorded in the time before but not since,** a symptom still has its row, with 0 days.
- **With your cycle** looks at every finished cycle since the first record, whatever the period, and needs 6. A phase with fewer than 7 days says "too few".
- **Not here:** what is archived.

### The journal in Trends

| Part of the card | What it says | From when |
|---|---|---|
| **How much you write** | The words of a day on average, a column for every week, and the same average of the time before | One entry. The time before needs 5 written days |
| **Beside your mood** | The words of a day on days of a low (1–2), middle (3) and high (4–5) mood, with the number of days | 5 days with both. With fewer it says "too few" |
| **Words you use most** | The ten words written most often, and how many times | Written 3 times |

- **A day counts once,** with all its entries together. A day or a week without an entry is left out and never counts as none.
- **Mood stands beside it,** never as the reason, and no difference is called clear.
- **Small words** such as "and" or "pero" are left out, in English and Spanish. "Walk" and "walk" are one word, "walk" and "walks" are two.
- **While the journal is locked** the card stays closed, and a tap on it asks who is there.
- **Not in the weekly email.** It is the only card of Trends that isn't there.

### Our home

Who did what, out of what was recorded. The card is there once two people are linked and something was recorded.

| What | Rule |
|---|---|
| Done together | Counts for each person, and once in the total. Below the bar: "214 times recorded" and "51 together" |
| Shares | In all as percentages, or as numbers out of fewer than 10 times. By group and by task always as numbers, the most first |
| Planned | How often a task is planned now stands beside how often it was done. There is never a rate of it, because a day without a record is unknown |
| Month by month | One cut off at the beginning is left out, and the last one says until when it goes |
| A paper sheet | A week, month or quarter counts from its first day |

### Its files

| File | What it does |
|---|---|
| `shares.ts` | Who did how much at home, and how often a task is planned |
| `routines.ts` | On how many days of each week a routine was done, what is usual, and on which weekdays |
| `meals.ts` | On which days each ingredient was recorded, week by week. At which meal, and what was liked, comes from `_shared/meals.ts` |
| `supplements.ts` | On which days each supplement was recorded, its first and last record, and the doses of a day |
| `weeks.ts` | Which weeks there are, the most of each, and the names below a graph |
| `written.ts` | How many words a day has, by week and by mood, and which are used most |
| `stools.ts` | Everything counted for stool: kinds, days, weeks and months, rhythm, phases, symptoms and minutes |
| `marked.ts` | On how many days each symptom and feeling was recorded, how often an answer was low, in the middle or high, and both by phase |
| `statistics.ts` | The trend, whether a share or a cycle really makes a difference, and whole percentages |
| `Trends`, `StoolWeeks`, `MarkedWeeks`, `JournalWeeks`, `WorkoutWeeks`, `MealsWeeks`, `SupplementsWeeks`, `RoutinesWeeks`, `HomeWeeks` | The page and its cards. `MarkedWeeks` is both Symptoms and Feelings |
| `FeltWeeks` | What is answered from 1 to 5 on the card of Feelings |
| `DaysRecorded` | On which days something was recorded: a mark for each day, or a column for each week (`DAY_BY_DAY`). Symptoms, Feelings, Meals, Supplements and Routines share it |
| `ExerciseWeeks`, `RoutineWeeks` | The weeks of one exercise, and of one routine |
| `OverTime` | Stools over time, and the list of those of one month |
| `StoolSections` | The other parts of the stool card: days between, time of the day, cycle, symptoms and minutes |
| `HowLong` | How many days something takes, with the usual number and the longest: for stools, symptoms and feelings |
| `ByPhase` | With your cycle: a bar for each phase, or "too few". Stool, Symptoms and Feelings share it |

### Weekly email

| | |
|---|---|
| Off or on | In Settings, off at first, for each person apart (`weeklyEmail` in the preferences). Not in the demo |
| When | Mondays, at the hour chosen, 9:00 at first, in the time zone of the email reminder |
| Contents | "Your week is ready", the days of that week, a card with the results of each area and a link to `/trends` |
| Areas | Chosen in Settings: Stool, Symptoms, Feelings, Workout, Meals, Supplements, Routines or Our home, each on or off (`weeklyWithout`), all on at first. With none chosen no email comes |
| Nothing recorded | An area without a record has no card, and a week without any has no email. An area hidden in Settings and everything archived are left out, as on Trends. Our home needs two linked people |
| Rules | `isWeekly` and `weeklyEmail` in `supabase/functions/home-reminders/weekly.ts`. How a record counts stands in `supabase/functions/_shared/records.ts`, and for meals in `_shared/meals.ts`, the same for the app and the email |

| Card | Shows |
|---|---|
| **Stool** | How many, and how many were hard, normal and loose. One of two kinds is half of each |
| **Symptoms** | On how many of the 7 days each was recorded, the most first, and at the top the days with any. Two records on a day count once. A day without one is unknown. One-off symptoms aren't in it |
| **Feelings** | For Mood, Energy, Overwhelm and each slider of your own, how many of the answered days were low 1–2, middle 3 and high 4–5, never an average. Below it the days of each feeling, as in Symptoms |
| **Workout** | On how many days, and the last amount of each exercise and below it whatever else was recorded, with an arrow as on the card when it was more or less than on the day before it, in the order of Diary |
| **Meals** | The parts of [its card in Trends](#meals-in-trends) for that week, with the first five of each and how many there are, "5 of 15" |
| **Supplements** | On how many days each was recorded, however many doses, the most first. From a sheet by the week or month it says how often, "2 times on paper". One without a record isn't there |
| **Routines** | On how many days each was marked, or how often one that comes less often. One that wasn't marked is unknown, so it isn't there, never 0 |
| **Our home** | How often each of the two did something. Done together counts for both, and once in all |

- **Sending:** the same job as the [email reminder](#email-reminder), so nothing else has to be set up.
- **Only one:** nothing notes that it was sent. It can go out only within an hour, and Resend drops a second one to the same person on the same day, also when a record of that week changed in between.
- **If one fails:** the runs left in that hour try again. After that, that week has no email.

## Shared parts

In `src/day/parts/`. Nothing here knows about one kind of record.

| Part | For |
|---|---|
| `Card`, `useFolding` | One kind of record: its header, which opens and closes it, with the icon that edits what it offers and any others before it, or a note, and its contents. With `onOpen` it is only a header that opens a calendar. A card stays open or closed as it was left |
| `Top` | The top of a page: the name of the app and what stands at the right. A screen reader says the title of the page |
| `Name`, `Logo` | The name in the letters of the logo, and the logo |
| `Ticked` | The tick on the corner of what is done or chosen |
| `HourField` | The hour an email comes |
| `PeriodChoice`, `OwnPeriod`, `period.ts` | How far back to look: a menu, the row for a period of one's own, and what the records allow |
| `Flow` | Two times one above the other, with a band from each kind to the same one |
| `Stacks` | Kinds on top of each other over time, a bar for each stretch |
| `Points` | Every record on a scale, joined by a line |
| `Slide`, `Across`, `Floor` | In `Charts.tsx`, for every graph to slide over: the finger and the arrow keys, the lines with their numbers, and the line it stands on |
| `Graph`, `Glance`, `Columns`, `DayMarks`, `Often`, `Reading` | In `Charts.tsx`: values over time to slide over, a small one only to look at, columns, a mark for each day, a line of boxes with more colour the more often something was so, and the value above a graph |
| `Told` | One thing in Trends: its name and value, and more below. It can open |
| `Legend` | What the colours or icons mean, each to tap to show only that. Many slide in one row (`sliding`) |
| `Arriving` | In place of the records until they are on the device |
| `Sheet`, `Tools`, `RecordTools` | A panel over Day with Done at the right and icons at its left: Back on a page inside it, or Cancel, Delete and Edit for one record. Its `foot` stays at the bottom, above the keyboard, and one for `writing` takes all the room above it. It is as high as what is in it. One lower than half the screen stands higher up (`useLift`). With `steady`, as while searching the icons, never lower than it has been |
| `Confirm` | The small window that asks first. It ends in two boxes: a plain one that leaves it, and a coloured one for what it is for |
| `ConfirmArchive` | The question before anything is archived, in `EditList` |
| `useBackCloses`, in `back.ts` | The phone's Back closes only the topmost of what is open. `Sheet` and `Window` use it themselves |
| `useDiscard` | Asks before leaving would lose what was typed or chosen |
| `Press`, `Word`, `ShowAll`, `Act` | A box to tap and a word to tap, the only two buttons with words, the word on a heading that shows all of a long list, and the icon at the end of a row |
| `Facts` | What a record holds, to read |
| `Compared` | Two versions of a record beside each other, with only what differs |
| `Line`, `Row`, `Tile` | One line of a list; the usual one, with a picture, a name with a note under it, and something at the right; an icon in a box, with a tick once it is `done`. Settings and Help are made of these |
| `Toggle`, `Switch` | What a heading or a row turns on or off; the switch by itself in a row of `Fields`. Choosing between several is for boxes |
| `IconChoice`, `pictures` | An icon to choose, wherever something can have one: under a heading that starts closed, two rows of common ones, and behind All every one of Lucide and `morePictures.ts`, with a search. That file is large, so it is fetched when a form with the choice opens, and All says so while it still loads |
| `Section`, `KeepSections` | A group with a band above it. Every one opens and closes with a tap on its name. One with a `keep` stays as it was left, on every device (`turned` in the preferences): those on the cards and in Trends. `useKept` is the same for a card |
| `Fold` | The name a tap opens and closes, with its arrow. Sections and cards have it. Without `open` it opens a calendar, whose icon stands there instead |
| `shade.ts` | How dark the box of a number is, from 1 to 5, in the week and in the calendar |
| `Slider` | A bar with a part for each number, at the right of a row, filled up to the answer. Without one nothing is filled |
| `Boxes` | A group of choices in small boxes, as large as the icon of a row, for numbers, days and icons, or sharing the whole width (`wide`) for words |
| `Things`, `Done`, `Answer` | Things with a name in rows, each with its icon, what was last and the answer at the right. More than planned says how many times (`over`) |
| `Choices` | What both have in common: the heading, and holding one to move it |
| `Ago` | How long ago, "2d" or "Today", or the date after a tap, in red with an icon once late |
| `DayBox`, `linedUp` | One record in the week, and the boxes of a day where everything has the same line on every day |
| `Places` | The buttons at the bottom, one for each place of the app, with how many new messages wait there |
| `Menu`, `MenuButton` | What is chosen, with the arrows of a menu that a tap opens. The period of Trends and the month use it. The date at the top is a `MenuButton`: it looks the same and opens the calendar |
| `Month` | Which month, in the calendar and on paper: a menu back to the oldest record, and never less than a year |
| `useSwipe` | A swipe sideways over something, such as the days of the calendar. What is under the finger isn't tapped by it |
| `DayCell` | A day with its box below, the same in the calendar and on paper |
| `Split` | Several things that share a box: how often each person did something, in its halves, on paper and in the calendar. With `piled` one below the other, as the readings of a day |
| `keepPlace` | Keeps the page where it is when a tap makes it shorter, such as closing a heading |
| `pictures.tsx` | The icon of a task: the one chosen, else the one a word in its name suggests (`ABOUT`), else a tag. A box never shows letters. Each is loaded once, also for a closed card, and then kept on the device (`localStorage`), so it is there at once |
| `SearchBox` | The field at the top of a list, which shows less of it with every letter: the icons, the journal and the ingredients |
| `Note`, `TextBox` | A note, the same for every record, which can start `closed`, and the box it and a message are typed in. In one that `sends`, Enter sends |
| `NewTag` | "New", or how many are |
| `OwnChoice` | A row that offers the words in use, or a new one |
| `ConfirmUnused` | The question before something without records is deleted |
| `useHold` | Holding a box to move it |
| `useRepeat` | A button that goes on while it is held, such as − and + of a weight |
| `useStored` | Keeps a new order on screen while it is being stored |
| `useSaving.ts` | Changes stored one after the other, saving when the app goes out of sight, and closing the sheet of a record deleted elsewhere |
| `EditList` | A list whose rows are archived and brought back, or only moved, by a grip. With headings among its rows (`head`) a row can be moved from one to another, and `settle` keeps it where it may stand |
| `GroupSheet` | The name of a group, in Symptoms, Feelings, Meals, Routines and Our home. It says when the name belongs to another one, which then takes it in |
| `useGroupOrder` | The order of the groups of one list or several: the button for its Edit, and the window where they are moved |
| `SortedSection` | One group of such a list, or a `small` one inside another, with a sort of its own in its heading, and a pencil when the group itself can be changed |
| `useSort` | The icon that sorts a list A–Z, then Z–A, and the Undo that brings back the order from before |
| `Drawing` | The frame for a drawing of our own, or for one on a square of another size |
| `FormSheet` | What adds or changes a task, an exercise or a choice, always the same: Cancel at the left, or Back and a bin while it can be deleted, and Save, or another word such as Send, at the right. It closes only once it is stored. If that fails, everything typed stays, with Try again |
| `NameSheet` | A `FormSheet` for a name and whatever else goes with it, and with `more` a part below under its own heading. Enter saves it |
| `Fields` | Rows to fill in, on the sign-in page and in a sheet. A tap anywhere in a row with a menu opens it, and the menu is only as wide as its words. What is good to know about one (`note`) or wrong with it stands right below it |
| `Alone` | A page with only the logo, a message and the way on |
| `Hint`, `Quiet`, `NotLoaded` | In `Message.tsx`. Every warning: an icon and one short line, beside what it is about; something quiet to know; and what to do when a part of the app did not load |
| `NotSaved` | The warning when a change couldn't be stored, with a way to try again |
| `useLeft` | A state that is still there when the app opens again on the same day |
| `unsaved.ts` | `useForm` says which form is open over a list, and `useKeepUnsaved` keeps what it holds on the device with every change, for each person apart. Of something that exists only what differs is kept, so a change from the other phone stays |
| `useAdding`, `useWord`, `fits` | Opens what asks for something new, with the keyboard up, and holds the word being typed. `fits` stops it where two lines below a box are full, by the room it takes and not its letters |
| `Wheels`, `OneWheel`, `RowWheel` | Hours and minutes to scroll, one wheel of any words, such as the weights, and one as high as a row. A tap elsewhere keeps what is seen |
| `PastWheels` | The wheels for a record that is saved at once. A time still to come isn't saved, and it says so |
| `TimeButton` | The hour of a record in the heading of its section, with its day when that isn't today. It opens the wheels |
| `Stepper` | − and + with what they change between them, as one field in the colour of its area |
| `Icon` | The icons, all drawn with the same line |
| `layout.ts` | The order, archived sections and rows of any sheet, given its `Arrangeable` |
| `words.ts` | Whether two typed words are the same, and lists from A to Z |
| `preferences.ts` | Reading and saving one setting without touching the others. `namesIn` and `withNames` keep the new names of any list whose records hold the word itself |

`reuse.test.ts` fails when something is made a second time instead of taken from here:

- a header, a panel, a list or a drawing outside `parts/`
- a button with a word that isn't a `Press` or a `Word`
- the same class in two files, or four lines of code copied to another file, anywhere in `src/`
- five declarations that two rules in `styles/` share
- a colour, size or space typed into a component, or a text size that isn't one of the six

What may stand in two places is listed in the test, with the reason. A browser test compares the headers and margins as they appear on screen. A new card is compared by itself; a new sheet has to be added to that test.

To make another card editable, describe its sections in an `Arrangeable` (see `STOOL_SHEET` in `arrange.ts`), then use `layoutOf`, `saveLayout` and `EditList`.

## Testing

| Layer | Covers |
|---|---|
| Vitest (`src/`) | Saving, clashes, the rules for a stool, a workout, Trends and the printed sheets, the screen, and that the copy of all records leaves no table out. IndexedDB is faked |
| Playwright (`e2e/`) | The built site: opening and saving offline, after a reload, on another day, with the phone's Back, and how things line up |
| RLS (`supabase/tests/`) | Every table has its rules on, and one person can't reach another's rows, on a throwaway Postgres in CI |

A test stays only while it guards something that could really break, and each thing is guarded in one place:

- What can be checked without a browser is a Vitest test. A browser test is for real layout, touch, Back and offline.
- Every browser test runs at phone size. One tagged `@computer` also runs in a wide window, because a mouse, a keyboard or the width could break it.
- When a feature goes, its tests go in the same commit.

Tests can't reach a server: `vitest.setup.ts` refuses any `fetch` that isn't to this computer, and a browser test fails on a console error, a failed request or a call to another origin.

To run the browser tests, build with a placeholder Supabase project, as CI does:

```bash
npx playwright install --only-shell chromium   # once
NEXT_PUBLIC_SUPABASE_URL=https://smoke.invalid NEXT_PUBLIC_SUPABASE_ANON_KEY=smoke npm run build
npm run test:smoke
```

When CI fails, the `smoke-test-results` artifact holds each screenshot and trace for 7 days. Open one with `npx playwright show-trace <trace.zip>`.

## Deployment

- `deploy.yml` publishes to GitHub Pages from `main`, only once every `check.yml` and `check-supabase.yml` job has passed.
- `deploy-functions.yml` waits for the same checks before it deploys the Edge Functions.
- `deploy.yml` stops if the secrets `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` are missing, because a build without them is the demo.
- Without the secret `NEXT_PUBLIC_VAPID_PUBLIC_KEY` the app is built without [notifications](#notifications).
- GitHub Pages can't set response headers, so the Content Security Policy is a `<meta>` tag in `src/app/layout.tsx`. It lets the page reach only its own files, its own Supabase project and date.nager.at, for the bank holidays.

## Database backups

The Supabase project is on the Free plan, which has no downloadable backups, so `backup.yml` makes one every Sunday at 02:30 UTC (or on demand from the Actions tab):

- `supabase db dump` writes `roles.sql`, `schema.sql` and `data.sql` (auth users included)
- The three are tarred and encrypted with `gpg` (AES-256, `BACKUP_PASSPHRASE`) into `lauva-db-<date>.tar.gz.gpg`
- It's emailed to `EXPORT_EMAIL` through Resend (`.github/scripts/email-backup.mjs`)
- If the email fails (or the file outgrows Resend's attachment limit, ~28 MB encrypted), it's kept as a workflow artifact for 90 days instead and the run fails, so GitHub emails about it
- Secrets: `SUPABASE_DB_URL` (the Session pooler string — the direct host is IPv6-only), `BACKUP_PASSPHRASE`, `RESEND_API_KEY`, `EXPORT_EMAIL` and optionally `EXPORT_FROM`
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

Restore into a fresh project.
