// The app's look, for emails: an email app can't read the app's styles. The
// names are those of the tokens in src/day/styles/day.css, and a test in
// src/day/styles/styles.test.ts fails when a value differs from the app's.

export const LOOK = {
  card: "#fff",
  place: "#d5e0ea",
  "on-place": "#3d5064",
  days: "#ced3d4",
  line: "#e0e0e0",
  ink: "#374449",
  ink2: "#5a676c",
  deep: "#1f2b30",
  tap: "#3a6456",
  bad: "#7f4341",
  label: 12,
  text: 15,
  lead: 18,
  page: 24,
  "round-card": 12,
  side: 16,
  box: 44,
};
export const LINES = 1.36;
/** How the flat colours of the headers are mixed: the top of a page, and the colour of an area with its dark one, then with grey. */
export const SHARES = { ground: 0.75, area: 0.86, header: 0.8 };

/** An area of the app, as the header of its card shows it. */
export interface Area {
  name: string;
  /** In public/icons. */
  icon: string;
  s: string;
  k: string;
}
export const HOME: Area = { name: "Our home", icon: "email-home.png", s: "#e3d6e0", k: "#5f4358" };

export const SITE = "https://lauva.pl";
/** The letters of the app. Some email apps, Gmail too, only use the letters of the device. */
export const READING = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";

const channels = (color: string) => (color.length === 4 ? [...color.slice(1)].map((one) => one + one) : color.slice(1).match(/../g)!).map((one) => parseInt(one, 16));
/** So much of a colour in another. Worked out here, because an email app doesn't know color-mix. */
function mix(color: string, share: number, ground = LOOK.card): string {
  const under = channels(ground);
  return `#${channels(color).map((one, i) => Math.round(one * share + under[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}

export const letters = (size: "label" | "text" | "lead" | "page", color: string) => `font-size:${LOOK[size]}px;line-height:${LINES};color:${color};`;
/** The main button of the app. */
const MAIN = mix(LOOK.tap, 0.4);
/** A card and a button lift a little off the page, with a fine edge. */
const SHADOW = "box-shadow:0 0 0 .5px #33454b24,0 1px 2px #33454b14,0 8px 18px -8px #33454b2e;";
const WIDE = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const NOTE = letters("label", LOOK.ink2);
/** As wide as the cards of the app are at most. */
const WIDTH = 408;
/** Only for Outlook on Windows. It knows no max-width, no padding on a link, and falls back to Times for a typeface it doesn't have. */
const outlook = (html: string) => `<!--[if mso]>${html}<![endif]-->`;
/** The letters of the app, and no blue links that a phone makes of dates. Nothing depends on them: some email apps drop them. */
const STYLES =
  `<!--[if !mso]><!--><style>@font-face{font-family:Inter;font-weight:400;src:url(${SITE}/fonts/Inter-Regular.ttf) format('truetype');}</style><!--<![endif]-->` +
  `<style>:root{color-scheme:light dark;}a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}</style>${outlook("<style>td,div,p,a,h1,h2{font-family:Arial,sans-serif!important;}</style>")}`;

/** One thing an email is about: its name, how it stands below it, and at the right how often it comes and when it last was. */
export interface Item {
  name: string;
  state: string;
  often: string;
  last: string;
}
const high = (size: number) => Math.round(size * LINES);
/** Smaller letters in lines as high as those at the left stand on the same lines as they do. */
const beside = (text: string, height: number) => `<div class="note" style="${NOTE}line-height:${height}px;">${text}</div>`;
const row = ({ name, state, often, last }: Item, divider: string) => {
  const line = divider && `border-top:1px solid ${divider};`;
  const ruled = divider && ' class="rule"';
  return (
    `<tr><td${ruled} valign="top" style="padding:10px 0 10px ${LOOK.side}px;${line}"><div class="ink" style="${letters("text", LOOK.ink)}line-height:${high(LOOK.text)}px;word-break:break-word;overflow-wrap:anywhere;">${name}</div>${state && `<div class="bad" style="${letters("label", LOOK.bad)}line-height:${high(LOOK.label)}px;">${state}</div>`}</td>` +
    `<td${ruled} width="100" valign="top" align="right" style="padding:10px ${LOOK.side}px 10px 12px;text-align:right;white-space:nowrap;${line}">${beside(often, high(LOOK.text))}${last && beside(last, high(LOOK.label))}</td></tr>`
  );
};

export interface EmailWords {
  title: string;
  /** The day or the days it is about, under the title. */
  when: string;
  /** The area it is about, whose header its card has, and what is in it. Without them it is only the words and the button. */
  card?: { area: Area; items: Item[] };
  /** What its button says. */
  open?: string;
  /** Where in the app its button leads. */
  link: string;
  /** At the end: why someone gets it. */
  why: string;
}
/** For an email app in dark mode: the dark colour of each header behind light letters. Without it, as in some email apps, the light ones stay. */
const NIGHT = "#1c1f21";
const inDark = (area?: Area) => {
  const ground = (name: string, color: string, share: number) => `.${name}{background:${mix(color, share, NIGHT)}!important;}`;
  const words = (name: string, color: string) => `.${name}{color:${color}!important;}`;
  const card = (name: string, color: string) => ground(name, color, 0.3) + ground(`${name}-head`, color, 0.9);
  const rules = [
    card("top", LOOK["on-place"]),
    area ? card("area", area.k) : "",
    ground("main", LOOK.tap, 0.9),
    ".box{box-shadow:none!important;}",
    `.rule{border-color:${mix(LOOK.card, 0.14, NIGHT)}!important;}`,
    words("ink", mix(LOOK.card, 0.88, NIGHT)),
    words("note", mix(LOOK.card, 0.64, NIGHT)),
    words("bad", mix(LOOK.bad, 0.4)),
    ".icon{filter:brightness(0) invert(.88);}",
  ];
  return `<style>@media (prefers-color-scheme:dark){${rules.join("")}}</style>`;
};
/** Below its header a card is a light tint of it: white would blend with a white background. */
const tint = (header: string) => mix(header, 0.35);
/** A card of the app: its header in one flat colour, and below it what is in it. */
const cardOf = (name: "top" | "area", head: { height: number; color: string; inside: string }, body: string) =>
  `<tr><td class="${name} box" bgcolor="${tint(head.color)}" style="background:${tint(head.color)};border-radius:${LOOK["round-card"]}px;overflow:hidden;${SHADOW}">` +
  `${WIDE}><tr><td class="${name}-head" height="${head.height}" bgcolor="${head.color}" style="height:${head.height}px;padding:0 ${LOOK.side}px;background:${head.color};border-radius:${LOOK["round-card"]}px ${LOOK["round-card"]}px 0 0;">${head.inside}</td></tr></table>${body}</td></tr>`;
const GAP = '<tr><td height="12" style="height:12px;font-size:0;line-height:0;">&nbsp;</td></tr>';

/** The top of the page, as on every place of the app: its name, and below it the day or the days it is about. */
const topOf = (title: string, when: string) =>
  cardOf(
    "top",
    {
      height: 56,
      color: mix(LOOK.place, SHARES.ground, LOOK.days),
      inside:
        `${WIDE}><tr><td><h1 class="ink" style="margin:0;font-weight:400;${letters("page", LOOK["on-place"])}line-height:1.12;">${title}</h1></td>` +
        `<td width="30" align="right"><img src="${SITE}/icons/email-mark.png" width="30" height="24" alt="Lauva" style="display:block;${letters("label", LOOK["on-place"])}"></td></tr></table>`,
    },
    `${WIDE}><tr><td class="ink" height="${LOOK.box}" style="height:${LOOK.box}px;padding:4px ${LOOK.side}px;${letters("text", LOOK.ink)}">${when}</td></tr></table>`,
  );
const areaOf = ({ area, items }: NonNullable<EmailWords["card"]>) => {
  const color = mix(mix(area.s, SHARES.area, area.k), SHARES.header, LOOK.days);
  return cardOf(
    "area",
    {
      height: LOOK.box,
      color,
      inside: `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="28"><img src="${SITE}/icons/${area.icon}" width="20" height="20" alt="" class="icon" style="display:block;"></td><td><h2 class="ink" style="margin:0;font-weight:400;${letters("lead", mix(area.k, 0.78, LOOK.deep))}">${area.name}</h2></td></tr></table>`,
    },
    `${WIDE}>${items.map((item, i) => row(item, i ? color : "")).join("")}</table>`,
  );
};

/** A whole email, on the background the email app has, light or dark. As a screen of the app: the top of the page, the card of its area, the main button and why it came. */
export const emailPage = ({ title, when, card, open = "Open Lauva", link, why }: EmailWords) =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${title}</title><meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">${STYLES}${inDark(card?.area)}</head>` +
  `<body style="margin:0;-webkit-text-size-adjust:100%;">${WIDE}><tr><td align="left" style="padding:${LOOK.side}px ${LOOK.side}px 24px;">${outlook(`<table role="presentation" width="${WIDTH}" cellpadding="0" cellspacing="0" border="0"><tr><td>`)}${WIDE} style="max-width:${WIDTH}px;text-align:left;font-family:${READING};-webkit-font-smoothing:antialiased;">` +
  topOf(title, when) +
  GAP +
  (card ? areaOf(card) + GAP : "") +
  `<tr><td class="main box" align="center" bgcolor="${MAIN}" style="mso-padding-alt:12px ${LOOK.side}px;background:${MAIN};border-radius:${LOOK["round-card"]}px;${SHADOW}"><a class="ink" href="${link}" target="_blank" style="display:block;padding:12px ${LOOK.side}px;text-decoration:none;${letters("text", LOOK.deep)}line-height:20px;">${open}</a></td></tr>` +
  `<tr><td class="note" style="padding:${LOOK.side}px ${LOOK.side}px 0;${NOTE}">${why}</td></tr></table>${outlook("</td></tr></table>")}</td></tr></table></body></html>`;
