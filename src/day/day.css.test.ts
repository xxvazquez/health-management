import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/day/day.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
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
