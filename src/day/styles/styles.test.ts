import { expect, it } from "vitest";
import { HOME, LINES, LOOK, MAIN } from "../../../supabase/functions/_shared/look";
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

it("gives the emails the app's own colours and sizes", () => {
  const token = (name: string, from = css) => from.match(new RegExp(`--${name}: ([^;]+);`))![1];
  const sizeOf = (value: string) => Number(value.match(/[\d.]+(?=px| \*)/)![0]);
  for (const [name, value] of Object.entries(LOOK)) expect([name, typeof value === "number" ? sizeOf(token(name)) : token(name)]).toEqual([name, value]);
  const home = css.match(/\.c-home \{[^}]+/)![0];
  expect(home).toContain(`--s: ${HOME.s}; --k: ${HOME.k};`);
  expect(css).toContain(`font: 400 var(--text) / ${LINES} `);
  expect(css).toContain(".press.main { background: color-mix(in srgb, var(--tap) 40%, var(--card)); color: var(--deep); }");
  const tap = token("tap").slice(1).match(/../g)!.map((part) => parseInt(part, 16));
  expect(MAIN).toBe(`#${tap.map((part) => Math.round(part * 0.4 + 255 * 0.6).toString(16).padStart(2, "0")).join("")}`);
});
