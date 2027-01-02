# Design system

How Lauva looks. Every rule is in `src/day/styles/`: the shared values and basics in `day.css`, then one file for each area, listed in `index.css`. The pieces the screens are made of are listed under [Shared parts](architecture.md#shared-parts).

- [Shared values](#shared-values)
- [Layout](#layout)
- [Text](#text)
- [Colour](#colour)
- [Charts](#charts)
- [Depth](#depth)
- [What can be tapped](#what-can-be-tapped)
- [Warnings](#warnings)
- [Icons](#icons)
- [What the tests guard](#what-the-tests-guard)
- [Assets](#assets)

## Shared values

| Token | For |
|---|---|
| `--s` · `--k` | A kind's colour, its icons. Set once per kind, such as `.c-stool` |
| `--m` | What is chosen: a stronger shade of the section. A type of stool has one of its own, and a person keeps their own colour |
| `--c` | The colour of a band below the types |
| `--gain` | The line of a graph and what is filled below it. Each area has its own, a stronger tone of its header |
| `--bar-soft` | The bars of a graph: `--gain`, much paler, because a bar has far more colour than a line |
| `--ink` · `--ink2` | Text, quieter text |
| `--sky` | The light cool grey the whole app stands on, the sign-in too |
| `--shadow` · `--above` · `--lifted` | A card and a button, the bar at the bottom, and what is held or stands out |
| `--card` · `--line` · `--grid` | Surfaces and dividers |
| `--field` | Every box to tap or type in and the tile behind an icon. In a section it is that section's colour, a little lighter. Elsewhere, as in Settings and the empty days of the calendar, it is `--sky` |
| `--tap` · `--bad` | Something to tap, something wrong |
| `--low`, `--high` | A blood pressure reading that is low, in blue, or high, in red, in the week and in the calendar. A normal one is grey |
| `--now` | Today, in the week and in the calendar, and what is late: red. In the week a little darker on the colour of the day chosen |
| `--more`, `--less` | The arrow beside a weight: green up, clay down |
| `--side` · `--flush` | The margin at both sides, and where the tap area of an icon ends to keep it |
| `--note` | Every box to write in, a note or a message: one light grey, in no colour of an area |
| `--box` | 44px: how high every row, field, button, heading and top of a window is, and the least there is to tap |
| `--top` | What the phone keeps for itself at the top of the screen. In the installed iPhone app 24px more, because iOS blurs the first 35px of the page |
| `--below-top` | Where the name of the app ends, and the highest a sheet gets |
| `--bar` | 52px: the bar at the bottom of the screen |
| `--foot` | The room below that bar and below a sheet: on an iPhone 18px, just clear of the phone's own bar, and nothing elsewhere |
| `--tile` · `--icon` | An icon's tile, an icon |
| `--letters` | The one font of the app, Inter. Its files are in `src/app/`, so nothing is fetched to build or show it |
| `--gap` · `--between` | The space between things, and between boxes in a row |
| `--round` · `--round-card` · `--round-small` · `--round-mark` | The corners of a control, of a card, of a part of the week and of a small mark |
| `--stool` · `--date` | In the week, how wide a stool is and how tall a date, which grows with the text. It also takes the tap just below it, up to 44px |
| `--tiny` … `--page` | The six text sizes, which follow the iPhone's own text size setting |

## Layout

| What | Rule |
|---|---|
| Margin at both sides | `--side` (16px) everywhere. An icon ends there itself, not the larger area around it that takes the tap |
| Boxes to choose from | In every form as low as the icon of a row (32px), seven to a line and with a tick once chosen. Numbers and days fill the row, right below the types, and icons are square. The space around a box takes the tap, 44px high. Only the types of a stool are larger, a seventh of the row wide and 44px high. The rules are in `boxes.css` and `stool.css`. Words and numbers are as dark as the other answers, on a pale box once chosen and on a nearly white one before |
| Boxes or rows | What has a name is in rows, on a card and in a window alike (`Things`): the icon, the name and, once chosen, a tick. In a window two stand in a line (`beside`), and one with large text. What says all by itself, a number, a day or an icon to pick, is in boxes beside each other (`Boxes`) |
| Days in rows | "2d" at the margin, small and grey, never in a box. Once late it is red (`--now`) with the icon of a warning before it. A tap turns it into the date, "26 Dec", in every row of the card, and back. A task once done has the hour it was marked before it. What was done today says "Today", and on an earlier day that is open its date |
| Weights in rows | As large as the name, at the margin, with a small arrow before it when it changed: up in green (`--more`), down in clay (`--less`), never in the red of what is late. |
| A slider | For a scale from low to high, at the right of its row, so three questions take three rows. A bar in five parts, filled up to the answer with its number in the last, in the same shade as the box of that day in the week. Before an answer every part is pale and there is no number. The whole height of the row takes the tap or the drag |
| A box with a number | In the week and in the calendar its colour is darker the higher the number, in five steps (`shade.ts`): a mood of 5 darker than one of 2, and a weight among all those of its own exercise. The palest still stands out on the column of the day chosen. Stool and Blood pressure have colours of their own, which say what kind it is |
| White around boxes | The same above a group and below it. `Boxes` sets it for every group |
| Bands | 8px from boxes, and right against rows, which have their white inside, 8px above and below, in Trends as in every list. A closed one stands against the next, with a line between them. One rule in `windows.css` sets it for every sheet |
| Rows | The same on a card, in a window and in Trends: the name in `--text`, what is said about it in `--label`, and icons of 16px at the right. The line between two begins where the names do and ends at the margin, also in a form. One rule in `lists.css` sets it. One that opens has an arrow at the right that turns. In a list to edit the arrow stands right before the icon that archives. One with a note under its name has 8px above and below |
| Dates and boxes in a card | The dates of Stool, Feelings, Journal, Blood pressure, Workout, Meals and Supplements stand in a band in the colour of a heading, right below the header. The chosen one has the colour of the header behind it, and its column below is pale grey, up to the edge of the card, so the boxes stand out. One box to a line, as wide as its day. The period is a line right below the band. What has a name, such as an exercise, a meal or a supplement, keeps its line on every day, and a day without it has an empty place there |
| Two versions of a record | Beside each other, only what differs, each right above its own button. The older one stands at the left, with its date and time |
| Bar of a sheet | Icons at the left, Done at the right, and 8px more above them for the handle |
| Period, month or the day at the top | Always words with the arrows of a menu: dark slate, or in the colour of the header when it stands in one, as Done does |
| On or off | A switch at the right of its row, never a menu of two |
| Height | A long sheet ends right below the name of the app (`--below-top`), never through it. It is only as high as what is in it, so there is never white below its last row. While icons are searched it keeps its height, so the field stays where it is. The boxes of the calendar are the same in every month, and it is as high as the weeks of that month |
| Where a sheet stands | Every one is a card with 8px around it, also a long one such as Stool, and on an iPhone clear of the phone's own bar. Behind one that reaches the bottom, the bar there has the colour of the page, so nothing of it shows around the corners. One that opens lower than half the screen stands 30% of the screen above the bottom, so its buttons are where the thumb is. It grows upwards, so nothing moves under the finger |
| Writing in the journal | The text looks as it does to read, in the light grey of every note. Its buttons stand in one row at the bottom of the sheet, right above the keyboard, and the one that applies has the colour of a heading behind it |
| End of a sheet | Right below its last row, or 8px below its last box. On an iPhone there is only the room its own bar needs, `--foot`. One rule for every sheet, `.body` in `windows.css` |
| End of a card | Right below its last row, so the white below it is that above it, or 6px below anything else. One rule for every card, in `lists.css` |

## Text

The larger the text, the earlier it is read. Each size is one step of a screen, and the same kind of information has the same size everywhere:

| Step | Size | What it is | Such as |
|---|---|---|---|
| 1. The only message | `--page`, 24px | The title of a page with nothing else on it | A page that doesn't exist |
| 2. What is it, and the answer | `--lead`, 18px | The title of a card, a sheet or a window, and the one thing to know in a part of Trends. Also the wheels. 17px on a phone narrower than 375px | Stool. "47% normal", "77.5 kg" |
| 3. What I read and tap | `--text`, 15px | Names, also in every row, and the answer at the right of a name, fields and their answers, also a day or number to choose in a box, buttons | Bench Press, "42.5 kg", Dinner by 21:00, Save |
| 4. One of many | `--item`, 13px | Headings of sections and the word beside one, the day or the period at the top. Always smaller than the names below them | Symptoms, "All 6", 6 months, the numbers of the dates |
| 5. What is said about it | `--label`, 12px | Counts, dates, how long ago, units and notes, mostly in grey, also beside a heading. The number under a type of stool, the words of a graph and of the bar at the bottom | "53 of 94 stools", "Jun – Dec", kg |
| 6. The smallest | `--tiny`, 11px | What fills a small box, where words look larger than beside it | "D" |

- **The week strip** has its times and weights in 10px, so that "14:05" fits in its box. It is the only text below 11px.
- **At the right of a name** the answer is `Value` in `parts/Row.tsx`, as large as the name and in the colour of its area. What is only said about it is small and grey: in "8 of 94 stools" only the 8 is large. No screen gives them a size of its own.
- **A note** beside an answer goes below it as a whole when there is no room.
- **Rank** comes from place and colour, then size. Nothing is bold.
- **A form** has one size, `--text`, for what it asks and for every answer: typed, chosen from a menu or in a box. Its title is always larger and its headings always smaller. `FieldZoom.tsx` keeps an iPhone from zooming in on a field, so no field needs a size of its own.
- **Smaller text on the phone** makes all sizes smaller together, and none goes below 11px. A heading stays between the names and the small grey text.
- **What a password manager fills in** looks the same as what is typed, without the yellow or blue of the browser.
- **One font.** Inter in regular weight, on every device, so everything fits the same way everywhere. The letters of the logo are only for the logo. `reuse.test.ts` fails on a second font or anything bold.
- **Larger text on the phone:** what stands at the right of a row goes below its name, so no word is split. A long title of a sheet takes two lines rather than touch the words beside it. Text in the week strip and in a box to choose from stops growing where it would no longer fit.
- **The narrowest phones** (350px and less): beside four icons the title of a card has no icon of its own, and two lines where it needs them.
- **Long names** break between their words, "Tidy the / living room". Only one of 12 letters or more may get a hyphen, where the phone knows the language. One saved longer than its lines ends in "…" and is whole everywhere else.

| Date | Such as |
|---|---|
| Day | "24 Dec" |
| Day with its weekday | "Sat 12 Dec". In full, "Thursday 24 Dec", as the name of a record |
| Day whose year isn't plain | "30 Apr 26", seen in January 2027. One of this year or of the eight months before has no year: "26 Jun" (`clearYear`) |
| Month by itself, in a menu | "Dec", or "Apr 26" when its year isn't plain (`menuMonth`) |
| Month on a sheet or in a graph | "Dec 26": a year is always its last two numbers |
| A period in Trends | "Jun – Dec" when it is longer than three months, "30 Nov – 27 Dec" when it is shorter. With the year when that isn't plain: "Jan – Dec 26" |

Below a graph every month is named, also the one the period begins in and the one of today: "Jul" for up to eight months, "J" for up to a year and a half. Over longer times only some, with the year in place of January. Weeks have a date below as many as have room.

The month is always short and the year its last two numbers (`time.ts`), also on the printed sheets and in the emails.

While a record of an earlier day is added or changed, its day stands beside the time of a stool, "Wed 23 Dec, 09:20", and beside the unit of a workout (`earlierDay`).

## Colour

Every colour with its name and code is on the [palette](palette.md).

- Every box has the colour of its section, and a chosen one that of the header with a small tick on its corner, in the same place as in a row, so the words on it stay easy to read. Nothing chosen gets an outline.
- In a row the tile is nearly white until it is done. Then it is a little darker with one small tick on its corner, and there is no other tick at the right.
- The seven stool types have only the icon in the box, with the number below it and Hard, Normal and Loose above. Each box has the colour of its kind, and once one is chosen the others are paler.
- What belongs to the whole app, such as Settings, has a header in the light blue-grey of the app (`--app`), never the grey of the page.
- The initial is dark on a white circle at the top of a page, and on that blue-grey in its row in Settings.
- In the calendar the month is chosen at the left of the header, or with a swipe sideways over the days, the weekdays are its last line, without a divider, the legend stands together in the middle below the days, and what was recorded stands below its date: a box in the colour of its stool with its icon and hour, and the period as a line above it. A day without a record has a grey box and a day to come a paler one. A place without a day has nothing, and there are no lines. Today is white on red, and no other day is marked. The header has the colour of the card it was opened from.
- What was done in a day stands in the calendar as small squares of the same size, two in a row from the top left, in the colour of the card or of the stool. Several blood pressures stand in one box, each on a line with its numbers. Two fill it, and with more it grows, so all can be read. Every box is as high as the fullest day needs, so a tap in the legend moves nothing.
- The day chosen in the week is one shape with round corners, from its date down to its last box: the date in the colour of the header, the rest paler.
- The legend of the calendar filters: tap one or several to see only those. With none chosen all show. The names of the others stay as easy to read, and only their colours fade.
- On Home a day of the calendar is split between the two people, each with how many tasks they did, and pale for whoever did less. A day of one person is whole.
- What two people did has two soft colours, a light blue and the deeper green of the header of Our home, with the dark grey of the text on them. What both did is a half for each, with a thin white line between. Where it is counted, each half has the number of that person, and is pale for whoever did less (`Split`), on paper as in the calendar. On paper the boxes are lower, so that an opened month needs little scrolling.
- In a conversation only the bubbles have a colour, that of who wrote, and so does the circle behind a reaction. What is typed in is plain light grey. What wasn't read has a strong icon, a dark last line and a small "New" box (`NewTag`).

## Charts

| What | Rule |
|---|---|
| Graph | A line with both axes: numbers at the right, days, weeks or months below. The dashed line is the trend over the period, drawn only when there is one |
| Kinds beside the time before | Two split bars as one drawing, with a pale band from each kind to the same one below. What the colours mean stands above, from margin to margin, with the types of each |
| Kinds over time | One bar for each week or month with the kinds on top of each other, normal at the bottom. For up to 2 weeks a line through every stool on its type. The chosen bar is stronger, and the row above opens its records |
| Out of all | A thin bar on a pale one, with "8 of 90 stools" at the right |
| Several graphs of one thing | Each below the other under its own heading band, such as Time below the distance of an exercise. Only the first has the period beside its number |
| Glance | A small line in the row of an exercise, filled down to its lowest. The row opens the large graph. It needs two weeks with a record |
| Marks of days | On which days something was recorded, in a time of up to 5 weeks: one box for each day, strong or pale, with a little room between the weeks. Mondays and Today stand below |
| Columns | How many in each week or month. One without a record has only a thin line. Up to 7 have their number above. They are up to 30px wide and stand on a line. Days of a week are drawn out of 7, each on a paler column as high as all 7, so every routine has the same scale and what is missing shows too. In a row they are small, with the dashed trend over them when there is one, and the months stand once, below the last row |
| Weekdays | One line for each routine and a box for each day: the more of the recorded weeks, the more colour |
| Shares | A bar split in the colours of its parts, with 2px of white between them, with the number inside where it fits. In an opened number of Feelings, one that doesn't fit stands beside the total: "1 low · 21 days" |
| Value above a graph | `--lead`, in the colour of the card, with its time in grey beside it |
| Below a graph | At most a few words, one thing at the left and one at the right. Never a sentence that explains what is seen |
| Legend | Above a graph, from margin to margin, each name beside its colour. A tap shows only that and its share |
| All of a long list | The first 5, and "All 12" at the right of the heading, where "All" stands beside Icon. Then "Fewer" in the same place |
| Change | The number now at the right, and below the name what it was: "up from 40 kg". In a row the months of the graph say since when. What opens has the date, "up from 40 kg since 29 Jun", the first week with a record in it. A change that ended over four weeks ago has both dates everywhere: "up from 40 kg, 13 Jul – 30 Aug" |

## Depth

| Layer | Look |
|---|---|
| Page | `--sky`, plain |
| Top of a page | Right on the page, without a card: "lauva" in the letters of the logo, the day or the period, and the initial. The bar at the bottom says which place it is. |
| Card | White, with a fine edge and a soft shadow below it. On the sign-in it has the lighter shadow of the button |
| Header of a card, a sheet or a window | One flat colour: that of its area, a little greyed and a step stronger than the headings inside, with a fine line where it ends |
| Heading of a section | One flat tone of its area, much paler than the header and nearly grey, so that the answers stand out more. A fine line from side to side says where each begins |
| Smaller heading inside a section | A band as high as the one above it, with the same text size and paler, with its name in line with the names below it, such as Kitchen inside Daily |
| Bar at the bottom | White, with the same soft shadow above it. On an iPhone the icons stand 4px lower, clear of its upper edge |
| Boxes inside a card | Flat, in the colour of the section |

## What can be tapped

Everything to tap is at least 44px high. Only a box in the week strip is less, 42px. How a button looks says what it does, and the same thing looks the same on every screen:

| What it does | How it looks | Such as |
|---|---|---|
| The main action of a screen | Box in the light blue-grey of the app | Sign in, Try again, Back to Lauva |
| Answers a question, and something is lost | Red box | Delete, Discard, Sign out |
| Answers a question, and nothing is lost | Pale grey box for the way out or two equal answers, the blue-grey of the app (`--app`) for what was asked | Cancel, Keep editing, Keep old, Keep new. Archive is blue-grey |
| Ends or leaves a sheet | Word in its header | Done, Save, Cancel |
| Shows more, or goes elsewhere | Word, in red when it leaves the account | All 12, Forgot password?, Try the demo, Sign out |
| Adds something | A plus: in a header, at the end of a row, or in a tile before the name in an empty card | Add your exercises |
| Does something to what is on screen | Its own icon | Back, sort, edit, move, archive, delete, print |
| Opens a thing of its own | Row with an arrow to the right | Help, an exercise in Trends |
| Opens and closes what is below it | Heading with an arrow up or down | Symptoms, Weekly |
| Chooses one of several | The value with two small arrows | Today, 6 months |
| Goes to the one before or after | A swipe sideways, without arrows for it | The week, the month in the calendar |
| Turns something on or off | Switch | Show home dates, Areas |
| Records something | Box, or the tile of a row, in the colour of its area, stronger once chosen | A type of stool, a routine |

- `Press` and `Word` in `parts/Button.tsx` make every box and word of an action. `ShowAll` is the word on the heading of a long list, `Act` the icon at the end of a row, and `AddRow` in `parts/Row.tsx` the plus of an empty card.
- Adding and changing anything on a list looks the same everywhere: a sheet with Cancel at the left, or Back and the bin, and Save at the right.
- A small window only asks a question. It ends in two boxes of the same size: the way out at the left, pale grey (Cancel, Keep editing), and what it is for at the right, blue-grey, or red when something is lost.
- A menu is always a `select`, which opens the phone's own. With a dark iPhone, iOS would show a black box in its place while it opens: one rule for every `select` in `day.css` (`day-unseen`) prevents that.
- Every box has the same soft shadow as a card, whatever its colour and wherever it stands. What is tapped to record, such as the types of a stool, is flat.
- A colour never makes another kind. The main box has the light blue-grey of the app. Red loses something or leaves. The other answer is grey, the same in every area.
- The icon before the name of a card stands right on the colour of the header, at the margin, without a tile behind it.
- On the header of a card its trends are always the last icon at the right, with Edit before it.
- On the coloured header of a card or a sheet, and on the heading of a section, words and icons have its dark colour.
- Icons on a heading, such as the pencil and sort, are equally large and as far from each other as from its arrow. In Edit the arrow and the archive of every row stand right below them.
- The arrow of a heading takes the tap up to the edge of the screen. The area of a word or an icon beside it, such as sort, ends before that, so that neither is tapped by mistake.

## Warnings

- Every warning is the same `Hint`: a circle with an exclamation mark and one short, plain line in red, right beside what it is about.
- It says what is happening and, if it helps, what to do. No "Oops" and no blame.

## Icons

An icon is 20px and an outline, and 24px in the tile of what is recorded on a card. The three places at the bottom are 24px, and only the dark slate of its lines and its word shows which one you are in.

| For | Comes from |
|---|---|
| Almost everything, the lifts included | [Hugeicons](https://hugeicons.com), stroke rounded: soft corners, no fills. `scripts/hugeicons.mjs` has the list and writes `src/day/parts/hugeicons.ts` |
| The heading of stool | A swirl whose outline comes from [Tabler](https://tabler.io/icons) (`StoolIcon`) |
| The house of Home, in the app and in emails | [Hugeicons](https://hugeicons.com), `home-07` (`parts/house.ts`) |
| The feather of Diary | Hugeicons, `quill-write-01` (`parts/feather.ts`), drawn as the house is |
| A symptom | [UIX Icons](https://github.com/mdrakibshekh/uix-icons), which has one for what each shows, such as a headache or back pain. `scripts/pictures.mjs` has the list and writes `src/day/symptoms/symptomPictures.ts`, and `SymptomIcon.tsx` finds it by the words in the name |
| An ingredient or a meal | Hugeicons. `scripts/pictures.mjs` has the list and writes `src/day/meals/foodPictures.ts`, and `FoodIcon.tsx` finds it by the words in the name, or else in the name of its group |
| The seven stool types, some symptoms of a stool, such as cramps and mucus | Our own drawings (`stoolIcons.tsx`) |
| An exercise without an icon of its own | The one for its movement, such as a walk, else a dumbbell (`ExerciseIcon.tsx`) |
| Tasks and routines | [Lucide](https://lucide.dev) (`parts/pictures.tsx`), on the screen and on the printed sheets |
| What Lucide has no clear picture of, such as a tongue, a vacuum cleaner and a dishwasher | Hugeicons, Tabler and [Lucide Lab](https://github.com/lucide-icons/lucide-lab). `scripts/pictures.mjs` has the list and writes `src/day/parts/morePictures.ts` |
| The two people | No icon: a colour each, and their initial in the header of Our home, where one chooses who did it |
| Reactions to a message | The coloured emojis of the phone itself (`FACES` in `messages.ts`) |

- Only what no icon set shows clearly is drawn by hand. A drawing is approved before it goes in, and its lines are as thick as those of the icons, 1.25px at any size (`Drawing`).
- Icons are never black, bold or square: soft slate (`--k`), thin lines and round corners.
- More of something is shown with more of a pale tint, as on the paper, because a dark, filled icon stands out from the rest.

## What the tests guard

- `styles.test.ts` fails when one of the values above is typed a second time.
- [`reuse.test.ts`](architecture.md#shared-parts) fails when a header, a panel, a list or a button is made in another way.
- A new card gets its colours by adding one `.c-<name>` rule.

## Assets

- `docs/images/logo.webp` is the logo as designed. `node scripts/icons.mjs` makes everything else from it: `public/logo.webp` (see-through, for use on a screen), `public/icons/`, `public/apple-touch-icon.png` and `src/app/icon.png`. Never edit those by hand
- `public/icons/badge-96.png` is the small white shape Android shows for a notification. The script doesn't make it
- **The logo's colours** are misty green, blue, sand and mauve, with the deep rose of the period in the large dot
- `docs/images/palette.svg` is the [palette](palette.md), drawn from `day.css` by `node scripts/palette.mjs`. Run it after changing a colour or the logo
- Under the logo, and at the top of every page, the name is `<Name />`: "lauva" in small letters, Montserrat Alternates extra light, in `--name`, the dark slate of the text. `node scripts/name.mjs` writes its shape. In a sentence it is plain "Lauva".
- **An email** is a copy of the app in design, from `emailPage` in `supabase/functions/_shared/look.ts`, because an email app can't read the app's styles:
  - **Top:** "lauva" in its own lettering, and at the right the day or the days it is about, as at the top of the app. Below it, "Your week is ready" in the weekly one.
  - **Middle:** a card for each area, always open, with the header and icon it has in the app. In it are lines with a line between them, or a bar of parts with their names below. Feelings has headings as in the app, and one bar for each slider. Then the main button and why the email came.
  - **Page:** always white, also in dark mode. Below its header a card is a very light tint of its area: white would blend with the page, and more colour with the bars. Some email apps, such as Gmail, can darken it themselves.
  - **Side:** everything stands on the left, also in a wide window. Only the word on the button is in its middle, as in the app.
  - **Letters and sizes:** Inter, in three sizes of the app: header, text and note. A test fails when a colour or size differs from the app's.
  - **Pictures:** `public/icons/email-*`, made by `scripts/icons.mjs`. Email apps keep a picture by its name, so a changed one gets a new name.
  - **Limits:** some email apps, such as Gmail, use the device's own letters. Outlook on Windows gets a fixed width and Arial, and shows square corners.
- The logo stands on the page itself, without a tile behind it. Only app icons are white behind it, because phones need a full square
