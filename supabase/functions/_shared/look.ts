// The app's look, for emails: an email app can't read the app's styles. The
// names are those of the tokens in src/day/styles/day.css, and a test in
// src/day/styles/styles.test.ts fails when a value differs from the app's.

export const LOOK = {
  card: "#fff",
  ink: "#374449",
  ink2: "#5a676c",
  tap: "#3a6456",
  bad: "#7f4341",
  label: 12,
  text: 14,
  title: 16,
  page: 24,
};
export const LINES = 1.36;

export const SITE = "https://lauva.pl";
export const READING = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";
/** The letters of the app's titles. Some email apps, Gmail too, only use the letters of the device. */
const TITLES = `'Montserrat Alternates',${READING}`;

export const letters = (size: "label" | "text" | "title" | "page", color: string) => `font-size:${LOOK[size]}px;line-height:${LINES};color:${color};`;
const WIDE = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"';
const NOTE = letters("label", LOOK.ink2);

/** One thing an email is about, beside a leaf: its name, how it stands, and what else there is to know. */
export const item = (name: string, state: string, note: string) =>
  `${WIDE}><tr><td width="30" valign="top" style="padding:1px 0 22px;"><img src="${SITE}/icons/email-leaf.png" width="20" height="20" alt="" style="display:block;"></td><td valign="top" style="padding-bottom:22px;"><div style="${letters("title", LOOK.ink)}">${name}</div>${state && `<div style="${letters("text", LOOK.bad)}">${state}</div>`}<div style="${NOTE}">${note}</div></td></tr></table>`;

export interface EmailWords {
  title: string;
  /** Under the title. */
  sentence: string;
  content: string;
  /** Where in the app its link leads. */
  link: string;
  /** At the end: why someone gets it. */
  why: string;
}
/** A whole email: whose it is, its title, what it is about, the way to the app, and quietly why it came. */
export const emailPage = ({ title, sentence, content, link, why }: EmailWords) =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${title}</title><style>@font-face{font-family:'Montserrat Alternates';font-weight:400;src:url(${SITE}/fonts/MontserratAlternates-Regular.woff2) format('woff2');}</style></head><body style="margin:0;background:${LOOK.card};">${WIDE}><tr><td align="center">${WIDE} style="max-width:560px;text-align:left;font-family:${READING};-webkit-font-smoothing:antialiased;">` +
  `<tr><td><img src="${SITE}/icons/email-top.jpg" width="560" alt="Lauva" style="display:block;width:100%;height:auto;"></td></tr><tr><td style="padding:12px 24px 32px;">` +
  `<h1 style="margin:0;font-family:${TITLES};font-weight:400;${letters("page", LOOK.ink)}">${title}</h1><p style="margin:4px 0 28px;${letters("text", LOOK.ink2)}">${sentence}</p>` +
  content +
  `<a href="${link}" target="_blank" style="display:inline-block;padding:4px 0;text-decoration:none;${letters("text", LOOK.tap)}">Open Lauva</a>` +
  `<div style="margin-top:28px;${NOTE}">${why}</div></td></tr></table></td></tr></table></body></html>`;
