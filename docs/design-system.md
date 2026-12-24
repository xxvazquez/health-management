# Design system

Everything is in one stylesheet, `src/day/day.css`. The pieces the screens are made of are listed under [Shared parts](architecture.md#shared-parts).

| Token | For |
|---|---|
| `--s` · `--m` · `--k` | A kind's header, a mark that is on, its icons. Set once per kind, such as `.c-stool` |
| `--c` | The colour of a band or of the period in the calendar and its legend |
| `--ink` · `--ink2` | Text, quieter text |
| `--sky` | What the whole app stands on, the sign-in included |
| `--card` · `--line` · `--grid` | Surfaces and dividers |
| `--field` | Every box to tap or type in, the empty days of the calendar and the tile behind an icon. The same colour as `--sky` |
| `--tap` · `--bad` | Something to tap, something wrong |
| `--side` · `--flush` | The margin at both sides, and where the tap area of an icon ends to keep it |
| `--box` · `--tile` · `--icon` · `--switch` | The least there is to tap, an icon's tile, an icon, a switch |
| `--gap` · `--between` | The space between things, and between boxes in a row |
| `--round` · `--round-card` · `--round-small` · `--round-mark` | The corners of a control, of a card, of a part of the week and of a small mark |
| `--stool` · `--date` | In the week, how wide a stool is and how tall a date |
| `--tiny` … `--page` | The six text sizes, which follow the iPhone's own text size setting |

- The margin at both sides is `--side` (16px) everywhere. An icon or a switch ends there itself, not the larger area around it that takes the tap.
- Every group of choices begins and ends on those margins: boxes share the width of the row, they never float in it.
- The white above a group of boxes and below it, or below its words, looks the same. `Boxes` sets it for every group.
- None of these values is typed a second time: `day.css.test.ts` fails if one is.
- Headers, panels and lists are never made a second time either: [`reuse.test.ts`](architecture.md#shared-parts) fails if one is.
- A new card gets its colours by adding one `.c-<name>` rule.
- Everything to tap is at least 44px high. Only a stool in the week strip is less, 42px.
- An icon does something to what is on screen: back, add, sort, edit, move, delete. A word finishes or answers: Done, Cancel, Today, Try again.
- In the bar of a sheet, icons stand at the left and Done at the right.
- Icons come from [Phosphor](https://phosphoricons.com), in its regular style, and are never drawn by hand. The one that is easiest to recognise wins. The list is in `scripts/phosphor.mjs`, which writes `src/day/parts/phosphor.ts`.
- A stool looks the same in the week and in the calendar: one box in its own soft colour, with the icon on it. The period is a line between the date and the box in both, so no colour stands on another.
- The calendar's legend is also its filter: one or more kinds can be chosen, and with none chosen everything shows. Its marks look like what they stand for: a line for the period, a dot for a stool.
- The seven stool types are the exception: no icon set has them (`stoolIcons.tsx`).
- An icon is 20px.

## Assets

- `docs/images/logo.webp` is the logo as designed. `node scripts/icons.mjs` makes everything else from it: `public/logo.webp` (see-through, for use on a screen), `public/icons/`, `public/apple-touch-icon.png` and `src/app/icon.png`. Never edit those by hand
- Under the logo the name is `<Name />`: "lauva" in small letters, Montserrat Alternates extra light, in `--tap` green. `node scripts/name.mjs` writes its shape. In a sentence it is plain "Lauva".
- The logo stands on the page itself, without a tile behind it. Only app icons are white behind it, because phones need a full square
