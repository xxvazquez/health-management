// The app's look, for emails: an email app can't read the app's styles. The
// names are those of the tokens in src/day/styles/day.css, and a test in
// src/day/styles/styles.test.ts fails when a value differs from the app's.

export const LOOK = {
  card: "#fff",
  ink: "#374449",
  ink2: "#5a676c",
  line: "#e0e0e0",
  late: "#e0bdb3",
  "bad-ink": "#6b3331",
  label: 12,
  text: 14,
  lead: 18,
  side: 16,
  gap: 8,
  round: 10,
  "round-mark": 4,
};
/** The green of a main button: 40% of `--tap` on the card. Its words are `ink`, a step lighter than in the app:
 * most email apps on a computer draw letters thicker, and the app's own colour looks almost black there. */
export const MAIN = "#b0c1bb";
export const LINES = 1.36;

export const SITE = "https://lauva.pl";
export const READING = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";
/** The letters of the app's titles. Some email apps, Gmail too, only use the letters of the device. */
const TITLES = `'Montserrat Alternates',${READING}`;

export const letters = (size: "label" | "text" | "lead", color: string) => `font-size:${LOOK[size]}px;line-height:${LINES};color:${color};`;
export const TABLE = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"';
const LINE = `1px solid ${LOOK.line}`;
export const underLine = `border-bottom:${LINE};`;
/** How an email begins: its title and a sentence, with clear space before what it is about. */
export const opening = (title: string, sentence: string) =>
  `<h1 style="margin:24px 0 0;font-family:${TITLES};font-weight:400;${letters("lead", LOOK.ink)}">${title}</h1><p style="margin:4px 0 20px;${letters("text", LOOK.ink)}">${sentence}</p>`;
export const mark = (says: string, back: string, ink: string) => `<span style="display:inline-block;padding:2px 6px;border-radius:${LOOK["round-mark"]}px;background:${back};${letters("label", ink)}">${says}</span>`;

/** A whole email: the logo with what it is about, its content, the way to its place in the app, and why someone gets it. */
export const emailPage = (title: string, about: string, content: string, link: string, why: string) =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${title}</title><style>@font-face{font-family:'Montserrat Alternates';font-weight:400;src:url(${SITE}/fonts/MontserratAlternates-Regular.woff2) format('woff2');}</style></head><body style="margin:0;background:${LOOK.card};">${TABLE}><tr><td align="center" style="padding:20px ${LOOK.side}px;">${TABLE} style="max-width:520px;text-align:left;font-family:${READING};-webkit-font-smoothing:antialiased;"><tr><td>` +
  `${TABLE} style="${underLine}"><tr><td width="38" style="padding-bottom:${LOOK.side}px;"><img src="${SITE}/icons/email-logo.png" width="38" height="28" alt="" style="display:block;"></td><td style="padding:0 0 ${LOOK.side}px ${LOOK.gap}px;"><img src="${SITE}/icons/email-name.png" width="53" height="14" alt="Lauva" style="display:block;"></td><td align="right" style="padding-bottom:${LOOK.side}px;${letters("label", LOOK.ink2)}">${about}</td></tr></table>` +
  content +
  `${TABLE} style="margin-top:${LOOK.gap}px;"><tr><td align="center" bgcolor="${MAIN}" style="border-radius:${LOOK.round}px;"><a href="${link}" target="_blank" style="display:block;padding:12px ${LOOK.side}px;border-radius:${LOOK.round}px;text-decoration:none;${letters("text", LOOK.ink)}">Open Lauva</a></td></tr></table>` +
  `<div style="margin-top:20px;padding-top:${LOOK.side}px;border-top:${LINE};text-align:center;${letters("label", LOOK.ink2)}">${why}</div></td></tr></table></td></tr></table></body></html>`;
