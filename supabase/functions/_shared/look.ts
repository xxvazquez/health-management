// The app's look, for emails: an email app can't read the app's styles. The
// names are those of the tokens in src/day/styles/day.css, and a test in
// src/day/styles/styles.test.ts fails when a value differs from the app's.

export const LOOK = {
  card: "#fff",
  sky: "#ececec",
  line: "#e0e0e0",
  ink: "#374449",
  ink2: "#5a676c",
  deep: "#1f2b30",
  tap: "#3a6456",
  bad: "#7f4341",
  label: 12,
  text: 14,
  title: 16,
  page: 24,
  "round-small": 8,
  side: 16,
  box: 44,
};
export const LINES = 1.36;

/** An area of the app, as the header of its card shows it. */
export interface Area {
  name: string;
  /** In public/icons. */
  icon: string;
  s: string;
  k: string;
}
export const HOME: Area = { name: "Our home", icon: "email-home", s: "#e3d6e0", k: "#5f4358" };

export const SITE = "https://lauva.pl";
export const READING = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";
/** The letters of the app's titles. Some email apps, Gmail too, only use the letters of the device. */
const TITLE = `font-family:'Montserrat Alternates',${READING};font-weight:400;`;

const channels = (color: string) => (color.length === 4 ? [...color.slice(1)].map((one) => one + one) : color.slice(1).match(/../g)!).map((one) => parseInt(one, 16));
/** So much of a colour in another. Worked out here, because an email app doesn't know color-mix. */
function mix(color: string, share: number, ground = LOOK.card): string {
  const under = channels(ground);
  return `#${channels(color).map((one, i) => Math.round(one * share + under[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}

export const letters = (size: "label" | "text" | "title" | "page", color: string) => `font-size:${LOOK[size]}px;line-height:${LINES};color:${color};`;
const ROUND = `${LOOK["round-small"]}px`;
/** The main button of the app. */
const MAIN = mix(LOOK.tap, 0.4);
const WIDE = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const NOTE = letters("label", LOOK.ink2);
const WIDTH = 600;
/** Only for Outlook on Windows. It knows no max-width, no padding on a link, and falls back to Times for a typeface it doesn't have. */
const outlook = (html: string) => `<!--[if mso]>${html}<![endif]-->`;
/** The letters of titles, and no blue links that a phone makes of dates. Nothing depends on them: some email apps drop them. */
const STYLES =
  `<!--[if !mso]><!--><style>@font-face{font-family:'Montserrat Alternates';font-weight:400;src:url(${SITE}/fonts/MontserratAlternates-Regular.woff2) format('woff2');}</style><!--<![endif]-->` +
  `<style>a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}</style>${outlook("<style>td,div,p,a,h1,h2{font-family:Arial,sans-serif!important;}</style>")}`;

/** One thing an email is about: its name, how it stands below it, and at the right how often it comes and when it last was. */
export interface Item {
  name: string;
  state: string;
  often: string;
  last: string;
}
/** A name is a little larger than the header of its card, because it is what the email is for. */
const NAME = 17;
/** How much further out than the words a line between two things goes. */
const INSET = 4;
const high = (size: number) => Math.round(size * LINES);
/** Smaller letters in lines as high as those at the left, and 1px lower, stand on the same lines as they do. */
const beside = (text: string, height: number) => `<div style="${NOTE}line-height:${height}px;">${text}</div>`;
const row = ({ name, state, often, last }: Item, i: number) => {
  const line = i ? `border-top:1px solid ${LOOK.line};` : "";
  return (
    `<tr><td valign="top" style="padding:12px ${INSET}px;${line}"><div style="${letters("title", LOOK.deep)}font-size:${NAME}px;line-height:${high(NAME)}px;word-break:break-word;overflow-wrap:anywhere;">${name}</div>${state && `<div style="${letters("text", LOOK.bad)}line-height:${high(LOOK.text)}px;">${state}</div>`}</td>` +
    `<td width="100" valign="top" style="padding:13px ${INSET}px 11px 12px;white-space:nowrap;${line}">${beside(often, high(NAME))}${last && beside(last, high(LOOK.text))}</td></tr>`
  );
};

export interface EmailWords {
  title: string;
  /** Under the title. */
  sentence: string;
  /** The area it is about, whose header its card has, and what is in it. Without them it is only the words and the button. */
  card?: { area: Area; items: Item[] };
  /** What its button says. */
  open?: string;
  /** Where in the app its button leads. */
  link: string;
  /** At the end: why someone gets it. */
  why: string;
}
/** The one white card of an email. */
const cardOf = ({ area, items }: NonNullable<EmailWords["card"]>) =>
  `<tr><td bgcolor="${LOOK.card}" style="background:${LOOK.card};border-radius:${ROUND};overflow:hidden;">` +
  `${WIDE}><tr><td height="${LOOK.box}" bgcolor="${area.s}" style="height:${LOOK.box}px;padding:0 ${LOOK.side}px;background:${area.s};border-radius:${ROUND} ${ROUND} 0 0;">` +
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="28"><img src="${SITE}/icons/${area.icon}.png" width="20" height="20" alt="" style="display:block;"></td><td><h2 style="margin:0;${TITLE}${letters("title", mix(area.k, 0.78, LOOK.deep))}">${area.name}</h2></td></tr></table></td></tr></table>` +
  `${WIDE}><tr><td style="padding:0 ${LOOK.side - INSET}px;">${WIDE}>${items.map(row).join("")}</table></td></tr></table></td></tr>`;

/** A whole email, as a screen of the app: its title beside whose it is, one card with the header of its area, the main button, and below a line why it came. The app's grey has a little of the colour of that area. */
export const emailPage = ({ title, sentence, card, open = "Open Lauva", link, why }: EmailWords) => {
  const ground = card ? mix(card.area.s, 0.2, LOOK.sky) : LOOK.sky;
  return (
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${title}</title><meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">${STYLES}</head>` +
    `<body bgcolor="${ground}" style="margin:0;background:${ground};-webkit-text-size-adjust:100%;">${WIDE} bgcolor="${ground}"><tr><td align="center" style="padding:20px ${LOOK.side}px 24px;">${outlook(`<table role="presentation" width="${WIDTH}" cellpadding="0" cellspacing="0" border="0"><tr><td>`)}${WIDE} style="max-width:${WIDTH}px;text-align:left;font-family:${READING};-webkit-font-smoothing:antialiased;">` +
    `<tr><td>${WIDE}><tr><td><h1 style="margin:0;${TITLE}${letters("page", LOOK.ink)}">${title}</h1></td>` +
    `<td width="88" align="right"><img src="${SITE}/icons/email-head.png" width="88" height="24" alt="Lauva" style="display:block;${letters("title", LOOK.tap)}"></td></tr></table>` +
    `<p style="margin:2px 0 14px;${letters("text", LOOK.ink2)}">${sentence}</p></td></tr>` +
    (card ? cardOf(card) : "") +
    `<tr><td style="padding-top:${card ? 14 : 0}px;">${WIDE}><tr><td align="center" bgcolor="${MAIN}" style="mso-padding-alt:12px ${LOOK.side}px;background:${MAIN};border-radius:${ROUND};"><a href="${link}" target="_blank" style="display:block;padding:12px ${LOOK.side}px;text-decoration:none;${letters("text", LOOK.deep)}line-height:20px;">${open}</a></td></tr></table></td></tr>` +
    `<tr><td style="padding-top:14px;">${WIDE}><tr><td align="center" style="padding-top:10px;border-top:1px solid ${card ? mix(card.area.k, 0.16, ground) : LOOK.line};text-align:center;${NOTE}">${why}</td></tr></table></td></tr></table>${outlook("</td></tr></table>")}</td></tr></table></body></html>`
  );
};
