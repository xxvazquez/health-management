import { expect, it } from "vitest";
import { HOME, LINES, LOOK, SHADOWS, SHARES } from "../../../supabase/functions/_shared/look";
import { readStyles } from "./read";

const css = readStyles();
/** Every declaration but those that give a token its value. The page around Day can't reach the tokens. */
const used = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(([, selector]) => !selector.trim().startsWith("html"))
  .flatMap(([, selector, body]) => body.split(";").map((line) => [selector.trim(), line.trim()] as const))
  .filter(([, line]) => line && !line.startsWith("--"));

it.each([
  ["a colour", /#(?!000\b)[0-9a-f]{3,8}\b/i],
  ["the side margin", /^(margin|padding|inset)[^:]*:.*(?<![\d.])16px/],
  ["the space between things", /(?<![\d.])8px/],
  ["the size of something to tap", /(?<![\d.])44px/],
  ["the corners of a control, a card or a mark", /^border-radius:.*(?<![\d.])(1[02]|4)px/],
])("takes %s from its token, never typed again", (_, typed) => {
  expect(used.length).toBeGreaterThan(300);
  expect(used.filter(([, line]) => typed.test(line)).map(([selector, line]) => `${selector} { ${line} }`)).toEqual([]);
});

it("gives the emails the app's own colours and measures", () => {
  const token = (name: string, from = css) => from.match(new RegExp(`--${name}: ([^;]+);`))![1];
  const sizeOf = (value: string) => Number(value.match(/[\d.]+(?=px| \*)/)![0]);
  for (const [name, value] of Object.entries(LOOK)) expect([name, typeof value === "number" ? sizeOf(token(name)) : token(name)]).toEqual([name, value]);
  for (const [name, value] of Object.entries(SHADOWS)) expect(token(name)).toBe(value);
  expect(css).toContain(`.c-home { --s: ${HOME.s}; --k: ${HOME.k};`);
  expect(css).toContain(`font: 400 var(--text) / ${LINES} `);
  const [header, button] = [SHARES.header, SHARES.button].map((share) => `${share * 100}%`);
  expect(css).toContain(`.weekdays) { min-height: var(--box); background: color-mix(in srgb, var(--s) ${header}, var(--card))`);
  expect(css).toContain(`.press.main { background: color-mix(in srgb, var(--tap) ${button}, var(--card))`);
});
