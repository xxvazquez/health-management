// The app's look, for emails: an email app can't read the app's styles. The
// names are those of the tokens in src/day/styles/day.css, and a test in
// src/day/styles/styles.test.ts fails when a value differs from the app's.

export const LOOK = {
  card: "#fff",
  app: "#c6cfd2",
  ink: "#3d4a50",
  ink2: "#59656a",
  deep: "#3d4a50",
  bad: "#7f4341",
  hard: "#d6bcb2",
  usual: "#c6c7ae",
  loose: "#e4d6b6",
  "on-kind": "#2f2a26",
  me: "#c3d2e4",
  partner: "#a0bcb7",
  name: "#3d4a50",
  label: 12,
  text: 15,
  lead: 18,
  "round-card": 16,
  side: 16,
  box: 44,
  "round-small": 8,
};
export const LINES = 1.36;
/** How much colour is in the header of an area, and in a heading inside its card. The rest is white. */
export const SHARES = { header: 0.78, band: 0.46 };

/** An area of the app, as the header of its card shows it. */
export interface Area {
  name: string;
  /** In public/icons. */
  icon: string;
  s: string;
  /** The darker one of its graphs, where one needs it. */
  gain?: string;
}
export const AREAS = {
  stool: { name: "Stool", icon: "email-stool.png", s: "#b8a496" },
  symptoms: { name: "Symptoms", icon: "email-symptoms.png", s: "#b5aecb" },
  feelings: { name: "How you feel", icon: "email-feelings.png", s: "#d2b9c8", gain: "#a27b93" },
  workout: { name: "Workout", icon: "email-workout.png", s: "#b0bccd" },
  meals: { name: "Meals", icon: "email-meals.png", s: "#b3d6ae", gain: "#6f966a" },
  supplements: { name: "Supplements", icon: "email-supplements.png", s: "#a6cfcd" },
  routines: { name: "Routines", icon: "email-routines.png", s: "#d3c9b3" },
  home: { name: "Our home", icon: "email-home.png", s: "#85a9a3" },
} as const satisfies Record<string, Area>;
export type AreaName = keyof typeof AREAS;

export const SITE = "https://lauva.pl";
/** The letters of the app. Some email apps, Gmail too, only use the letters of the device. */
export const READING = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";

const channels = (color: string) => (color.length === 4 ? [...color.slice(1)].map((one) => one + one) : color.slice(1).match(/../g)!).map((one) => parseInt(one, 16));
/** So much of a colour in another. Worked out here, because an email app doesn't know color-mix. */
function mix(color: string, share: number, ground = LOOK.card): string {
  const under = channels(ground);
  return `#${channels(color).map((one, i) => Math.round(one * share + under[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}

export const letters = (size: "label" | "text" | "lead", color: string) => `font-size:${LOOK[size]}px;line-height:${LINES};color:${color};`;
/** A button has a fine edge and a soft shadow, and a card floats a little above the page. */
export const SHADOWS = { shadow: "0 0 0 .5px #33454b24, 0 1px 2px #33454b14, 0 8px 18px -8px #33454b2e", float: "0 1px 2px #2229380f, 0 6px 16px -4px #2229381f, 0 18px 32px -16px #22293824" };
const WIDE = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const NOTE = letters("label", LOOK.ink2);
/** How high the header of a card is. */
const HEAD = LOOK.box + 6;
/** Lauva in its own lettering, as wide as at the top of the app. */
export const NAME = { width: 92, height: 24 };
/** A long word goes on in the next line. */
const BREAKS = "word-break:break-word;overflow-wrap:anywhere;";
const GAP = '<tr><td height="12" style="height:12px;font-size:0;line-height:0;">&nbsp;</td></tr>';
/** As wide as the cards of the app are at most. */
const WIDTH = 408;
/** Only for Outlook on Windows. It knows no max-width, no padding on a link, and falls back to Times for a typeface it doesn't have. */
const outlook = (html: string) => `<!--[if mso]>${html}<![endif]-->`;
/** The letters of the app, and no blue links that a phone makes of dates. Nothing depends on them: some email apps drop them. */
const STYLES =
  `<!--[if !mso]><!--><style>@font-face{font-family:Inter;font-weight:400;src:url(${SITE}/fonts/Inter-Regular.ttf) format('truetype');}</style><!--<![endif]-->` +
  `<style>:root{color-scheme:light only;}a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}</style>${outlook("<style>td,div,p,a,h1,h2{font-family:Arial,sans-serif!important;}</style>")}`;

/** What is typed in the app stands in an email as it was typed. */
export const safe = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
const picture = (icon: string, size: number, says = "", display = "block") => `<img src="${SITE}/icons/${icon}" width="${size}" height="${size}" alt="${says}" style="display:${display};${letters("label", LOOK.ink2)}">`;

const headOf = ({ s }: Area) => mix(s, SHARES.header);
/** Below its header a card is a light tint of its area: white would blend with the white page. */
const tintOf = ({ s }: Area) => mix(s, 0.2);
/** Low, in the middle and high, the darker the higher, as in Trends. */
const tonesOf = ({ s, gain = s }: Area) => ({ little: mix(s, 0.38), some: mix(s, 0.72), much: mix(gain, 0.35, s) });
const lineOf = (area: Area, i: number) => (i ? `border-top:1px solid ${headOf(area)};` : "");
const high = (size: number) => Math.round(size * LINES);

/** A home task that is due: its name, since when, and at the right how often it comes and when it last was. */
export interface Item {
  name: string;
  state: string;
  often: string;
  last: string;
}
/** Smaller letters in lines as high as those at the left stand on the same lines as they do. */
const beside = (text: string, height: number) => `<div style="${NOTE}line-height:${height}px;">${text}</div>`;
export const itemsOf = (area: Area, items: Item[]) =>
  `${WIDE}>${items
    .map(
      ({ name, state, often, last }, i) =>
        `<tr><td valign="top" style="padding:10px 0 10px ${LOOK.side}px;${lineOf(area, i)}"><div style="${letters("text", LOOK.ink)}line-height:${high(LOOK.text)}px;${BREAKS}">${safe(name)}</div>${state && `<div style="${letters("label", LOOK.bad)}line-height:${high(LOOK.label)}px;">${state}</div>`}</td>` +
        `<td width="100" valign="top" align="right" style="padding:10px ${LOOK.side}px 10px 12px;text-align:right;white-space:nowrap;${lineOf(area, i)}">${beside(often, high(LOOK.text))}${last && beside(last, high(LOOK.label))}</td></tr>`,
    )
    .join("")}</table>`;

/** A name and its answer. */
export interface Line {
  name: string;
  value: string;
  /** What else was recorded with it, smaller below it. */
  also?: string;
  /** Whether it was more or less than the time before, and that in words. */
  change?: { by: number; says: string };
}
/** The arrow stands before the answer, as on a card in the app, so that every answer ends at the margin. */
export const linesOf = (area: Area, lines: Line[]) =>
  `${WIDE}>${lines
    .map(({ name, value, also, change }, i) => {
      const cell = `height:${LOOK.box - 12}px;padding-top:6px;padding-bottom:6px;${lineOf(area, i)}${letters("text", LOOK.ink)}`;
      const arrow = change?.by ? picture(change.by > 0 ? "email-up.png" : "email-down.png", 16, safe(change.says), "inline-block;vertical-align:middle;margin-right:4px") : "";
      return (
        `<tr><td style="${cell}padding-left:${LOOK.side}px;${BREAKS}">${safe(name)}</td>` +
        `<td align="right" style="${cell}padding-left:12px;padding-right:${LOOK.side}px;text-align:right;white-space:nowrap;">${arrow}<span style="vertical-align:middle;">${safe(value)}</span>${also ? `<div style="${letters("label", LOOK.ink2)}line-height:${high(LOOK.label)}px;">${safe(also)}</div>` : ""}</td></tr>`
      );
    })
    .join("")}</table>`;

/** One part of a whole, in its colour. */
export interface Part {
  name: string;
  n: number;
  tone: "hard" | "usual" | "loose" | "me" | "partner" | Level;
}
type Level = keyof ReturnType<typeof tonesOf>;
const isLevel = (tone: Part["tone"]): tone is Level => tone === "little" || tone === "some" || tone === "much";
const colourOf = (area: Area, { tone }: Pick<Part, "tone">) => (isLevel(tone) ? tonesOf(area)[tone] : LOOK[tone]);
/** From this share on its number fits in the bar, as in the app. Else it stands beside the name. */
const ROOM = 0.08;
export const fits = (part: Part, parts: Part[]) => part.n > 0 && part.n / parts.reduce((sum, { n }) => sum + n, 0) >= ROOM;
/** The parts side by side, each with its number. */
const splitOf = (area: Area, parts: Part[]) => {
  const all = parts.reduce((sum, { n }) => sum + n, 0);
  const there = parts.filter(({ n }) => n > 0);
  const [round, tint] = [`${LOOK["round-small"]}px`, tintOf(area)];
  const corners = (i: number) => `border-radius:${i ? 0 : round} ${i < there.length - 1 ? `0 0` : `${round} ${round}`} ${i ? 0 : round};`;
  const cells = there
    .map((part, i) => `<td align="center" width="${Math.round((part.n / all) * 100)}%" height="32" bgcolor="${colourOf(area, part)}" style="height:32px;background:${colourOf(area, part)};${corners(i)}${letters("label", LOOK["on-kind"])}">${fits(part, parts) ? part.n : ""}</td>`)
    .join(`<td width="2" bgcolor="${tint}" style="width:2px;font-size:0;line-height:0;"></td>`);
  return `${WIDE} style="table-layout:fixed;"><tr>${cells}</tr></table>`;
};
/** What each colour means, and the number of a part that has no room in the bar. */
const namesOf = (area: Area, parts: (Pick<Part, "name" | "tone"> & { beside?: string })[]) =>
  `${WIDE}><tr>${parts
    .map((part, i) => `<td align="${i === 0 ? "left" : i === parts.length - 1 ? "right" : "center"}" style="padding-top:10px;white-space:nowrap;${letters("label", LOOK.ink)}"><span style="display:inline-block;width:10px;height:10px;border-radius:5px;background:${colourOf(area, part)};"></span>&nbsp; ${safe(part.name)}${part.beside ?? ""}</td>`)
    .join("")}</tr></table>`;
export const barOf = (area: Area, parts: Part[]) =>
  `${WIDE}><tr><td style="padding:14px ${LOOK.side}px 12px;">${splitOf(area, parts)}${namesOf(area, parts.map((part) => ({ ...part, beside: fits(part, parts) ? "" : ` ${part.n}` })))}</td></tr></table>`;

/** A name and its answer, with a bar of its parts below. */
export interface Split {
  name: string;
  value: string;
  parts: Part[];
}
/** Bars that all have the same parts, so what the colours mean stands once, below the last. */
export const splitsOf = (area: Area, splits: Split[], means: Pick<Part, "name" | "tone">[]) =>
  `${WIDE}>${splits
    .map(
      ({ name, value, parts }, i) =>
        `<tr><td style="padding:10px ${LOOK.side}px 12px;${lineOf(area, i)}">${WIDE}><tr><td style="padding-bottom:6px;${letters("text", LOOK.ink)}${BREAKS}">${safe(name)}</td><td align="right" style="padding:0 0 6px 12px;text-align:right;white-space:nowrap;${letters("text", LOOK.ink)}">${value}</td></tr></table>` +
        `<div role="img" aria-label="${safe(partsIn(parts))}">${splitOf(area, parts)}</div></td></tr>`,
    )
    .join("")}<tr><td style="padding:0 ${LOOK.side}px 12px;">${namesOf(area, means)}</td></tr></table>`;
/** "1 low, 2 middle, 3 high". */
export const partsIn = (parts: Part[]) => parts.map(({ n, name }) => `${n} ${name}`).join(", ");

/** A name, and a box for each place with more colour the larger its share. The `names` of the places stand above. */
export interface Places {
  name: string;
  parts: { share: number; says: string }[];
}
export const placesOf = (area: Area, names: string[], places: Places[]) => {
  const wide = 30;
  const first = (text: string) => `<td style="padding:0 12px 0 ${LOOK.side}px;${letters("text", LOOK.ink)}${BREAKS}">${text}</td>`;
  const cell = (text: string, i: number, more: string) => `<td width="${wide}" align="center" style="width:${wide}px;padding:2px ${i === names.length - 1 ? LOOK.side : 1}px 2px 1px;${NOTE}">${text && `<div${more}>${text}</div>`}</td>`;
  const row = ({ name, parts }: Places) => `<tr>${first(safe(name))}${parts.map(({ share, says }, i) => cell("&nbsp;", i, ` role="img" aria-label="${safe(says)}" style="height:28px;border-radius:4px;background:${mix(area.gain ?? area.s, 0.08 + 0.9 * share, tintOf(area))};"`)).join("")}</tr>`;
  return `${WIDE}><tr>${first("")}${names.map((name, i) => cell(name, i, "")).join("")}</tr>${places.map(row).join("")}<tr><td height="10" style="height:10px;font-size:0;line-height:0;">&nbsp;</td></tr></table>`;
};

/** A heading inside a card, and at its right a word about all of what stands below it. */
export const bandOf = (area: Area, heading: string, end = "") => {
  const band = mix(area.s, SHARES.band);
  const cell = `height:${LOOK.box - 8}px;background:${band};${letters("text", LOOK.ink)}`;
  return `${WIDE} bgcolor="${band}"><tr><td style="${cell}padding-left:${LOOK.side}px;">${heading}</td><td align="right" style="${cell}padding-right:${LOOK.side}px;text-align:right;white-space:nowrap;">${end}</td></tr></table>`;
};

/** A card of the app: the header of its area, at its right a word about all of it, and below it what is in it. */
export interface Shown {
  area: Area;
  end?: string;
  body: string;
}
const cardOf = ({ area, end, body }: Shown) => {
  const [head, tint, round] = [headOf(area), tintOf(area), `${LOOK["round-card"]}px`];
  return (
    `<tr><td bgcolor="${tint}" style="background:${tint};border-radius:${round};overflow:hidden;box-shadow:${SHADOWS.float};">` +
    `${WIDE}><tr><td height="${HEAD}" bgcolor="${head}" style="height:${HEAD}px;padding:0 ${LOOK.side}px;background:${head};border-radius:${round} ${round} 0 0;">` +
    `${WIDE}><tr><td width="28">${picture(area.icon, 20)}</td><td><h2 style="margin:0;font-weight:400;${letters("lead", LOOK.deep)}">${area.name}</h2></td>` +
    `${end ? `<td align="right" style="text-align:right;white-space:nowrap;${letters("label", LOOK.deep)}">${end}</td>` : ""}</tr></table></td></tr></table>${body}</td></tr>${GAP}`
  );
};

/** The top of a page of the app: its name, and at the right the day or the days it is about. */
const topOf = (when: string) =>
  `<tr><td height="56" style="height:56px;">${WIDE}><tr><td><img src="${SITE}/icons/email-name.png" width="${NAME.width}" height="${NAME.height}" alt="Lauva" style="display:block;${letters("lead", LOOK.name)}"></td>` +
  `<td align="right" style="text-align:right;white-space:nowrap;${letters("text", LOOK.ink)}">${when}</td></tr></table></td></tr>`;

export interface EmailWords {
  title: string;
  /** Whether the title stands above the cards. Else their headers say enough. */
  titled?: boolean;
  /** The day or the days it is about. */
  when: string;
  cards: Shown[];
  /** What its button says. */
  open: string;
  /** Where in the app its button leads. */
  link: string;
  /** At the end: why someone gets it. */
  why: string;
}
/** A whole email, as a page of the app, always on white: the top, the cards, the main button and why it came. */
export const emailPage = ({ title, titled, when, cards, open, link, why }: EmailWords) =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${title}</title><meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">${STYLES}</head>` +
  `<body bgcolor="${LOOK.card}" style="margin:0;background:${LOOK.card};-webkit-text-size-adjust:100%;">${WIDE} bgcolor="${LOOK.card}" style="background:${LOOK.card};"><tr><td align="left" style="padding:12px ${LOOK.side}px 24px;">${outlook(`<table role="presentation" width="${WIDTH}" cellpadding="0" cellspacing="0" border="0"><tr><td>`)}${WIDE} style="max-width:${WIDTH}px;text-align:left;font-family:${READING};-webkit-font-smoothing:antialiased;">` +
  topOf(when) +
  (titled ? `<tr><td style="padding-bottom:12px;"><h1 style="margin:0;font-weight:400;${letters("lead", LOOK.ink)}">${title}</h1></td></tr>` : "") +
  cards.map(cardOf).join("") +
  `<tr><td align="center" bgcolor="${LOOK.app}" style="mso-padding-alt:12px ${LOOK.side}px;background:${LOOK.app};border-radius:${LOOK["round-card"]}px;box-shadow:${SHADOWS.shadow};"><a href="${link}" target="_blank" style="display:block;padding:12px ${LOOK.side}px;text-decoration:none;${letters("text", LOOK.deep)}line-height:20px;">${open}</a></td></tr>` +
  `<tr><td style="padding:${LOOK.side}px ${LOOK.side}px 0;${NOTE}">${why}</td></tr></table>${outlook("</td></tr></table>")}</td></tr></table></body></html>`;
