# Code navigation guide

**I want to change something in Lauva. Which file do I open?**

| Last review | Checked up to commit |
|---|---|
| 2 January 2027 | `f731cf82` |

What each review changed is in the [review log](#review-log) at the end.

## Contents

| | Section | Open it when |
|---|---|---|
| 1 | [Start here](#1-start-here) | I want the big picture |
| 2 | [Quick reference](#2-quick-reference) | I know what I want to change |
| 3 | [Design and appearance](#3-design-and-appearance) | It is about how Lauva looks |
| 4 | [Screens and navigation](#4-screens-and-navigation) | It is about where things are |
| 5 | [Features](#5-features) | It is about one part of Lauva, such as Stool, Messages or Trends |
| 6 | [Data and database](#6-data-and-database) | It is about what is stored |
| 7 | [Business logic](#7-business-logic) | It is about a rule or a calculation |
| 8 | [Tests and debugging](#8-tests-and-debugging) | Something is broken, or I want to check |
| 9 | [Common changes, step by step](#9-common-changes-step-by-step) | I want a recipe to follow |
| 10 | [Dependencies and risks](#10-dependencies-and-risks) | I want to know what could break |
| 11 | [Development workflow](#11-development-workflow) | I want to try, check and publish |

---

## 1. Start here

### What the colours mean

The colour of a box says **what kind of file it is**, the same in every diagram. A darker shade is what lies underneath: shared pieces under the screens, the database under the saving.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    SC("<b>Screen</b><br/>what I see and tap") ~~~ PA("<b>Shared piece</b><br/>used on many screens") ~~~ LO("<b>Look</b><br/>colours, sizes, fonts")
    DA("<b>Saving</b><br/>on the phone, and sending") ~~~ DB("<b>Database</b><br/>where records stay") ~~~ RU("<b>Rules</b><br/>lists and calculations")
    MA("<b>Email</b><br/>reminders, weekly email") ~~~ ST("<b>Step</b><br/>something I do or decide") ~~~ LI("<b>Live</b><br/>everyone sees it")
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    class SC screen
    classDef part fill:#ccb6c7,stroke:#b39bad,color:#46303f,rx:12,ry:12
    class PA part
    classDef look fill:#dcdfc4,stroke:#bfc49b,color:#51562f,rx:12,ry:12
    class LO look
    classDef rule fill:#eedfca,stroke:#d9c09b,color:#6b5340,rx:12,ry:12
    class RU rule
    classDef data fill:#dbe0e4,stroke:#b9c1c8,color:#33373a,rx:12,ry:12
    class DA data
    classDef db fill:#b3bec7,stroke:#93a1ac,color:#1f2b30,rx:12,ry:12
    class DB db
    classDef mail fill:#e5b0bc,stroke:#cf8f9e,color:#5b2f3a,rx:12,ry:12
    class MA mail
    classDef step fill:#ececec,stroke:#d3d3d3,color:#374449,rx:12,ry:12
    class ST step
    classDef live fill:#3a6456,stroke:#3a6456,color:#ffffff,rx:12,ry:12
    class LI live
```

### The map

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart TB
    subgraph SCREEN["What I see · src/day/"]
        DAY("Diary<br/>stool/ · symptoms/ · journal/ · pressure/ · workout/ · meals/ · period/")
        TRENDS("Trends<br/>trends/")
        SHARED("Home<br/>home/ · messages/")
    end
    LOOK("How it looks<br/>src/day/styles/")
    PARTS("Shared pieces<br/>src/day/parts/")
    DATA("Saving and sending<br/>src/data/")
    DB("Database<br/>supabase/schema.sql")
    MAIL("Emails<br/>supabase/functions/")
    LOOK --> SCREEN
    PARTS --> SCREEN
    SCREEN --> DATA --> DB
    DB --> MAIL
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    classDef look fill:#dcdfc4,stroke:#bfc49b,color:#51562f,rx:12,ry:12
    classDef part fill:#ccb6c7,stroke:#b39bad,color:#46303f,rx:12,ry:12
    classDef data fill:#dbe0e4,stroke:#b9c1c8,color:#33373a,rx:12,ry:12
    classDef db fill:#b3bec7,stroke:#93a1ac,color:#1f2b30,rx:12,ry:12
    classDef mail fill:#e5b0bc,stroke:#cf8f9e,color:#5b2f3a,rx:12,ry:12
    class DAY,TRENDS,SHARED screen
    class LOOK look
    class PARTS part
    class DATA data
    class DB db
    class MAIL mail
    style SCREEN fill:#f7f3f6,stroke:#e3d6e0,color:#5f4358,rx:16,ry:16
```

### Which folder is it?

| My question is about | Folder |
|---|---|
| Something I see in the app | [`src/day/`](../src/day/) |
| A colour, a size, a space or a letter type | [`src/day/styles/`](../src/day/styles/) |
| A button, a card, a window or an icon used in many places | [`src/day/parts/`](../src/day/parts/) |
| Saving, offline or two phones | [`src/data/`](../src/data/) |
| A web address of the app | [`src/app/`](../src/app/) |
| A database table | [`supabase/schema.sql`](../supabase/schema.sql) |
| An email | [`supabase/functions/`](../supabase/functions/) |
| A test in a real browser | [`e2e/`](../e2e/) |

### Four kinds of files

| A file named like | Is | Example |
|---|---|---|
| `SomethingBig.tsx` | Something on the screen | [`src/day/workout/WorkoutCard.tsx`](../src/day/workout/WorkoutCard.tsx) |
| `small.ts` | Rules, lists and calculations, nothing visible | [`src/day/workout/workout.ts`](../src/day/workout/workout.ts) |
| `useSomething.ts` or `.tsx` | The link between the screen and the records | [`src/day/workout/useWorkout.ts`](../src/day/workout/useWorkout.ts) |
| `something.test.ts` | A check that the rules still hold | [`src/day/workout/workout.test.ts`](../src/day/workout/workout.test.ts) |

### How to find things fast

- **Search for the words on the screen.** To find "Cleaned with", search the whole project for it. The first result outside a test is usually the place.
- **Search for the names in this guide.** `BUILT_IN` or `AREAS` stay the same when line numbers move.
- **Follow the first lines of a file.** `from "./stool"` means the file next to it; `from "@/data/store"` means [`src/data/store.ts`](../src/data/store.ts).

---

## 2. Quick reference

### Look

| I want to change | Open | Look for |
|---|---|---|
| A colour of the app | [`src/day/styles/day.css`](../src/day/styles/day.css) | `--ink`, `--tap`, `--card`, `--line`, `--bad` |
| The cool grey behind everything | [`src/day/styles/day.css`](../src/day/styles/day.css) | `--sky`, and [two copies](#the-same-value-in-more-than-one-place) |
| The colour of Stool, Symptoms, Feelings, Journal, Blood pressure, Workout, Meals, Supplements, Routines, Period, Our home or Messages | [`src/day/styles/day.css`](../src/day/styles/day.css) | `.c-stool`, `.c-symptoms`, `.c-feelings`, `.c-journal`, `.c-pressure`, `.c-workout`, `.c-meals`, `.c-supplements`, `.c-routines`, `.c-period`, `.c-home`. Messages: `--message` |
| The colour of hard, normal and loose | [`src/day/styles/day.css`](../src/day/styles/day.css) | `--hard`, `--usual`, `--loose`, `.t-hard`, `.t-usual`, `.t-loose` |
| The colour of low and high blood pressure | [`src/day/styles/day.css`](../src/day/styles/day.css) | `--low`, `--high`, `.t-low`, `.t-high`, `.t-normal` |
| My colour and my partner's | [`src/day/styles/day.css`](../src/day/styles/day.css) | `--me`, `--partner`, `.c-me`, `.c-partner` |
| The font | [`src/app/layout.tsx`](../src/app/layout.tsx) and [`src/day/styles/day.css`](../src/day/styles/day.css) | `bodyFont`, `--letters` |
| Text sizes | [`src/day/styles/day.css`](../src/day/styles/day.css) | `--tiny` to `--page` |
| Spacing, corners, heights | [`src/day/styles/day.css`](../src/day/styles/day.css) | `--side`, `--gap`, `--round`, `--box` |
| An icon | [`scripts/hugeicons.mjs`](../scripts/hugeicons.mjs) | `USED` |
| The logo, the app icon or the pictures of the emails | [`docs/images/logo.webp`](images/logo.webp) | then run [`scripts/icons.mjs`](../scripts/icons.mjs) |

### Screens

| I want to change | Open | Look for |
|---|---|---|
| The bar at the bottom | [`src/day/parts/Places.tsx`](../src/day/parts/Places.tsx) | `PLACES` |
| What opens where | [`src/day/DayScreen.tsx`](../src/day/DayScreen.tsx) | `Day` |
| The order or names of the cards on Diary | [`src/day/areas.tsx`](../src/day/areas.tsx) | `AREAS` |
| The week strip | [`src/day/Week.tsx`](../src/day/Week.tsx) | `Week` |
| The calendar | [`src/day/Calendar.tsx`](../src/day/Calendar.tsx) | `KINDS`, `FEW` for how many icons a day has |
| The day, the icons and "Back to today" of each card | [`src/day/DayScreen.tsx`](../src/day/DayScreen.tsx) | `chosenIn` |
| Settings | [`src/day/Settings.tsx`](../src/day/Settings.tsx) | `Settings` |
| The tips in Help | [`src/day/Help.tsx`](../src/day/Help.tsx) | `TIPS` |
| The sign-in page | [`src/day/SignIn.tsx`](../src/day/SignIn.tsx) | `SignIn` |
| The sample records of the demo | [`src/day/trial.ts`](../src/day/trial.ts) | `sample` |

### Features

| I want to change | Open | Look for |
|---|---|---|
| Symptoms, colours, details of a stool | **First the app:** Diary → Stool → Edit. Then [`src/day/stool/stool.ts`](../src/day/stool/stool.ts) | `BUILT_IN` |
| The order of the stool sheet | **First the app:** Diary → Stool → Edit. Then [`src/day/stool/arrange.ts`](../src/day/stool/arrange.ts) | `SECTIONS` |
| What counts as hard, normal, loose | [`supabase/functions/_shared/records.ts`](../supabase/functions/_shared/records.ts) | `BANDS` |
| Units of an exercise and its − and + steps | [`supabase/functions/_shared/records.ts`](../supabase/functions/_shared/records.ts), [`src/day/workout/workout.ts`](../src/day/workout/workout.ts) | `UNIT`, `UNITS`, and `ALSO` for kcal and km |
| The exercises themselves | **Only the app:** Diary → Workout → Edit | They are records, not code |
| How often a home task can come | [`supabase/functions/_shared/homeDue.ts`](../supabase/functions/_shared/homeDue.ts) | `REPEATS`, `UNITS` |
| When a home task is late | [`supabase/functions/_shared/homeDue.ts`](../supabase/functions/_shared/homeDue.ts) | `dueAfter`, `lateFrom` |
| The printed sheets | [`src/day/home/sheets.ts`](../src/day/home/sheets.ts), [`src/day/home/sheetsPdf.ts`](../src/day/home/sheetsPdf.ts) | `paperPages`, `drawPaper` |
| The periods offered on Trends | [`src/day/parts/period.ts`](../src/day/parts/period.ts) | `OFFERED` |
| When Trends says something changed | [`src/day/trends/statistics.ts`](../src/day/trends/statistics.ts) | `trendOf`, `trendsOf`, `shareChange`, `shareChanges`, `cycleChange`, `clearlyIn`, `LEAST_WEEKS` |

### Data and emails

| I want to change | Open | Look for |
|---|---|---|
| A table or a column | [`supabase/schema.sql`](../supabase/schema.sql) | `create table public.` |
| What the app knows about a table | [`src/data/tables.ts`](../src/data/tables.ts) | `TABLES` |
| When a new day begins | [`src/day/time.ts`](../src/day/time.ts) | `DAY_STARTS` |
| The words of the home reminder | [`supabase/functions/home-reminders/due.ts`](../supabase/functions/home-reminders/due.ts) | `emailOf` |
| The words of the weekly email | [`supabase/functions/home-reminders/weekly.ts`](../supabase/functions/home-reminders/weekly.ts) | `weeklyEmail` |
| What a card of the weekly email shows | [`supabase/functions/home-reminders/weekly.ts`](../supabase/functions/home-reminders/weekly.ts) | `stoolWeek`, `symptomsWeek`, `feelingsWeek`, `workoutWeek`, `mealsWeek`, `supplementsWeek`, `routinesWeek`, `homeWeek` |
| The words of a notification | [`supabase/functions/notify-message/index.ts`](../supabase/functions/notify-message/index.ts) | `Sent you a message` |
| The words of the morning reminder of messages | [`supabase/functions/_shared/unread.ts`](../supabase/functions/_shared/unread.ts) | `unreadTold` |
| How emails look | [`supabase/functions/_shared/look.ts`](../supabase/functions/_shared/look.ts) | `LOOK`, `emailPage` |
| What "Save a copy" holds | [`src/lib/exportData.ts`](../src/lib/exportData.ts) | `TABLES` |

---

## 3. Design and appearance

> **One place decides.** Nearly every colour, size and space is a named value at the top of [`src/day/styles/day.css`](../src/day/styles/day.css). Change it there and the whole app follows. Never type a colour into a single screen: a test stops it.

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    T("Named values<br/>day.css") --> C("Look of each piece<br/>cards.css, week.css ...")
    C --> P("Shared pieces<br/>src/day/parts/")
    P --> S("All screens")
    classDef look fill:#dcdfc4,stroke:#bfc49b,color:#51562f,rx:12,ry:12
    classDef part fill:#ccb6c7,stroke:#b39bad,color:#46303f,rx:12,ry:12
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    class T,C look
    class P part
    class S screen
```

More about why it looks as it does: [design system](design-system.md).

### Colours

| Value in `day.css` | Paints |
|---|---|
| `--sky` | The cool grey behind everything |
| `--card` | Cards and windows |
| `--ink`, `--ink2` | Text, and quieter text |
| `--tap` | The dark slate of what can be tapped |
| `--bad`, `--bad-soft`, `--bad-ink` | Delete, warnings |
| `--line`, `--grid` | Fine lines, chart lines |
| `--hard`, `--usual`, `--loose` | The kinds of stool in charts |
| `--on-kind` | The letters on them |
| `--period` | The line of a period |
| `--me`, `--partner` | The two people |
| `--message` | Messages |

**Each area has three colours**, and the rest is mixed from them:

| | Paints | Stool | Symptoms | Feelings | Journal | Blood pressure | Workout | Meals | Supplements | Routines | Period | Our home |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `--s` | The header, and what is chosen or done | `#c3aa95` | `#adb0c9` | `#d9bec9` | `#e9e0ba` | `#b6c09f` | `#b1c4d6` | `#b8d3bb` | `#98bcb8` | `#dad3ce` | `#d6a8b1` | `#85a9a3` |
| `--k` | Its icons | `#3d4a50` | `#3d4a50` | `#3d4a50` | `#3d4a50` | `#3d4a50` | `#3d4a50` | `#3d4a50` | `#3d4a50` | `#3d4a50` | `#3d4a50` | `#263836` |
| `--gain` | Its graphs on Trends | `#97806c` | `#7d80a3` | `#a17d8c` | `#8e824d` | `#808b67` | `#758da4` | `#6f9574` | `#5d928d` | `#948479` | `#a57d85` | `#66897f` |
| `--field` | Its boxes | mixed | mixed | mixed | mixed | mixed | mixed | mixed | mixed | mixed | mixed | mixed |
| `--band` | The headings of its sections | mixed | mixed | mixed | mixed | mixed | mixed | mixed | mixed | mixed | mixed | mixed |

**Careful:** the colours of the emails are a copy. After changing one in `day.css`, change the same one in `LOOK` or `AREAS` in [`supabase/functions/_shared/look.ts`](../supabase/functions/_shared/look.ts). [`src/day/styles/styles.test.ts`](../src/day/styles/styles.test.ts) fails until both agree.

### Fonts

| Where | Font | Change it in |
|---|---|---|
| The whole app, on every device | Inter | `bodyFont` and `moreLetters` in [`src/app/layout.tsx`](../src/app/layout.tsx), from files beside it |
| Emails | Inter, or the reader's own letters where the email app doesn't load it | `READING` in [`supabase/functions/_shared/look.ts`](../supabase/functions/_shared/look.ts) |
| Printed sheets | Inter, from files | `buildSheetsPdf` in [`src/day/home/sheetsPdf.ts`](../src/day/home/sheetsPdf.ts) |
| The name under the logo | A drawn shape | [`scripts/name.mjs`](../scripts/name.mjs) writes [`src/day/parts/nameShape.ts`](../src/day/parts/nameShape.ts) |

### Text sizes

| Value | Size | Used for |
|---|---|---|
| `--tiny` | 11 | The letter in a small box |
| `--label` | 12 | Counts, times and dates, graphs, the bar at the bottom |
| `--item` | 13 | Headings of sections, the day or period at the top |
| `--text` | 15 | Everything else to read or tap |
| `--lead` | 18 | Titles of cards, sheets and windows, the wheels, a value read from a graph |
| `--page` | 24 | The title of a page |

There are only these six, and nothing is bold. A seventh size, a second font or anything bold is refused by [`src/day/reuse.test.ts`](../src/day/reuse.test.ts).

### Spacing, corners and shadows

| Value | Is | Means |
|---|---|---|
| `--side` | 16px | The margin at both sides |
| `--gap` | 8px | The space between things |
| `--between` | 5px | The space between boxes |
| `--box` | 44px | The height of anything to tap. Don't go lower: fingers need it |
| `--round`, `--round-card`, `--round-small`, `--round-mark` | 10, 16, 8, 4px | Corners |
| `--shadow` | | The fine edge and soft shadow of a card |

### Which style file?

| File in [`src/day/styles/`](../src/day/styles/) | Styles |
|---|---|
| `day.css` | The named values, buttons, titles, the colour of headers, the bottom bar |
| `cards.css` | Cards on Diary, Trends and Home |
| `windows.css` | Windows that slide up, and questions |
| `boxes.css` | Boxes to choose from |
| `things.css` | Rows of things with a name, their dates, and the weight window |
| `lists.css` | Rows, fields, switches |
| `week.css`, `calendar.css` | The week strip, the month |
| `stool.css`, `home.css` | Only stool, only home tasks and routines |
| `messages.css` | Only messages |
| `charts.css`, `trends.css` | Charts, and the Trends page |
| `sign-in.css` | Signing in |
| `index.css` | The list of all of them. A new file is added here |

### Icons

| Icon of | Comes from | Change it in |
|---|---|---|
| Buttons, places, sections | [Hugeicons](https://hugeicons.com) | `USED` in [`scripts/hugeicons.mjs`](../scripts/hugeicons.mjs), then run it |
| Home | [Hugeicons](https://hugeicons.com) | [`src/day/parts/house.ts`](../src/day/parts/house.ts), then run [`scripts/icons.mjs`](../scripts/icons.mjs) for the emails |
| Diary | Hugeicons | [`src/day/parts/feather.ts`](../src/day/parts/feather.ts) |
| A symptom on its own card | [UIX Icons](https://github.com/mdrakibshekh/uix-icons), by the words in its name | `SYMPTOMS` in [`scripts/pictures.mjs`](../scripts/pictures.mjs), then run it, and `ABOUT` in [`src/day/symptoms/SymptomIcon.tsx`](../src/day/symptoms/SymptomIcon.tsx) |
| A stool type, a symptom of a stool, a detail | Hugeicons or our own drawing | `TYPES`, `WORDS`, `DRAWN` in [`src/day/stool/stoolIcons.tsx`](../src/day/stool/stoolIcons.tsx) |
| An exercise | Hugeicons: its lift, else the kind of movement or a dumbbell | `LIFTS`, `MOVES` in [`src/day/workout/ExerciseIcon.tsx`](../src/day/workout/ExerciseIcon.tsx) |
| A home task, routine or supplement | [Lucide](https://lucide.dev) and a few from Hugeicons, Tabler and Lucide Lab, chosen in the app | First ones offered: `COMMON` in [`src/day/home/TaskSheet.tsx`](../src/day/home/TaskSheet.tsx) |
| An ingredient or a meal | Hugeicons, by the words in its name | The list in [`scripts/pictures.mjs`](../scripts/pictures.mjs), then run it, and `ABOUT` in [`src/day/meals/FoodIcon.tsx`](../src/day/meals/FoodIcon.tsx) |
| The two people | Their initials, not an icon | `initials` in [`src/day/home/useHome.ts`](../src/day/home/useHome.ts) |

```bash
node scripts/hugeicons.mjs
```

**Never edit by hand:** [`src/day/parts/hugeicons.ts`](../src/day/parts/hugeicons.ts), [`src/day/parts/morePictures.ts`](../src/day/parts/morePictures.ts), [`src/day/symptoms/symptomPictures.ts`](../src/day/symptoms/symptomPictures.ts), [`src/day/meals/foodPictures.ts`](../src/day/meals/foodPictures.ts), [`src/day/parts/nameShape.ts`](../src/day/parts/nameShape.ts) and the pictures in [`public/icons/`](../public/icons/). A script writes them.

### Shared piece or single screen?

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart TD
    Q("I want something to look or work differently") --> A(["Everywhere?"])
    A -->|Yes| P("Change the piece in src/day/parts/<br/>or the value in day.css")
    A -->|"Only for stool,<br/>workout or home"| F("Change its own folder")
    P --> R("Then look at Diary, Trends, Home<br/>and Settings")
    classDef step fill:#ececec,stroke:#d3d3d3,color:#374449,rx:12,ry:12
    classDef part fill:#ccb6c7,stroke:#b39bad,color:#46303f,rx:12,ry:12
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    class Q,A,R step
    class P part
    class F screen
```

| Piece | File in [`src/day/parts/`](../src/day/parts/) | Used by |
|---|---|---|
| Buttons | `Button.tsx` (`Press` is a box, `Word` is a word, `ShowAll` on a heading shows all of a long list, `Act` is an icon at the end of a row) | Everything |
| A card with its header | `Card.tsx` | Diary, Home, Trends |
| A window that slides up, and "Are you sure?" | `Sheet.tsx` (`Sheet`, `Window`, `Confirm`) | Every window |
| A section with a heading in a window | `Section.tsx` | Stool, workout, home |
| Boxes to choose from | `Boxes.tsx` | Stool, tasks |
| The slider from 1 to 5 | `Slider.tsx` | Feelings |
| A box for words of any length | `TextBox.tsx` | Notes, messages. The journal has its own, in `journal/Written.tsx` |
| The field to search in | `SearchBox.tsx` | Journal, icons, meals |
| "New", or how many are | `NewTag.tsx` | Messages, the bottom bar |
| Rows of things with a name | `Things.tsx`, `Dated.tsx` | Stool, symptoms, workout, routines, home, print |
| Adding or changing a task, a symptom, an exercise or a choice | `FormSheet.tsx`, `NameSheet.tsx` | Edit stool, symptoms, feelings, workout, meals, supplements, routines and our home |
| A list to sort and archive | `EditList.tsx`, `SortedSection.tsx` for one group of it, `GroupOrder.tsx` for the order of the groups, `GroupSheet.tsx` for the name of one | Edit stool, symptoms, feelings, workout, meals, supplements, routines and our home |
| Rows and fields | `Row.tsx`, `Fields.tsx`, `Toggle.tsx` | Settings, tasks, sign-in |
| The wheels | `Wheels.tsx`, `PastWheels.tsx`, `TimeButton.tsx`, `HourField.tsx` | Stool, journal, blood pressure, workout, reminders, weekly email |
| − and + around a number | `Stepper.tsx` | Workout |
| The title at the top | `Top.tsx` | Diary, Trends, Home |
| Charts | `Charts.tsx`, `Flow.tsx`, `Stacks.tsx`, `Points.tsx`, `Shares.tsx`, `Legend.tsx` | Trends |
| Notices and warnings | `Message.tsx`, `NotSaved.tsx` | Everything |

The full list is in [shared parts](architecture.md#shared-parts).

---

## 4. Screens and navigation

### What opens what

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart TD
    APP("DayScreen.tsx") --> IN(["Signed in?"])
    IN -->|No| SIGN("SignIn.tsx")
    IN -->|Yes| BAR("Places.tsx · bottom bar")
    BAR --> D("Diary")
    BAR --> T("Trends")
    BAR --> S("Home")
    D --> SC("Stool card → StoolSheet, StoolEdit")
    D --> YC("Symptoms card → SymptomsEdit, SymptomSheet")
    D --> FC("Feelings card → SymptomsEdit, SymptomSheet")
    D --> JC("Journal card → EntrySheet, EntriesSheet")
    D --> BC("Blood pressure card → ReadingSheet")
    D --> WC("Workout card → WorkoutSheet, WorkoutEdit")
    D --> EC("Meals card → MealSheet, MealsEdit, FoodSheet")
    D --> UC("Supplements card → HomeEdit, TaskSheet, HomePrint")
    D --> RC("Routines card → HomeEdit, TaskSheet, HomePrint")
    D --> PC("Period card → Calendar.tsx")
    S --> MC("Messages card → Conversation, NewMessage")
    S --> HC("Our home card → HomeEdit, TaskSheet, HomePrint")
    T --> TC("StoolWeeks → StoolSections<br/>HomeWeeks, WorkoutWeeks → ExerciseWeeks<br/>MarkedWeeks → FeltWeeks<br/>JournalWeeks, MealsWeeks, SupplementsWeeks<br/>RoutinesWeeks → RoutineWeeks")
    D --> CAL("Calendar.tsx")
    BAR --> SET("Settings.tsx → Areas, Last done, Weekly email, Message notifications, Apple Health, Help")
    classDef step fill:#ececec,stroke:#d3d3d3,color:#374449,rx:12,ry:12
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    classDef part fill:#ccb6c7,stroke:#b39bad,color:#46303f,rx:12,ry:12
    class IN step
    class APP,SIGN,D,T,S,SC,BC,WC,RC,PC,HC,MC,TC,CAL,SET screen
    class BAR part
```

### Web addresses

| Address | File | Opens |
|---|---|---|
| `/` and `/day` | [`src/app/page.tsx`](../src/app/page.tsx), [`src/app/day/page.tsx`](../src/app/day/page.tsx) | Diary |
| `/trends` | [`src/app/trends/page.tsx`](../src/app/trends/page.tsx) | Trends |
| `/#shared` | [`src/day/DayScreen.tsx`](../src/day/DayScreen.tsx) | Home, from the link in a reminder email |
| `/demo`, `/demo/trends` | [`src/app/demo/page.tsx`](../src/app/demo/page.tsx), [`src/app/demo/trends/page.tsx`](../src/app/demo/trends/page.tsx) | The demo with sample data |
| `/log` | [`src/app/log/page.tsx`](../src/app/log/page.tsx) | Diary. An icon on a phone may still open this address, so keep it |
| A wrong address | [`src/app/not-found.tsx`](../src/app/not-found.tsx) | A message that leads back |
| A crash | [`src/app/error.tsx`](../src/app/error.tsx) | A message to try again |

### Who decides what

| File | Decides |
|---|---|
| [`src/day/DayScreen.tsx`](../src/day/DayScreen.tsx) | Which place is open, which day is chosen, the title, the card about no connection |
| [`src/day/daysShown.ts`](../src/day/daysShown.ts) | How many days stand at the top of Stool, Feelings, Journal, Blood pressure, Workout, Meals and Supplements |
| [`src/day/parts/onDay.ts`](../src/day/parts/onDay.ts) | What every area is told, and what it hands over: a card and its windows |
| [`src/day/stool/useStoolDay.tsx`](../src/day/stool/useStoolDay.tsx) | Stool on Diary |
| [`src/day/symptoms/useSymptomsDay.tsx`](../src/day/symptoms/useSymptomsDay.tsx) | Symptoms and Feelings on Diary |
| [`src/day/journal/useJournalDay.tsx`](../src/day/journal/useJournalDay.tsx) | The journal on Diary |
| [`src/day/pressure/usePressureDay.tsx`](../src/day/pressure/usePressureDay.tsx) | Blood pressure on Diary |
| [`src/day/workout/useWorkoutDay.tsx`](../src/day/workout/useWorkoutDay.tsx) | Workout on Diary |
| [`src/day/home/useHomeDay.tsx`](../src/day/home/useHomeDay.tsx) | Supplements and routines on Diary, home tasks on Home |
| [`src/day/areas.tsx`](../src/day/areas.tsx) | Names, icons and order of the areas, and which are hidden |
| [`src/day/parts/back.ts`](../src/day/parts/back.ts) | The phone's Back closes only the top window (`useBackCloses`) |
| [`src/day/parts/unsaved.ts`](../src/day/parts/unsaved.ts) | What isn't saved yet of a task, an exercise or a stool choice, kept in case the phone closes the app |
| [`src/day/parts/useLeft.ts`](../src/day/parts/useLeft.ts) | How the screen was left, for when the phone closes the app |

To add a screen, see [recipe 7](#7-add-a-place-to-the-bottom-bar) and [recipe 8](#8-add-a-window-that-slides-up).

---

## 5. Features

### Stool

| File in [`src/day/stool/`](../src/day/stool/) | Responsible for |
|---|---|
| `stool.ts` | **Start here.** All lists and rules: types, words offered, colours, amounts |
| `arrange.ts` | The sections, their headings and order, adding and renaming words |
| `useStoolDay.tsx` | The card, adding a stool, its boxes in the week |
| `StoolSheet.tsx` | Filling one in, with every tap saved |
| `StoolRead.tsx` | Reading a saved one |
| `StoolEdit.tsx`, `WordSheet.tsx` | Edit stool, and adding or renaming one word |
| `stoolIcons.tsx` | All its icons |
| `useStoolSetup.ts` | The person's own arrangement, read and saved |

**Where each thing on the sheet comes from:**

| Section | List in `stool.ts` | My own words in the app? | Database column |
|---|---|---|---|
| Type | `TYPES` | No, 1 to 7 | `bristol_scores` |
| Symptoms | `BUILT_IN.symptom` | Yes | `symptoms` |
| Details | `BUILT_IN.characteristic`, `BUILT_IN.floatation` | Yes | `characteristics`, `floatation` |
| Colour | `BUILT_IN.color`, `SWATCHES` | Archive only | `color` |
| Paper | `PAPER` | Yes | `hygiene` |
| Cleaned with | `WASHED` | Yes | `hygiene` |
| Size | `SIZES` | Archive only | `size` |
| Pellets, Pieces | Not asked: shown only on a stool that has them (`NOT_ASKED` in `arrange.ts`) | No | `amount`, `piece_amount` |
| Time on toilet | `TIMES` | Archive only | `time_on_toilet_minutes`, `time_on_toilet_or_more` |

> **These are the symptoms of a stool.** Those of a day are in [Symptoms and Feelings](#symptoms-and-feelings).

**Be careful**

- **My own list wins.** Once I change a list in the app, it is copied into `stool_options` and `BUILT_IN` no longer counts for me. A symptom added to the code then shows only for people who never changed that list.
- **A stool keeps the word itself.** Renaming a word in `BUILT_IN` leaves older stools with the old word. Rename in the app instead, or give the stored word another name in `SHOWN`.
- **Size is checked by the database too.** A new one needs a [database change](#6-change-the-database) first.
- **Paper and Cleaned with share one column.** The app tells them apart by the words in the paper list.

### Symptoms and Feelings

The two cards share every file.

| File in [`src/day/symptoms/`](../src/day/symptoms/) | Responsible for |
|---|---|
| `symptoms.ts` | **Start here.** Groups, which card each stands on (`cardOf`), order, what a tap changes, adding and renaming |
| `feelings.ts` | Mood, Energy and Overwhelm, the sliders of your own, and their scale |
| `useSymptoms.ts` | What one card has and its days, ready for the screen, and its words, such as "Add a feeling" (`CALLED`) |
| `useSymptomsDay.tsx` | Each card, its window and its calendar |
| `oneOffs.ts`, `useOneOffs.tsx` | One-off symptoms: their rules, their part of the card and their sheets |
| `SymptomsCard.tsx`, `Felt.tsx`, `DayNote.tsx` | The rows to tap, the sliders, and the note of the day |
| `SymptomsEdit.tsx`, `SymptomSheet.tsx` | Edit symptoms, and one symptom or group |
| `SymptomIcon.tsx` | Which picture each symptom has |

**Be careful**

- **A day without a symptom is unknown,** never free of symptoms. Nothing may count it as zero. The same for a mood without an answer.
- **A symptom is matched to its picture by the words in its name.** Another word can be added in `ABOUT` in `SymptomIcon.tsx`.

### Journal

| File in [`src/day/journal/`](../src/day/journal/) | Responsible for |
|---|---|
| `journal.ts` | **Start here.** The order of the entries, when an hour is known, the search |
| `useJournalDay.tsx` | The card, its icons and its calendar |
| `EntrySheet.tsx` | One entry, to write or to read |
| `Written.tsx` | How an entry looks, to read and to write, and the buttons Heading, List and Undo |
| `writing.ts` | What a key, a button or a paste does while writing |
| `signs.ts` | How headings and lists are stored |
| `EntriesSheet.tsx` | All entries by month, with the search |
| `useLock.tsx` | When it is locked (`AWAY_MS` is how long it stays open), and the window for the password |
| [`deviceLock.ts`](../src/lib/deviceLock.ts) | Asking the phone for a face, a finger or its code |

**Be careful**

- **Everything that shows words of the journal goes through `lock.open`.** What doesn't can be read by anyone with the phone.
- **What is stored is text with signs,** such as `# ` before a heading. Changing one in `signs.ts` changes how every older entry looks.
- **The words never leave the app.** Trends counts them, behind the same lock. No email or notification has any.

### Blood pressure

| File in [`src/day/pressure/`](../src/day/pressure/) | Responsible for |
|---|---|
| `pressure.ts` | **Start here.** From which number it is high or low (`levelOf`), and what can be typed |
| `usePressureDay.tsx` | The card, its window and its calendar |
| `ReadingSheet.tsx` | One reading to fill in |
| [`_shared/pressure.ts`](../supabase/functions/_shared/pressure.ts) | Reading what the Shortcut sends, and which of it is new |
| [`blood-pressure/index.ts`](../supabase/functions/blood-pressure/index.ts) | Receives it on the server and saves it |
| [`AppleHealth.tsx`](../src/day/AppleHealth.tsx), [`healthKey.ts`](../src/lib/healthKey.ts) | Apple Health in Settings, and its key |

**Be careful**

- **The Shortcut on the iPhone writes the text that `readSent` reads.** Change one and the other stops working.
- **`idOf` keeps a reading from being saved twice.** Changing it would add all of them again.

### Workout

| File in [`src/day/workout/`](../src/day/workout/) | Responsible for |
|---|---|
| `workout.ts` | **Start here.** Units, steps, the numbers on the wheel, adding and renaming |
| `useWorkout.ts` | The exercises and weights, ready for the screen |
| `useWorkoutDay.tsx` | The card and its windows |
| `WorkoutCard.tsx` | The exercises to tap, their boxes in the week and the arrow beside a weight |
| `WorkoutSheet.tsx` | Entering a weight, and what else is recorded with it |
| `WorkoutEdit.tsx`, `ExerciseSheet.tsx` | Edit workout, and one exercise with "Also record" |
| `ExerciseIcon.tsx` | Which icon each exercise has |

**Be careful**

- **The number is always in `weight_kg`,** also when it is minutes or repetitions. The unit is on the exercise. So changing the unit of an exercise with records would change what they mean, and the app doesn't allow it.
- **What else was recorded is in `extras`,** by unit, such as minutes beside km. Empty means unknown, never 0.
- **An exercise is matched to its icon by name.** Another name can be added in `LIFTS` in `ExerciseIcon.tsx`.
- **Steps are left out on purpose:** `isSteps` in `workout.ts`.

### Meals

| File in [`src/day/meals/`](../src/day/meals/) | Responsible for |
|---|---|
| `meals.ts` | **Start here.** Morning and afternoon snacks, what was eaten before, the search, adding and renaming |
| `useMeals.ts` | The ingredients, their groups and what was eaten, ready for the screen |
| `useMealsDay.tsx` | The card, its windows and its calendar |
| `MealSheet.tsx` | Filling in one meal, and reading a saved one |
| `MealsEdit.tsx`, `FoodSheet.tsx` | Edit meals, and one ingredient with its group |
| `FoodIcon.tsx` | Which icon each ingredient and meal has |

**Be careful**

- **The names of the meals, and how ingredients are counted,** are in [`supabase/functions/_shared/meals.ts`](../supabase/functions/_shared/meals.ts), because the weekly email uses them too.
- **The word of a meal is stored with each record** (`meal_tag`). Another name for one needs a change to the records.
- **An ingredient is matched to its icon by name.** Another word can be added in `ABOUT` in `FoodIcon.tsx`.
- **A day without a record is unknown.** Never count it as nothing eaten, and never link food with symptoms or stool.

### Our home, on Home

| File | Responsible for |
|---|---|
| [`src/day/home/home.ts`](../src/day/home/home.ts) | **Start here.** Tasks, who did what, late or not, settings of the home |
| [`supabase/functions/_shared/homeDue.ts`](../supabase/functions/_shared/homeDue.ts) | How often a task comes and when it is late. **Shared with the emails** |
| [`src/day/home/useHome.ts`](../src/day/home/useHome.ts), [`src/day/home/useHomeDay.tsx`](../src/day/home/useHomeDay.tsx) | The records, ready for the screen; the card and its windows |
| [`src/day/home/HomeCard.tsx`](../src/day/home/HomeCard.tsx), [`src/day/home/Circles.tsx`](../src/day/home/Circles.tsx), [`src/day/home/WhoBox.tsx`](../src/day/home/WhoBox.tsx) | The card on Home, its circles, who did it |
| [`src/day/home/HomePaper.tsx`](../src/day/home/HomePaper.tsx) | Filling in a month from paper |
| [`src/day/home/HomeEdit.tsx`](../src/day/home/HomeEdit.tsx), [`src/day/home/TaskSheet.tsx`](../src/day/home/TaskSheet.tsx) | Edit our home, and one task |
| [`src/day/home/Turns.tsx`](../src/day/home/Turns.tsx), [`src/day/home/Reminder.tsx`](../src/day/home/Reminder.tsx) | Which week a task starts in, its email reminder |
| [`src/day/home/PageSheet.tsx`](../src/day/home/PageSheet.tsx) | The icon and the empty rows of one printed page |
| [`src/day/home/HomePrint.tsx`](../src/day/home/HomePrint.tsx) | Choosing what to print |
| [`src/day/home/sheets.ts`](../src/day/home/sheets.ts) | **What** stands on which printed sheet |
| [`src/day/home/sheetsPdf.ts`](../src/day/home/sheetsPdf.ts) | **How** the sheet is drawn, with its own colours and sizes |
| [`src/day/home/printer.ts`](../src/day/home/printer.ts) | Fetches the PDF code ahead of time, so printing works offline |
| [`src/day/home/holidays.ts`](../src/day/home/holidays.ts) | Bank holidays, from date.nager.at |

**Be careful**

- **Two people see it.** A change to a task or the settings reaches both phones.
- **The screen and the emails share `homeDue.ts`.** A change there also changes when emails go out, and publishing it updates the emails.
- **The circles fit real stickers:** `CIRCLE` in `sheets.ts` is 9 mm.

### Messages, on Home

| File | Responsible for |
|---|---|
| [`src/day/messages/messages.ts`](../src/day/messages/messages.ts) | **Start here.** The types, the reactions, what is new or read, "Sent" and "Read 19:40" |
| [`src/day/messages/useMessages.tsx`](../src/day/messages/useMessages.tsx) | The card, how many show (`FEW`), how often it looks for new ones (`OPEN_MS`, `CLOSED_MS`) |
| [`src/day/messages/Conversation.tsx`](../src/day/messages/Conversation.tsx) | One conversation: bubbles, reactions, copy, reply, sending |
| [`src/day/messages/NewMessage.tsx`](../src/day/messages/NewMessage.tsx) | Beginning a conversation |
| [`src/day/messages/useDrafts.ts`](../src/day/messages/useDrafts.ts) | What was typed and not sent, on this phone |
| [`src/day/messages/useNotifying.ts`](../src/day/messages/useNotifying.ts), [`src/lib/push.ts`](../src/lib/push.ts) | Notifications on this phone: asking, off and on, a tap on one, the number on the icon |
| [`src/day/styles/messages.css`](../src/day/styles/messages.css) | How all of it looks |

**Be careful**

- **Two people see it.** Deleting a conversation deletes it for both.
- **A sent message can't be changed,** only deleted with its conversation.

### Routines and supplements, on Diary

Both use the files of [Our home](#our-home-on-home). Only this is their own:

| I want to change | Open | Look for |
|---|---|---|
| Their words, such as "Add a routine" | [`src/day/home/useHome.ts`](../src/day/home/useHome.ts) | `LISTS` |
| Their settings, such as app or paper | [`src/day/home/home.ts`](../src/day/home/home.ts) | `ownSettings`, `setOwn` |
| Where the choices for their printed pages are kept | [`src/day/home/home.ts`](../src/day/home/home.ts) | `routinePage`, `setRoutinePage` |
| Morning, Afternoon, Night and Daily of the supplements | [`src/day/home/home.ts`](../src/day/home/home.ts) | `PARTS_OF_DAY` |
| Which list a task is in | [`src/day/home/home.ts`](../src/day/home/home.ts) | `listOf` |
| The icons offered first | [`src/day/home/TaskSheet.tsx`](../src/day/home/TaskSheet.tsx) | `COMMON` |
| The icon a name gets by itself | [`src/day/parts/pictures.tsx`](../src/day/parts/pictures.tsx) | `ABOUT` |
| An icon that Lucide doesn't have | [`scripts/pictures.mjs`](../scripts/pictures.mjs) | `USED`, then run it |
| The list of earlier habits | [`src/day/home/OldHabits.tsx`](../src/day/home/OldHabits.tsx) | |
| What an earlier habit brings along | [`src/day/home/habits.ts`](../src/day/home/habits.ts) | `habitsFrom`, `asRoutine` |

**Be careful:** a change to the card, Edit, paper or print changes supplements, routines **and** home tasks.

### Trends

| File | Responsible for |
|---|---|
| [`src/day/trends/Trends.tsx`](../src/day/trends/Trends.tsx) | The page, and the period it opens with (6 months) |
| [`src/day/trends/weeks.ts`](../src/day/trends/weeks.ts) | **Start here.** Turning records into weeks |
| [`src/day/trends/statistics.ts`](../src/day/trends/statistics.ts) | Whether something really changed |
| [`src/day/trends/StoolWeeks.tsx`](../src/day/trends/StoolWeeks.tsx), [`src/day/trends/StoolSections.tsx`](../src/day/trends/StoolSections.tsx) | The stool card, and its parts: days between, time of the day, cycle, symptoms, minutes |
| [`src/day/trends/OverTime.tsx`](../src/day/trends/OverTime.tsx) | Stools over time, and the list of those of one month |
| [`src/day/trends/stools.ts`](../src/day/trends/stools.ts) | Everything counted for stool |
| [`src/day/trends/HowLong.tsx`](../src/day/trends/HowLong.tsx) | How many days something takes, usually and at the longest, on Stool, Symptoms and Feelings |
| [`src/day/trends/ByPhase.tsx`](../src/day/trends/ByPhase.tsx) | With your cycle: a bar for each phase, on Stool, Symptoms and Feelings |
| [`src/day/trends/MarkedWeeks.tsx`](../src/day/trends/MarkedWeeks.tsx), [`src/day/trends/FeltWeeks.tsx`](../src/day/trends/FeltWeeks.tsx) | The cards of symptoms and feelings, and its mood, energy and overwhelm |
| [`src/day/trends/marked.ts`](../src/day/trends/marked.ts) | Everything counted for both |
| [`src/day/trends/WorkoutWeeks.tsx`](../src/day/trends/WorkoutWeeks.tsx), [`src/day/trends/ExerciseWeeks.tsx`](../src/day/trends/ExerciseWeeks.tsx) | The workout card, and one exercise |
| [`src/day/trends/DaysRecorded.tsx`](../src/day/trends/DaysRecorded.tsx) | The days or weeks drawn in Symptoms, Feelings, Meals, Supplements and Routines |
| [`src/day/trends/JournalWeeks.tsx`](../src/day/trends/JournalWeeks.tsx), [`src/day/trends/written.ts`](../src/day/trends/written.ts) | The card of the journal, and how its words are counted, with the small ones left out (`SMALL`) |
| [`src/day/trends/MealsWeeks.tsx`](../src/day/trends/MealsWeeks.tsx), [`src/day/trends/meals.ts`](../src/day/trends/meals.ts) | The card of the meals with one ingredient opened, and its weeks |
| [`src/day/trends/SupplementsWeeks.tsx`](../src/day/trends/SupplementsWeeks.tsx), [`src/day/trends/supplements.ts`](../src/day/trends/supplements.ts) | The card of the supplements with one opened, and everything counted for them |
| [`src/day/trends/RoutinesWeeks.tsx`](../src/day/trends/RoutinesWeeks.tsx), [`src/day/trends/RoutineWeeks.tsx`](../src/day/trends/RoutineWeeks.tsx) | The card of the routines, and one routine |
| [`src/day/trends/routines.ts`](../src/day/trends/routines.ts) | Everything counted for routines |
| [`src/day/trends/HomeWeeks.tsx`](../src/day/trends/HomeWeeks.tsx), [`src/day/trends/shares.ts`](../src/day/trends/shares.ts) | The card of our home, and who did how much |
| [`src/day/parts/Charts.tsx`](../src/day/parts/Charts.tsx) | Drawing a chart |
| [`src/day/parts/Flow.tsx`](../src/day/parts/Flow.tsx), [`src/day/parts/Stacks.tsx`](../src/day/parts/Stacks.tsx), [`src/day/parts/Points.tsx`](../src/day/parts/Points.tsx) | Drawing the charts of stool: beside the time before, over time in bars, and stool by stool |
| [`src/day/parts/period.ts`](../src/day/parts/period.ts), [`src/day/parts/PeriodChoice.tsx`](../src/day/parts/PeriodChoice.tsx) | The periods, and choosing one |

The rules behind the numbers are in [business logic](#7-business-logic).

### Period

- **Its card**, and which period is the latest, in [`src/day/period/usePeriod.tsx`](../src/day/period/usePeriod.tsx).
- **Recorded** in [`src/day/Calendar.tsx`](../src/day/Calendar.tsx) (`mark`), in the calendar that the card opens.
- **Shown** as a line in [`src/day/Week.tsx`](../src/day/Week.tsx) and [`src/day/Calendar.tsx`](../src/day/Calendar.tsx), from the table `period_logs`.

### Settings, sign-in and help

| File | Responsible for |
|---|---|
| [`src/day/Settings.tsx`](../src/day/Settings.tsx) | The list with its four groups, and its pages Areas, Last done, Weekly email, Apple Health and Help |
| [`src/day/WeeklyEmail.tsx`](../src/day/WeeklyEmail.tsx) | Turning the weekly email on, its hour and its areas |
| [`src/day/Notifications.tsx`](../src/day/Notifications.tsx) | Turning notifications of messages off or on |
| [`src/day/SaveCopy.tsx`](../src/day/SaveCopy.tsx), [`src/day/copy.ts`](../src/day/copy.ts), [`src/lib/exportData.ts`](../src/lib/exportData.ts) | A file with all my records |
| [`src/day/Help.tsx`](../src/day/Help.tsx) | The tips |
| [`src/day/SignIn.tsx`](../src/day/SignIn.tsx), [`src/day/account.ts`](../src/day/account.ts) | Signing in, a forgotten password, and the messages when it fails (`WRONG`) |
| [`src/day/Problems.tsx`](../src/day/Problems.tsx) | "Needs your answer", when two phones changed the same thing |

### Sleep and anything else

Lauva tracks **stool, symptoms, feelings, a journal, blood pressure, workout, meals, supplements, routines, the period and home tasks**. There is no code for sleep to change. To add one, follow [recipe 9](#9-add-something-new-to-track).

---

## 6. Data and database

### From a tap to the database

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    TAP("A tap<br/>StoolSheet.tsx") --> SAVE("save()<br/>DataProvider.tsx")
    SAVE --> PHONE("On the phone<br/>store.ts")
    PHONE --> SYNC("Sending<br/>sync.ts")
    SYNC --> SERVER("server.ts")
    SERVER --> DB("Supabase")
    DB -->|"Changes from<br/>other phones"| PHONE
    PHONE --> SHOW("The screen")
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    classDef data fill:#dbe0e4,stroke:#b9c1c8,color:#33373a,rx:12,ry:12
    classDef db fill:#b3bec7,stroke:#93a1ac,color:#1f2b30,rx:12,ry:12
    class TAP,SHOW screen
    class SAVE,PHONE,SYNC,SERVER data
    class DB db
```

**The database is the truth, and the phone keeps a copy.** Every change is stored on the phone first, so it also works offline.

| File in [`src/data/`](../src/data/) | Responsible for | Safe to change? |
|---|---|---|
| `tables.ts` | Which tables there are and how they hang together | Yes, to add a table |
| `DataProvider.tsx` | Gives the screens `rows` and `save` (`useData`) | With care |
| `store.ts` | The copy on the phone and unsent changes | ⚠️ Only with `saving.test.ts` |
| `sync.ts` | Sending, loading, two phones at once | ⚠️ Only with `saving.test.ts` |
| `merge.ts` | Joining changes from two phones | ⚠️ Only with `saving.test.ts` |
| `server.ts` | The only file that writes records to Supabase | ⚠️ Only with `server.test.ts` |
| `imitation.ts` | A pretend database for tests and the demo | Yes |

### The tables

| Table | Holds | Used by |
|---|---|---|
| `stool_logs` | One row per stool | Stool, Trends, weekly email |
| `stool_options` | My own words for the stool sheet | Edit stool |
| `symptom_items` | My symptoms | Symptoms |
| `symptom_logs` | One row per symptom and day | Symptoms, Feelings, Trends, weekly email |
| `symptom_diary` | The note of a one-off symptom, and older notes on other symptoms | Symptoms |
| `checkins` | Mood, energy and overwhelm of a day, and its two notes | Symptoms, Feelings, Trends, weekly email |
| `journal_entries` | One row per entry | Journal |
| `blood_pressure` | One row per reading | Blood pressure |
| `health_import_tokens` | The key of the Shortcut that sends blood pressure | Settings, `blood-pressure` |
| `workout_items` | My exercises | Workout |
| `workout_logs` | One row per weight | Workout, Trends, weekly email |
| `food_items` | My ingredients | Meals |
| `food_logs` | One row per ingredient of a meal | Meals, Trends, weekly email |
| `meals` | How much I liked a meal, and its note | Meals, Trends, weekly email |
| `categories` | The groups of symptoms, feelings and ingredients, and the group each exercise belongs to | Symptoms, Feelings, Meals, Workout |
| `home_tasks` | The home tasks, my routines and my supplements | Diary, Home, print, emails |
| `home_task_entries` | Each time one was done | Diary, Home, Trends, emails |
| `habit_items`, `habit_logs` | Earlier habits, only read | Edit routines |
| `home_settings` | App or paper, start date, country | Home, print |
| `home_sheet_pages` | The icon and the empty rows of each printed page of the home | Edit our home, print |
| `partner_links` | Which two people are linked | Home, Messages |
| `notes` | What two people write to each other | Messages |
| `push_subscriptions` | The devices that get notifications | Messages, Settings |
| `notes_digest_state` | When the unread messages were last looked at | The morning reminder |
| `period_logs` | Days of a period | Period, week, calendar, Trends |
| `user_preferences` | My arrangement, names and settings | Everywhere |

- **Every column is explained** in the [data model](data-model.md).
- **[`supabase/schema.sql`](../supabase/schema.sql) holds more tables than these.** The app doesn't show them, but they can hold records. Never delete one.
- **Settings are not tables.** A new setting is a new name inside `user_preferences`, saved with `savePrefs` in [`src/day/parts/preferences.ts`](../src/day/parts/preferences.ts). It needs no database change.

### Who may see what

Rules in [`supabase/schema.sql`](../supabase/schema.sql) (search for `create policy`) let a person reach only their own rows, and the tables of the home also the linked partner. [`supabase/tests/rls.test.sql`](../supabase/tests/rls.test.sql) checks them.

### Changing the database

> ⚠️ **Publishing the app never changes the database.** I run the SQL myself in Supabase, **before** I push code that needs it.

[`supabase/schema.sql`](../supabase/schema.sql) describes how the database should be. Steps: [recipe 6](#6-change-the-database).

---

## 7. Business logic

### Days and times

| Rule | Where |
|---|---|
| A day begins at 3 in the morning | `DAY_STARTS` in [`src/day/time.ts`](../src/day/time.ts) |
| A week begins on Monday for home tasks and the printed pages. Trends counts back from today | `weekStart` in [`src/day/time.ts`](../src/day/time.ts) |
| How dates are written | [`src/day/time.ts`](../src/day/time.ts) and [`supabase/functions/_shared/days.ts`](../supabase/functions/_shared/days.ts) |
| How many days the strip can show | `DAYS_SHOWN` in [`src/day/daysShown.ts`](../src/day/daysShown.ts) |
| How far back I can swipe | `DAYS` in [`src/day/Week.tsx`](../src/day/Week.tsx) |

### Rules of each area

| Rule | Where |
|---|---|
| Hard is 1–2, normal 3–4, loose 5–7 | `BANDS` in [`supabase/functions/_shared/records.ts`](../supabase/functions/_shared/records.ts) |
| A stool with several types shows the one furthest from 4 | `furthest`, `face` in [`src/day/stool/stool.ts`](../src/day/stool/stool.ts) |
| A new weight starts from the last one | [`src/day/workout/WorkoutSheet.tsx`](../src/day/workout/WorkoutSheet.tsx), `lastBefore` in [`src/day/workout/workout.ts`](../src/day/workout/workout.ts) |
| A weight is always above zero | `step` in [`src/day/workout/WorkoutSheet.tsx`](../src/day/workout/WorkoutSheet.tsx), `amountsFrom` in [`src/day/workout/workout.ts`](../src/day/workout/workout.ts) |
| The same name can't be used twice, for a task only with the same plan | `nameTaken` in [`src/day/workout/workout.ts`](../src/day/workout/workout.ts) and in [`src/day/home/home.ts`](../src/day/home/home.ts), `sameWord` in [`src/day/parts/words.ts`](../src/day/parts/words.ts) |
| A task can be planned at most 15 times | `MOST_TIMES` in [`src/day/home/home.ts`](../src/day/home/home.ts) |
| When a task is due again | `dueAfter` in [`supabase/functions/_shared/homeDue.ts`](../supabase/functions/_shared/homeDue.ts) |

### Trends

| Rule | Where |
|---|---|
| Only records from 1 January 2026 | `RECORDS_FROM` in [`src/day/trends/weeks.ts`](../src/day/trends/weeks.ts) |
| Weeks of seven days, counted back from today | `weeksOf` in [`src/day/trends/weeks.ts`](../src/day/trends/weeks.ts) |
| For an exercise, the most of each week counts, the last 7 days too | `mostOfWeeks` in [`src/day/trends/weeks.ts`](../src/day/trends/weeks.ts) |
| The last 7 days are shown, but don’t count in what is usual or in a change | `isOver` in [`src/day/trends/weeks.ts`](../src/day/trends/weeks.ts) |
| At least 6 weeks with records before a change is told | `LEAST_WEEKS` in [`src/day/trends/statistics.ts`](../src/day/trends/statistics.ts) |
| The least change of the share of normal stools worth telling | `LEAST_SHARE` in [`src/day/trends/statistics.ts`](../src/day/trends/statistics.ts) |
| From how many records a percentage is written | `LEAST_FOR_PERCENT` in [`src/day/trends/statistics.ts`](../src/day/trends/statistics.ts) |
| Among many exercises or routines, only the changes that are hardly chance are told | `trendsOf` in [`src/day/trends/statistics.ts`](../src/day/trends/statistics.ts) |
| How long the time before must be | `beforeOf` in [`src/day/trends/weeks.ts`](../src/day/trends/weeks.ts) |
| How sure it must be (95%) | `Z` in [`src/day/trends/statistics.ts`](../src/day/trends/statistics.ts) |
| The least difference in stool type with the cycle worth telling | `LEAST_TYPE` in [`src/day/trends/statistics.ts`](../src/day/trends/statistics.ts) |
| Which days belong to which phase of the cycle | `phaseBefore` in [`src/day/trends/stools.ts`](../src/day/trends/stools.ts) |

> ⚠️ **A day without a record is unknown, never zero.** Keep this in every calculation, or Trends starts to invent things.

### Emails and scheduling

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    CLOCK("Every 15 minutes") --> INDEX("index.ts<br/>decides and sends")
    INDEX --> DUE("due.ts<br/>home reminder")
    INDEX --> WEEK("weekly.ts<br/>weekly email")
    INDEX --> PUSH("unread.ts<br/>unread messages, to the phone")
    DUE --> LOOKF("look.ts<br/>how it looks")
    WEEK --> LOOKF
    RECORDS("records.ts<br/>how a record counts") --> WEEK
    classDef step fill:#ececec,stroke:#d3d3d3,color:#374449,rx:12,ry:12
    classDef mail fill:#e5b0bc,stroke:#cf8f9e,color:#5b2f3a,rx:12,ry:12
    classDef look fill:#dcdfc4,stroke:#bfc49b,color:#51562f,rx:12,ry:12
    class CLOCK step
    class INDEX,DUE,WEEK,PUSH mail
    class LOOKF look
    classDef rule fill:#eedfca,stroke:#d9c09b,color:#6b5340,rx:12,ry:12
    class RECORDS rule
```

| I want to change | Open |
|---|---|
| Which hour a reminder starts with, or that it repeats after 7 days | `REMIND_AT`, `AGAIN` in [`supabase/functions/_shared/homeDue.ts`](../supabase/functions/_shared/homeDue.ts) |
| Its words | `TITLE`, `WHY`, `emailOf` in [`supabase/functions/home-reminders/due.ts`](../supabase/functions/home-reminders/due.ts) |
| The day and words of the weekly email | `MONDAY`, `TITLE`, `weeklyEmail` in [`supabase/functions/home-reminders/weekly.ts`](../supabase/functions/home-reminders/weekly.ts) |
| From when the phones are reminded of unread messages | `UNREAD_AT` in [`supabase/functions/home-reminders/index.ts`](../supabase/functions/home-reminders/index.ts) |
| Sending an email | [`supabase/functions/home-reminders/index.ts`](../supabase/functions/home-reminders/index.ts) |
| Sending a notification to a phone | `pushTo` in [`supabase/functions/_shared/push.ts`](../supabase/functions/_shared/push.ts) |
| How long it waits when the database refuses a call | `WAITS` in [`supabase/functions/_shared/patient.ts`](../supabase/functions/_shared/patient.ts) |
| How often it looks | The schedule in Supabase, written at the end of [`supabase/schema.sql`](../supabase/schema.sql) |

### How two parts of the app talk

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    A("WorkoutSheet saves a weight") --> D("useData()")
    D --> B("Card on Diary")
    D --> C("Week")
    D --> E("Trends")
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    classDef data fill:#dbe0e4,stroke:#b9c1c8,color:#33373a,rx:12,ry:12
    class A,B,C,E screen
    class D data
```

- **They don't talk to each other.** All read the same records through `useData` in [`src/data/DataProvider.tsx`](../src/data/DataProvider.tsx). When one saves, all others show it at once.
- **To use something elsewhere,** use the same helper, such as `useWorkout`. Never keep a second copy.

---

## 8. Tests and debugging

### Which test covers what

| I changed | Test |
|---|---|
| Stool rules or its lists | [`src/day/stool/stool.test.ts`](../src/day/stool/stool.test.ts) |
| Adding or changing on Diary, the calendar | [`src/day/DayScreen.test.tsx`](../src/day/DayScreen.test.tsx) |
| Workout | [`src/day/workout/workout.test.ts`](../src/day/workout/workout.test.ts), [`src/day/workout/Workout.test.tsx`](../src/day/workout/Workout.test.tsx) |
| Meals | [`src/day/meals/meals.test.ts`](../src/day/meals/meals.test.ts), [`src/day/meals/Meals.test.tsx`](../src/day/meals/Meals.test.tsx), [`src/day/trends/meals.test.ts`](../src/day/trends/meals.test.ts) |
| Symptoms | [`src/day/symptoms/symptoms.test.ts`](../src/day/symptoms/symptoms.test.ts), [`src/day/symptoms/Symptoms.test.tsx`](../src/day/symptoms/Symptoms.test.tsx) |
| Journal and its lock | [`src/day/journal/signs.test.ts`](../src/day/journal/signs.test.ts), [`src/day/journal/journal.test.ts`](../src/day/journal/journal.test.ts), [`src/day/journal/Journal.test.tsx`](../src/day/journal/Journal.test.tsx), [`src/lib/deviceLock.test.ts`](../src/lib/deviceLock.test.ts) |
| Blood pressure | [`src/day/pressure/pressure.test.ts`](../src/day/pressure/pressure.test.ts), [`src/day/pressure/Pressure.test.tsx`](../src/day/pressure/Pressure.test.tsx) |
| Home tasks, routines, supplements | [`src/day/home/Home.test.tsx`](../src/day/home/Home.test.tsx) |
| Messages | [`src/day/messages/messages.test.tsx`](../src/day/messages/messages.test.tsx), [`src/lib/push.test.ts`](../src/lib/push.test.ts) |
| Which period is the latest | [`src/day/period/period.test.ts`](../src/day/period/period.test.ts) |
| What is kept when the phone closes the app | [`src/day/left.test.tsx`](../src/day/left.test.tsx), [`src/day/unsaved.test.tsx`](../src/day/unsaved.test.tsx) |
| Printed sheets | [`src/day/home/sheets.test.ts`](../src/day/home/sheets.test.ts) |
| Emails | [`src/day/home/reminders.test.ts`](../src/day/home/reminders.test.ts) |
| Trends | [`src/day/trends/trends.test.ts`](../src/day/trends/trends.test.ts), [`src/day/trends/routines.test.ts`](../src/day/trends/routines.test.ts), [`src/day/trends/marked.test.ts`](../src/day/trends/marked.test.ts), [`src/day/trends/supplements.test.ts`](../src/day/trends/supplements.test.ts) |
| Settings and Help | [`src/day/Settings.test.tsx`](../src/day/Settings.test.tsx) |
| Signing in | [`src/day/SignIn.test.tsx`](../src/day/SignIn.test.tsx), [`src/day/NewPassword.test.tsx`](../src/day/NewPassword.test.tsx), [`src/day/ExpiredLink.test.tsx`](../src/day/ExpiredLink.test.tsx) |
| Saving and two phones | [`src/data/saving.test.ts`](../src/data/saving.test.ts), [`src/data/server.test.ts`](../src/data/server.test.ts), [`src/data/DataProvider.test.tsx`](../src/data/DataProvider.test.tsx) |
| Colours and sizes | [`src/day/styles/styles.test.ts`](../src/day/styles/styles.test.ts) |
| A new button, header, window or list | [`src/day/reuse.test.ts`](../src/day/reuse.test.ts) |
| The demo | [`src/day/trial.test.ts`](../src/day/trial.test.ts) |
| The copy of my records | [`src/lib/exportData.test.ts`](../src/lib/exportData.test.ts) |
| Real layout, touch, Back, offline | [`e2e/day.spec.ts`](../e2e/day.spec.ts), [`e2e/site.spec.ts`](../e2e/site.spec.ts) |

### Running them

Everything that belongs to one file:

```bash
npx vitest related --run src/day/stool/stool.ts
```

All of them:

```bash
npm test
```

Spelling mistakes in the code, such as a wrong name:

```bash
npm run typecheck
```

The browser tests need a special build first: see [testing](architecture.md#testing).

### Something is wrong: where do I look?

| What I see | Look first at |
|---|---|
| "Changes are only on this phone" | The connection, then [`src/data/sync.ts`](../src/data/sync.ts) |
| "Needs your answer" | [`src/day/Problems.tsx`](../src/day/Problems.tsx). "The database didn't accept it" means a rule in [`supabase/schema.sql`](../supabase/schema.sql) |
| "Lauva can't save anything on this phone" | `openStore` in [`src/data/store.ts`](../src/data/store.ts): the browser blocks storage |
| A symptom I added in the code doesn't show | My own list wins, see [Stool](#stool) |
| My change isn't on the phone | Was it pushed, and did the checks pass? Then close and open the app once |
| No email came | [`supabase/functions/home-reminders/index.ts`](../supabase/functions/home-reminders/index.ts), and the function's log in Supabase |
| No notification came | Settings → Message notifications on that phone, then the log of `notify-message` in Supabase |
| A test says `make it a part` | I built something that is already in [`src/day/parts/`](../src/day/parts/) |
| A test says a colour or size is typed again | Use the name from [`src/day/styles/day.css`](../src/day/styles/day.css) instead |

---

## 9. Common changes, step by step

### 1. Change a colour

*Example: another colour for the main button.*

1. Open [`src/day/styles/day.css`](../src/day/styles/day.css) and find `--app: #c6cfd2`.
2. Change it.
3. Change `app` in `LOOK` in [`supabase/functions/_shared/look.ts`](../supabase/functions/_shared/look.ts) to the same.
4. Run `npx vitest run src/day/styles/styles.test.ts`.
5. Look at Diary, Trends, Home and Settings.

**Also affected:** the main button in emails, and the headers of what belongs to the whole app, such as Settings.

### 2. Change the font

1. In [`src/app/layout.tsx`](../src/app/layout.tsx), change the file in `bodyFont`, and the one for Polish and other accents in `moreLetters`. Keep both `variable` names.
2. The printed sheets and the emails have their own: see [Fonts](#fonts).
3. Check that long names still fit below the boxes, on Diary and in the windows.

### 3. Add a symptom of a stool

| For whom | Do this |
|---|---|
| Me | In the app: **Diary → Stool → Edit → Symptoms → +**. No code |
| Everyone without a list of their own | The steps below |

1. Add the word to `BUILT_IN.symptom` in [`src/day/stool/stool.ts`](../src/day/stool/stool.ts).
2. Give it an icon: a line in `WORDS` in [`src/day/stool/stoolIcons.tsx`](../src/day/stool/stoolIcons.tsx). Without one it gets the general icon.
3. If the icon is new, add it to `USED` in [`scripts/hugeicons.mjs`](../scripts/hugeicons.mjs) and run `node scripts/hugeicons.mjs`.
4. Run `npx vitest related --run src/day/stool/stool.ts`.

**To remove one:** archive it in the app. Stools that have it keep it.

### 4. Change the steps or units of an exercise

*Example: 2.5 kg at a time instead of 1.25.*

1. Open [`supabase/functions/_shared/records.ts`](../supabase/functions/_shared/records.ts) and find `UNIT`.
2. In the line `kg`, change `step: 1.25`: what one tap on − or + does, and one place on the wheel.
3. To always offer another unit, add it to `UNITS` in [`src/day/workout/workout.ts`](../src/day/workout/workout.ts) and give it a line in `UNIT`. Its short name has at most 6 letters (`LONGEST_UNIT`).
4. Run `npx vitest related --run src/day/workout/workout.ts`.

### 5. Add a section to the stool sheet

*Example: "Effort", with Low, Medium and High.*

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    A("Database<br/>column") --> B("stool.ts<br/>words") --> C("arrange.ts<br/>heading") --> D("StoolSheet.tsx<br/>boxes") --> E("StoolEdit.tsx<br/>icon") --> F("Test, docs")
    classDef db fill:#b3bec7,stroke:#93a1ac,color:#1f2b30,rx:12,ry:12
    classDef rule fill:#eedfca,stroke:#d9c09b,color:#6b5340,rx:12,ry:12
    classDef screen fill:#e3d6e0,stroke:#c9b3c4,color:#5f4358,rx:12,ry:12
    classDef step fill:#ececec,stroke:#d3d3d3,color:#374449,rx:12,ry:12
    class A db
    class B,C rule
    class D,E screen
    class F step
```

1. Add a column to `stool_logs` ([recipe 6](#6-change-the-database)).
2. In [`src/day/stool/stool.ts`](../src/day/stool/stool.ts): the column in `Stool`, the list of words, and a line in `wordsOf`.
3. In [`src/day/stool/arrange.ts`](../src/day/stool/arrange.ts): the heading in `SECTIONS`, and the list in `FIXED` if the choices are fixed.
4. In [`src/day/stool/StoolSheet.tsx`](../src/day/stool/StoolSheet.tsx): a line in `parts`, like `size`.
5. In [`src/day/stool/StoolEdit.tsx`](../src/day/stool/StoolEdit.tsx): its icon in `PICTURE`.
6. Run `npm run typecheck`. It names the places I forgot.
7. Add the column to the [data model](data-model.md).

### 6. Change the database

1. Write the change in [`supabase/schema.sql`](../supabase/schema.sql).
2. Write the SQL that makes the same change to the live database, such as `alter table public.stool_logs add column ...`. It isn't kept in the project.
3. Ask: **do old rows still make sense?** Add columns rather than changing or removing them.
4. For a new table: its rules (`enable row level security` and `create policy`), a line in `TABLES` in [`src/data/tables.ts`](../src/data/tables.ts), in `TABLES` in [`src/day/DayScreen.tsx`](../src/day/DayScreen.tsx) and in `TABLES` in [`src/lib/exportData.ts`](../src/lib/exportData.ts).
5. Run the SQL in Supabase's SQL editor.
6. Only then push the code.
7. Update the [data model](data-model.md).

> ⚠️ This touches real records and can't always be undone. Make a copy first: **Settings → Save a copy**.

### 7. Add a place to the bottom bar

1. In [`src/day/parts/Places.tsx`](../src/day/parts/Places.tsx), add its name to `Place` and a line to `PLACES`.
2. If the icon is new, add it to `USED` in [`scripts/hugeicons.mjs`](../scripts/hugeicons.mjs) and run `node scripts/hugeicons.mjs`.
3. Build the page in a folder of its own in [`src/day/`](../src/day/). [`src/day/trends/Trends.tsx`](../src/day/trends/Trends.tsx) is a good example.
4. In `Day` in [`src/day/DayScreen.tsx`](../src/day/DayScreen.tsx), show it when `place` is the new one, as is done for `trends`.
5. For an address of its own, copy [`src/app/trends/page.tsx`](../src/app/trends/page.tsx). `go` in `DayScreen.tsx` tidies the address of Trends only, so it needs the new one too.
6. Check the width of the bar on a small phone.

### 8. Add a window that slides up

1. Build it with `Sheet` from [`src/day/parts/Sheet.tsx`](../src/day/parts/Sheet.tsx). That brings the header, Done, Back and swiping.
2. Open it from the area it belongs to: `Open` and `sheets` in `useStoolDay.tsx`, `useWorkoutDay.tsx` or `useHomeDay.tsx`. Only a window of the whole app goes into `DayScreen.tsx`.
3. Add it to the test "every header looks the same" in [`e2e/day.spec.ts`](../e2e/day.spec.ts).

### 9. Add something new to track

*Example: sleep. Workout is the best one to copy.*

| Step | What | Where |
|---|---|---|
| 1 | Decide what one record is: one per night, with which values | On paper, before any code |
| 2 | The table, its rules and its lists | [Recipe 6](#6-change-the-database) |
| 3 | Its rules and calculations | `src/day/sleep/sleep.ts`, a new file |
| 4 | Its card, boxes in the week and windows | A new `useSleepDay`, like [`src/day/workout/useWorkoutDay.tsx`](../src/day/workout/useWorkoutDay.tsx) |
| 5 | Its name, icon and place on Diary | `Area` and `AREAS` in [`src/day/areas.tsx`](../src/day/areas.tsx) |
| 6 | Putting it on Diary | `areas` in `Day` in [`src/day/DayScreen.tsx`](../src/day/DayScreen.tsx), and beside it `folds` for its dates and `things` for its calendar |
| 7 | Its colour | `.c-sleep` beside `.c-workout`, and in the two lines that mix `--band` and `--field`, in [`src/day/styles/day.css`](../src/day/styles/day.css) |
| 8 | Its card on Trends | [`src/day/trends/Trends.tsx`](../src/day/trends/Trends.tsx) |
| 9 | Its words when two phones clash | `toneOf`, `titleOf`, `useFactsOf`, `sidesOf` in [`src/day/Problems.tsx`](../src/day/Problems.tsx) |
| 10 | Counting for the weekly email | `HIDEABLE` in [`weekly.ts`](../supabase/functions/home-reminders/weekly.ts), `resultsOf` in [`index.ts`](../supabase/functions/home-reminders/index.ts), `AREAS` in [`look.ts`](../supabase/functions/_shared/look.ts) |
| 11 | Sample records for the demo | `sample` in [`src/day/trial.ts`](../src/day/trial.ts) |
| 12 | Tests and docs | A test beside `sleep.ts`, the [data model](data-model.md), this guide |

Settings → Areas shows it by itself, because it reads `AREAS`.

### 10. Change words on the screen

1. Search the project for the exact words.
2. Change them in the file in [`src/day/`](../src/day/).
3. Search again in the tests, which look for the same words, and change them too.

⚠️ **Not for words that are stored,** such as symptoms, colours, paper and amounts. For those use `SHOWN` in [`src/day/stool/stool.ts`](../src/day/stool/stool.ts), which changes what is shown and leaves records alone.

---

## 10. Dependencies and risks

### How careful?

| | Files | Why |
|---|---|---|
| 🟢 **Go ahead** | [`src/day/Help.tsx`](../src/day/Help.tsx), [`src/day/trial.ts`](../src/day/trial.ts), icons, words on the screen | Nothing else depends on them |
| 🟡 **Look around after** | [`src/day/styles/day.css`](../src/day/styles/day.css), [`src/day/parts/`](../src/day/parts/), [`src/day/areas.tsx`](../src/day/areas.tsx), [`src/day/time.ts`](../src/day/time.ts) | Used on every screen |
| 🟠 **Test well** | [`src/day/stool/stool.ts`](../src/day/stool/stool.ts), [`src/day/workout/workout.ts`](../src/day/workout/workout.ts), [`src/day/home/home.ts`](../src/day/home/home.ts), [`src/day/trends/`](../src/day/trends/) | They give records their meaning |
| 🔴 **Not without understanding it** | [`src/data/`](../src/data/), [`supabase/`](../supabase/), [`src/lib/supabase/`](../src/lib/supabase/), [`public/sw.js`](../public/sw.js), `next.config.ts`, [`.github/workflows/`](../.github/workflows/) | Records, sign-in, or whether the app opens at all |

### If I change this, that changes too

| File | Reaches |
|---|---|
| [`src/day/stool/stool.ts`](../src/day/stool/stool.ts) | The stool sheet, the week, the calendar, Trends, clashes |
| [`src/day/workout/workout.ts`](../src/day/workout/workout.ts) | The card, its windows, the week, Trends, clashes |
| [`src/day/time.ts`](../src/day/time.ts) | Almost every screen. `DAY_STARTS` moves the day of new records only: stored ones keep their date |
| [`supabase/functions/_shared/homeDue.ts`](../supabase/functions/_shared/homeDue.ts), [`supabase/functions/_shared/days.ts`](../supabase/functions/_shared/days.ts), [`supabase/functions/_shared/records.ts`](../supabase/functions/_shared/records.ts) | The app **and** the emails |
| [`src/day/parts/Sheet.tsx`](../src/day/parts/Sheet.tsx) | Every window |
| [`src/day/parts/preferences.ts`](../src/day/parts/preferences.ts) | Every arrangement, name and hidden area |
| [`src/data/tables.ts`](../src/data/tables.ts) | All saving |

### The same value in more than one place

Change all of them together:

| What | Places | Caught by a test? |
|---|---|---|
| Colours and text sizes of emails | [`src/day/styles/day.css`](../src/day/styles/day.css), [`supabase/functions/_shared/look.ts`](../supabase/functions/_shared/look.ts) | Yes |
| The cool grey behind everything | `--sky` in [`src/day/styles/day.css`](../src/day/styles/day.css), `themeColor` in [`src/app/layout.tsx`](../src/app/layout.tsx), two colours in [`public/manifest.webmanifest`](../public/manifest.webmanifest) | No |
| Sizes of a stool | `SIZES` in [`src/day/stool/stool.ts`](../src/day/stool/stool.ts), `check` in [`supabase/schema.sql`](../supabase/schema.sql) | No, the database refuses the record |
| Which kinds of words there are | `Kind` in [`src/day/stool/stool.ts`](../src/day/stool/stool.ts), `check` of `stool_options` in [`supabase/schema.sql`](../supabase/schema.sql) | No, as above |
| The list of tables | [`src/data/tables.ts`](../src/data/tables.ts), [`src/day/DayScreen.tsx`](../src/day/DayScreen.tsx), [`src/lib/exportData.ts`](../src/lib/exportData.ts), [`supabase/schema.sql`](../supabase/schema.sql) | Only the copy of my records |
| The areas | [`src/day/areas.tsx`](../src/day/areas.tsx), `HIDEABLE` in [`supabase/functions/home-reminders/weekly.ts`](../supabase/functions/home-reminders/weekly.ts), `AREAS` in [`supabase/functions/_shared/look.ts`](../supabase/functions/_shared/look.ts) | Only the colours |
| Types of messages, and reactions | `KINDS`, `FACES` in [`src/day/messages/messages.ts`](../src/day/messages/messages.ts), `check` of `notes` in [`supabase/schema.sql`](../supabase/schema.sql) | No, the database refuses the record |
| How often a task can come, and at most 15 times | `REPEATS` in [`supabase/functions/_shared/homeDue.ts`](../supabase/functions/_shared/homeDue.ts), `MOST_TIMES` in [`src/day/home/home.ts`](../src/day/home/home.ts), `check` of `home_tasks` in [`supabase/schema.sql`](../supabase/schema.sql) | No, as above |
| Colours and sizes on paper | [`src/day/home/sheetsPdf.ts`](../src/day/home/sheetsPdf.ts), on purpose apart from the app | – |

### Keep these as they are

- **`/log`,** because an icon on a phone may still open it.
- **The name `weight_kg`,** although it also holds minutes.
- **Tables the app doesn't show.**
- **The checks before publishing** in [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) and [`.github/workflows/deploy-functions.yml`](../.github/workflows/deploy-functions.yml).
- **`CONTENT_SECURITY_POLICY` in [`src/app/layout.tsx`](../src/app/layout.tsx).** It lists who the app may talk to. A new outside service doesn't work until it is added there.

---

## 11. Development workflow

```mermaid
%%{init: {"theme": "base", "themeVariables": {"lineColor": "#8f9b9f", "edgeLabelBackground": "#ffffff", "primaryTextColor": "#374449", "fontSize": "15px"}, "flowchart": {"curve": "basis", "padding": 14, "nodeSpacing": 28, "rankSpacing": 42}}}%%
flowchart LR
    F("Find the file<br/>here") --> C("Change it") --> T("Try it") --> K("Check it") --> S("Commit") --> P("Push")
    P --> L("Live at lauva.pl<br/>if all checks pass")
    classDef step fill:#ececec,stroke:#d3d3d3,color:#374449,rx:12,ry:12
    classDef live fill:#3a6456,stroke:#3a6456,color:#ffffff,rx:12,ry:12
    class F,C,T,K,S,P step
    class L live
```

### 1. Try

```bash
npm run dev
```

| Address | Shows |
|---|---|
| [localhost:3000/demo](http://localhost:3000/demo) | Always sample records. **Best for trying things** |
| [localhost:3000](http://localhost:3000) | Sample records, or the real sign-in if `.env.local` names a Supabase project. ⚠️ Then changes are made to real records |

Look at it as narrow as a phone: 375 pixels.

### 2. Check

| I changed | Enough |
|---|---|
| Words, colours, one screen | Tests of that file and `npm run typecheck` |
| Something in [`src/day/parts/`](../src/day/parts/) or [`src/data/`](../src/data/) | `npm test`, `npm run lint` and `npm run typecheck` |
| Addresses, settings of the build | Also `npm run build` and the browser tests |
| Only docs | Nothing |

### 3. Update the docs

| If this changed | Update |
|---|---|
| What the app does | `README.md` |
| Where something lives | This guide |
| A table or column | [`docs/data-model.md`](data-model.md) |
| How saving, emails or publishing work | [`docs/architecture.md`](architecture.md) |
| A colour, size or icon rule | [`docs/design-system.md`](design-system.md) |
| The picture of all colours | [`docs/palette.md`](palette.md), drawn by [`scripts/palette.mjs`](../scripts/palette.mjs) |

### 4. Publish

| What I push to `main` | What happens |
|---|---|
| Anything | All checks run, and only if they pass is it live at lauva.pl |
| Something in [`supabase/functions/`](../supabase/functions/) | The emails and notifications are updated as well, also only if all checks pass |
| Something in [`supabase/schema.sql`](../supabase/schema.sql) | **Nothing.** I run the SQL myself, before pushing |

---

## Review log

This guide is compared with the code every Monday.

| Date | What changed |
|---|---|
| 26 December 2026 | First version |
| 31 December 2026 | Added graph colours, the period card, notifications and more tests and database checks. Corrected how a new area gets its colour |
| 2 January 2027 | Added the icons of food, and the newer areas where a shared part or a table is used. Corrected the names for printed pages and for the last 7 days of Trends |
