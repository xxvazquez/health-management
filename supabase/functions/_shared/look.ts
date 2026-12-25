// The app's look, for emails: an email app can't read the app's styles. The
// names are those of the tokens in src/day/styles/day.css, and a test in
// src/day/styles/styles.test.ts fails when a value differs from the app's.

export const LOOK = {
  card: "#fff",
  ink: "#374449",
  ink2: "#5a676c",
  line: "#e0e0e0",
  bad: "#7f4341",
  label: 12,
  text: 14,
  title: 16,
  page: 24,
  side: 16,
  gap: 8,
  round: 10,
};
/** The green of a main button: 40% of `--tap` on the card. Its words are `ink`, a step lighter than in the app:
 * most email apps on a computer draw letters thicker, and the app's own colour looks almost black there. */
export const MAIN = "#b0c1bb";
/** What is shared at home has mauve. This is 40% of it on the card, to stand behind words. */
export const HOME_SOFT = "#f4eff3";
export const LINES = 1.36;

export const SITE = "https://lauva.pl";
export const READING = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";
/** The letters of the app's titles. Some email apps, Gmail too, only use the letters of the device. */
const TITLES = `'Montserrat Alternates',${READING}`;

export const letters = (size: "label" | "text" | "title" | "page", color: string) => `font-size:${LOOK[size]}px;line-height:${LINES};color:${color};`;
const TABLE = '<table role="presentation" cellpadding="0" cellspacing="0"';
const WIDE = `${TABLE} width="100%"`;
const NOTE = letters("label", LOOK.ink2);

/** One thing an email is about, on an area of its own: its name, how it stands, and what else there is to know. */
export const block = (name: string, state: string, note: string, back: string) =>
  `${WIDE} style="margin-bottom:${LOOK.gap}px;"><tr><td bgcolor="${back}" style="padding:14px ${LOOK.side}px;border-radius:${LOOK.round}px;"><div style="${letters("title", LOOK.ink)}">${name}</div>${state && `<div style="margin-top:2px;${letters("text", LOOK.bad)}">${state}</div>`}<div style="margin-top:${state ? 6 : 2}px;${NOTE}">${note}</div></td></tr></table>`;

export interface EmailWords {
  /** At the top right: what kind of email it is. */
  about: string;
  title: string;
  /** Under the title. */
  sentence: string;
  content: string;
  /** Where in the app its button leads. */
  link: string;
  /** At the end: why someone gets it. */
  why: string;
}
/** A whole email: whose it is, its title, what it is about, the way to the app, and quietly why it came. */
export const emailPage = ({ about, title, sentence, content, link, why }: EmailWords) =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${title}</title><style>@font-face{font-family:'Montserrat Alternates';font-weight:400;src:url(${SITE}/fonts/MontserratAlternates-Regular.woff2) format('woff2');}</style></head><body style="margin:0;background:${LOOK.card};">${WIDE}><tr><td align="center" style="padding:24px ${LOOK.side}px;">${WIDE} style="max-width:480px;text-align:left;font-family:${READING};-webkit-font-smoothing:antialiased;"><tr><td>` +
  `${WIDE}><tr><td width="38"><img src="${SITE}/icons/email-logo.png" width="38" height="28" alt="" style="display:block;"></td><td style="padding-left:${LOOK.gap}px;"><img src="${SITE}/icons/email-name.png" width="53" height="14" alt="Lauva" style="display:block;"></td><td align="right" style="${NOTE}">${about}</td></tr></table>` +
  `<h1 style="margin:36px 0 0;font-family:${TITLES};font-weight:400;${letters("page", LOOK.ink)}">${title}</h1><p style="margin:4px 0 24px;${letters("text", LOOK.ink2)}">${sentence}</p>` +
  content +
  `${TABLE} style="margin-top:${LOOK.side}px;"><tr><td bgcolor="${MAIN}" style="border-radius:${LOOK.round}px;"><a href="${link}" target="_blank" style="display:block;padding:12px 24px;border-radius:${LOOK.round}px;text-decoration:none;${letters("text", LOOK.ink)}">Open Lauva</a></td></tr></table>` +
  `<div style="margin-top:36px;padding-top:${LOOK.side}px;border-top:1px solid ${LOOK.line};${NOTE}">${why}</div></td></tr></table></td></tr></table></body></html>`;
