// The app's look, for emails: an email app can't read the app's styles. The
// names are those of the tokens in src/day/styles/day.css, and a test in
// src/day/styles/styles.test.ts fails when a value differs from the app's.

export const LOOK = {
  card: "#fff",
  sky: "#f5f2ed",
  place: "#d5e0ea",
  "on-place": "#3d5064",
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

/** An area of the app, as the header of its card shows it. */
export interface Area {
  name: string;
  /** In public/icons: its icon, and its header with the waves. */
  icon: string;
  header: string;
  s: string;
  k: string;
}
export const HOME: Area = { name: "Our home", icon: "email-home.png", header: "email-home-top.jpg", s: "#e3d6e0", k: "#5f4358" };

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
/** A card lifts a little off the page, with a fine edge. */
const SHADOW = "box-shadow:0 0 0 .5px #33454b24,0 1px 2px #33454b14,0 8px 18px -8px #33454b2e;";
const WIDE = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const NOTE = letters("label", LOOK.ink2);
/** As wide as the cards of the app are at most. */
const WIDTH = 408;
/** A picture lies over a plain colour, which is all an email app shows that blocks pictures. */
const behind = (picture: string, color: string, how: string) => `background:${color} url(${SITE}/icons/${picture}) ${how};`;
/** Only for Outlook on Windows. It knows no max-width, no padding on a link, and falls back to Times for a typeface it doesn't have. */
const outlook = (html: string) => `<!--[if mso]>${html}<![endif]-->`;
/** The letters of the app, and no blue links that a phone makes of dates. Nothing depends on them: some email apps drop them. */
const STYLES =
  `<!--[if !mso]><!--><style>@font-face{font-family:Inter;font-weight:400;src:url(${SITE}/fonts/Inter-Regular.ttf) format('truetype');}</style><!--<![endif]-->` +
  `<style>a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}</style>${outlook("<style>td,div,p,a,h1,h2{font-family:Arial,sans-serif!important;}</style>")}`;

/** One thing an email is about: its name, how it stands below it, and at the right how often it comes and when it last was. */
export interface Item {
  name: string;
  state: string;
  often: string;
  last: string;
}
const high = (size: number) => Math.round(size * LINES);
/** Smaller letters in lines as high as those at the left stand on the same lines as they do. */
const beside = (text: string, height: number) => `<div style="${NOTE}line-height:${height}px;">${text}</div>`;
const row = ({ name, state, often, last }: Item, i: number) => {
  const line = i ? `border-top:1px solid ${LOOK.line};` : "";
  return (
    `<tr><td valign="top" style="padding:10px 0 10px ${LOOK.side}px;${line}"><div style="${letters("text", LOOK.ink)}line-height:${high(LOOK.text)}px;word-break:break-word;overflow-wrap:anywhere;">${name}</div>${state && `<div style="${letters("label", LOOK.bad)}line-height:${high(LOOK.label)}px;">${state}</div>`}</td>` +
    `<td width="100" valign="top" align="right" style="padding:10px ${LOOK.side}px 10px 12px;text-align:right;white-space:nowrap;${line}">${beside(often, high(LOOK.text))}${last && beside(last, high(LOOK.label))}</td></tr>`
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
/** A card of the app: its header with a piece of the waves, and below it what is in it. */
const cardOf = (head: { height: number; color: string; picture: string; inside: string }, body: string) =>
  `<tr><td bgcolor="${LOOK.card}" style="background:${LOOK.card};border-radius:${LOOK["round-card"]}px;overflow:hidden;${SHADOW}">` +
  `${WIDE}><tr><td height="${head.height}" bgcolor="${head.color}" style="height:${head.height}px;padding:0 ${LOOK.side}px;${behind(head.picture, head.color, `right center / auto ${head.height}px no-repeat`)}border-radius:${LOOK["round-card"]}px ${LOOK["round-card"]}px 0 0;">${head.inside}</td></tr></table>${body}</td></tr>`;
const GAP = '<tr><td height="12" style="height:12px;font-size:0;line-height:0;">&nbsp;</td></tr>';

/** The top of the page, as on every place of the app: its name, and on white below it the day or the days it is about. */
const topOf = (title: string, when: string) =>
  cardOf(
    {
      height: 56,
      color: LOOK.place,
      picture: "email-top.jpg",
      inside:
        `${WIDE}><tr><td><h1 style="margin:0;font-weight:400;${letters("page", LOOK["on-place"])}line-height:1.12;">${title}</h1></td>` +
        `<td width="30" align="right"><img src="${SITE}/icons/email-logo.png" width="30" height="24" alt="Lauva" style="display:block;${letters("label", LOOK["on-place"])}"></td></tr></table>`,
    },
    `${WIDE}><tr><td height="${LOOK.box}" style="height:${LOOK.box}px;padding:4px ${LOOK.side}px;${letters("text", LOOK.ink)}">${when}</td></tr></table>`,
  );
const areaOf = ({ area, items }: NonNullable<EmailWords["card"]>) =>
  cardOf(
    {
      height: LOOK.box,
      color: area.s,
      picture: area.header,
      inside: `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="28"><img src="${SITE}/icons/${area.icon}" width="20" height="20" alt="" style="display:block;"></td><td><h2 style="margin:0;font-weight:400;${letters("lead", mix(area.k, 0.78, LOOK.deep))}">${area.name}</h2></td></tr></table>`,
    },
    `${WIDE}>${items.map(row).join("")}</table>`,
  );

/** A whole email, as a screen of the app: the top of the page, the card of its area, the main button and why it came, and the waves where the page ends. */
export const emailPage = ({ title, when, card, open = "Open Lauva", link, why }: EmailWords) =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${title}</title><meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">${STYLES}</head>` +
  `<body bgcolor="${LOOK.sky}" style="margin:0;background:${LOOK.sky};-webkit-text-size-adjust:100%;">${WIDE} bgcolor="${LOOK.sky}" style="${behind("email-dots.png", LOOK.sky, "50% 0 / 110px")}"><tr><td align="center" style="padding:${LOOK.side}px ${LOOK.side}px 0;">${outlook(`<table role="presentation" width="${WIDTH}" cellpadding="0" cellspacing="0" border="0"><tr><td>`)}${WIDE} style="max-width:${WIDTH}px;text-align:left;font-family:${READING};-webkit-font-smoothing:antialiased;">` +
  topOf(title, when) +
  GAP +
  (card ? areaOf(card) + GAP : "") +
  `<tr><td align="center" bgcolor="${MAIN}" style="mso-padding-alt:12px ${LOOK.side}px;background:${MAIN};border-radius:${LOOK["round-card"]}px;"><a href="${link}" target="_blank" style="display:block;padding:12px ${LOOK.side}px;text-decoration:none;${letters("text", LOOK.deep)}line-height:20px;">${open}</a></td></tr>` +
  `<tr><td align="center" style="padding-top:${LOOK.side}px;text-align:center;${NOTE}"><span style="background:${LOOK.sky};">${why}</span></td></tr></table>${outlook("</td></tr></table>")}</td></tr>` +
  `<tr><td height="190" style="height:190px;background:url(${SITE}/icons/email-end.webp) center top / cover no-repeat;font-size:0;line-height:0;">&nbsp;</td></tr></table></body></html>`;
