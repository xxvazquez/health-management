# Design system

Every rule is in `src/day/styles/`: the shared values and basics in `day.css`, then one file for each area. A new area gets a file of its own, listed in `index.css`. The pieces the screens are made of are listed under [Shared parts](architecture.md#shared-parts).

| Token | For |
|---|---|
| `--s` · `--k` | A kind's header and what is chosen, its icons. Set once per kind, such as `.c-stool` |
| `--m` | A chosen type of stool: hard, usual or loose. Nothing else has a colour of its own when chosen |
| `--c` | The colour of a band below the types |
| `--ink` · `--ink2` | Text, quieter text |
| `--sky` | The neutral grey the whole app stands on, the sign-in included, so that only the records have colour |
| `--card` · `--line` · `--grid` | Surfaces and dividers |
| `--field` | Every box to tap or type in, the days of the calendar and the tile behind an icon. The same colour as `--sky` |
| `--tap` · `--bad` | Something to tap, something wrong |
| `--side` · `--flush` | The margin at both sides, and where the tap area of an icon ends to keep it |
| `--box` | 44px: how high every row, field, button, heading and top of a window is, and the least there is to tap |
| `--top` | What the phone keeps for itself at the top of the screen. In the installed iPhone app 24px more, because iOS blurs the first 35px of the page |
| `--bar` | 52px: the bar at the bottom of the screen |
| `--tile` · `--icon` | An icon's tile, an icon |
| `--titles` · `--reading` | The letters of titles, and of everything else |
| `--gap` · `--between` | The space between things, and between boxes in a row |
| `--round` · `--round-card` · `--round-small` · `--round-mark` | The corners of a control, of a card, of a part of the week and of a small mark |
| `--stool` · `--date` | In the week, how wide a stool is and how tall a date |
| `--tiny` … `--page` | The six text sizes, which follow the iPhone's own text size setting |

- The margin at both sides is `--side` (16px) everywhere. An icon ends there itself, not the larger area around it that takes the tap.
- Every group of choices begins and ends on those margins: boxes share the width of the row, they never float in it.
- The white above a group of boxes and below it, or below its words, looks the same. `Boxes` sets it for every group.
- A band stands 8px from boxes, and right against rows, which have their white inside. One rule in `windows.css` sets it for every sheet. A closed one stands against the next, with a line between them.
- None of these values is typed a second time: `styles.test.ts` fails if one is.
- Headers, panels and lists are never made a second time either: [`reuse.test.ts`](architecture.md#shared-parts) fails if one is.
- A new card gets its colours by adding one `.c-<name>` rule.
- Dates are written in three ways, always with the short month: "24 Dec", "Thursday 24 Dec" and "Dec 2026" (`time.ts`). A date that stands alone below a box has two letters for the weekday, "Tu 22 Dec", so that Tuesday and Thursday differ.
- Rank comes from place and colour before size: `--page` for the title of the page, `--title` for a card or window, `--text` for everything to read or tap (headings of sections, months, names), and `--label` in grey for what is said about it (a count, a time, a date). `--tiny` is only for inside a box, the week and the bar at the bottom, and `--lead` only for the wheels. Only the printed sheets write the month in full.
- While a record of an earlier day is added or changed, a warning at the top of its sheet names that day (`Earlier`).
- Every warning is the same `Hint`: a circle with an exclamation mark and one short, plain line in red, right beside what it is about. It says what is happening and, if it helps, what to do. No "Oops" and no blame.
- A chosen box fills with the colour of its section, also one with a colour in it. Nothing chosen gets an outline.
- There are two typefaces. Every title of a page, a card or a window has the letters of the logo, Montserrat Alternates in regular weight. A new one gets them by being an `h1` or `h2`, as `Card` and `Sheet` make it. Everything to read or tap, the headings of sections included, has the phone's own letters.
- With a larger text size fewer boxes share a row, so no word is split. A name breaks between its words, "Tidy the / living room". Only a word too long for its box at any size gets a hyphen where the phone knows the language. Text in the week strip stops growing where it would no longer fit.
- A sheet never gets lower while it is open, also when a section in it closes, and the calendar is always six weeks high, so their buttons stay where they are.
- A day in the calendar is one box in the colour of its stool, as in the week, with the period as a line above it. The legend filters: tap one or several to see only those, and with none chosen all show.
- Everything to tap is at least 44px high. Only a box in the week strip is less, 42px.
- There are three kinds of things to tap, and no others. `Press` and `Word` in `parts/Button.tsx` make the first two, and `reuse.test.ts` fails when a button is made in another way:

| Kind | For | Such as |
|---|---|---|
| Box | The main action of a screen, one on each, or an answer to a question | Sign in, Save, Keep mine, Discard |
| Word | Everything else that is said in a word | Done, Cancel, Today, Forgot password?, Try the demo, Sign out |
| Icon | Something done to what is on screen | Back, add, sort, edit, move, archive, delete |

- A colour never makes another kind. Green is to tap, and the main box is filled with it. Red loses something or leaves. On the coloured header of a card or a sheet, words and icons have the dark colour of that header.
- In the bar of a sheet, icons stand at the left and Done at the right.
- Icons come from [Phosphor](https://phosphoricons.com), in its regular style. The one that is easiest to recognise wins. The list is in `scripts/phosphor.mjs`, which writes `src/day/parts/phosphor.ts`.
- Phosphor has no icon for stool, so its heading has a swirl whose outline comes from [Tabler](https://tabler.io/icons) (`StoolIcon`).
- Only what no icon set shows clearly is drawn by hand: the seven stool types, some symptoms, such as cramps and mucus (`stoolIcons.tsx`), and the lifts (`ExerciseIcon.tsx`). An exercise without a drawing shows two letters of its name. A drawing is approved before it goes in, and its lines are as thick as Phosphor's.
- The picture of a home task comes from [Lucide](https://lucide.dev), because the printed sheets have those (`parts/pictures.tsx`). So does the panda that stands for one person; the zebra for the other is our own (`home/Animals.tsx`).
- What two people did has two colours, mauve and charcoal, never two shades of one. What they did together is half of each.
- A line with a note under its name has 8px above and below, so it is a little higher than the 44px of the others.
- Lines of a list have a divider between them. One that opens has an arrow at the right that turns.
- Icons are outlines. A dark, filled one stands out from the rest, so more of something is shown with more of a pale tint, as on the paper. The balls of Size are filled, because their size is what they say.
- An icon is 20px.

## Assets

- `docs/images/logo.webp` is the logo as designed. `node scripts/icons.mjs` makes everything else from it: `public/logo.webp` (see-through, for use on a screen), `public/icons/`, `public/apple-touch-icon.png` and `src/app/icon.png`. Never edit those by hand
- Under the logo the name is `<Name />`: "lauva" in small letters, Montserrat Alternates extra light, in `--name` green. `node scripts/name.mjs` writes its shape. In a sentence it is plain "Lauva".
- An email has the same look from `supabase/functions/_shared/look.ts` (`emailPage`), because an email app can't read the app's styles. It begins with the picture of the sign-in page (`public/icons/email-top.jpg`, made by `scripts/icons.mjs`), and each thing it is about has a small leaf. A test fails when a colour or size there differs from the app's. Some email apps, such as Gmail, show the title in the device's own letters.
- The logo stands on the page itself, without a tile behind it. Only app icons are white behind it, because phones need a full square
