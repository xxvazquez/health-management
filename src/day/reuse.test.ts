import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readStyles } from "./styles/read";

/** What several places share is made once: a part in `parts/`, a rule in `styles/`.
 * Each check names what was made twice, and where. */

const written = (readdirSync("src", { recursive: true, encoding: "utf8" }))
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\./.test(file))
  .map((file) => ({ file, text: readFileSync(`src/${file}`, "utf8") }));
const code = written.filter(({ file }) => file.startsWith("day/") && file.endsWith(".tsx")).map(({ file, text }) => ({ file: file.slice("day/".length), text }));
const rules = [...readStyles().matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
  selector: selector.trim(),
  lines: body
    .split(";")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("--")),
}));

/** Where each thing that is found stands, for those found in more than one place. */
function twice(found: { what: string; where: string }[]) {
  const places = new Map<string, Set<string>>();
  for (const { what, where } of found) places.set(what, (places.get(what) ?? new Set()).add(where));
  return [...places].filter(([, where]) => where.size > 1).map(([what, where]) => `${what}: ${[...where].join(", ")}`);
}

it("reads the whole of Day", () => {
  expect(code.length).toBeGreaterThan(15);
  expect(written.length).toBeGreaterThan(code.length);
  expect(rules.length).toBeGreaterThan(150);
});

it("makes headers, panels, lists and drawings only in parts", () => {
  const made = /<(h2|dialog|header|ul|dl|svg)\b/g;
  // The seven types, which no icon set has.
  const own = ["stool/stoolIcons.tsx <svg"];
  const found = code
    .filter(({ file }) => !file.startsWith("parts/"))
    .flatMap(({ file, text }) => [...text.matchAll(made)].map(([what]) => `${file} ${what}`))
    .filter((one) => !own.includes(one));
  expect(found, "use Card, Sheet, EditList, Facts or Icon").toEqual([]);
});

it("has three kinds of buttons: a box, a word and an icon", () => {
  // Without a word of its own it is an icon, or a thing from the records with its name.
  const other = /aria-(label|expanded|pressed)=/;
  const found = code
    .filter(({ file }) => file !== "parts/Button.tsx")
    .flatMap(({ file, text }) => [...text.matchAll(/<(button|a)\b[^\n]*|"next\/link"/g)].filter(([what]) => !other.test(what)).map(([what]) => `${file} ${what}`));
  expect(found, "use Press or Word").toEqual([]);

  const kinds = [".day .press", ".day .press.main", ".day .press.bad", ".day .word", ".day .word.bad", ".day :is(.sheet > header, .corner, .top, h3) .word"];
  const looks = rules.filter(({ selector, lines }) => /\.(press|word)\b/.test(selector) && lines.some((line) => /^(color|background|border|box-shadow|text-decoration|font-size|font-weight):/.test(line)));
  expect(looks.map(({ selector }) => selector)).toEqual(kinds);
});

it("gives a look to one file only", () => {
  // The smallest pieces, made to stand anywhere, and the states and colours of a thing.
  const anywhere = /^(icon|tile|swatch|failed|on|now|held|[ct]-.*)$/;
  // The white behind the fields of the sign-in, which has no header, and the ground of a page with only a message.
  // A day of the period has its line in the calendar as in the week.
  const own = ["SignIn.tsx card", "parts/Alone.tsx day", "parts/DayCell.tsx period"];
  const found = code.flatMap(({ file, text }) =>
    [...text.matchAll(/className=(?:"([^"]*)"|\{([^\n]*?)\}(?=[\s>]))/g)]
      .flatMap(([, plain, worked]) => (plain !== undefined ? [plain] : [...worked.matchAll(/"([^"]*)"|`([^`]*)`/g)].map(([, a, b]) => a ?? [b.replace(/\S*\$\{[^?}]*\}\S*|\$\{.*?\}/g, " "), ...[...b.matchAll(/"([^"]*)"/g)].map(([, word]) => word)].join(" "))))
      .flatMap((names) => names.split(/\s+/))
      .filter((name) => /^[a-z][\w-]*$/.test(name) && !anywhere.test(name) && !own.includes(`${file} ${name}`))
      .map((what) => ({ what, where: file })),
  );
  expect(found.length).toBeGreaterThan(30);
  expect(twice(found), "make it a part in src/day/parts/").toEqual([]);
});

it("types no colour, size or space into a component", () => {
  const found = code.flatMap(({ file, text }) =>
    [...text.matchAll(/style=\{([^\n]*?\})\}?/g)].filter(([, style]) => /["'`]|\b(margin|padding|font|width|height|color)\w*:/.test(style)).map(([style]) => `${file} ${style}`),
  );
  expect(found, "give it a class in src/day/styles/").toEqual([]);
});

it("writes the same look once", () => {
  const found = rules.flatMap((one, i) =>
    rules.slice(0, i).flatMap((other) => {
      const same = one.lines.filter((line) => other.lines.includes(line));
      return same.length >= 5 ? [`${other.selector} and ${one.selector} { ${same.join("; ")} }`] : [];
    }),
  );
  expect(found, "write what they share in one rule for both, with :is()").toEqual([]);
});

it("gives every heading of a kind the same size", () => {
  const sizes = (heading: string) =>
    rules
      .filter(({ selector }) => new RegExp(`\\b${heading}$`).test(selector))
      .flatMap(({ selector, lines }) => lines.filter((line) => line.startsWith("font-size:")).map((line) => ({ selector, line })));
  expect(sizes("h1").length * sizes("h2").length).toBeGreaterThan(0);
  // Under the logo a title is quieter than the one of a page.
  expect(sizes("h1").filter(({ selector, line }) => line !== (selector === ".day .sign-in h1" ? "font-size: var(--text)" : "font-size: var(--page)"))).toEqual([]);
  expect(sizes("h2").filter(({ line }) => line !== "font-size: var(--lead)")).toEqual([]);
});

it("has one font, and nothing bold", () => {
  const other = rules.flatMap(({ selector, lines }) => lines.filter((line) => /^font(-family|-weight)?:/.test(line) && !/^(font: (inherit|400 .*var\(--letters\)|-apple-system-body)|font-weight: 400)$/.test(line)).map((line) => `${selector} { ${line} }`));
  expect(other).toEqual([]);
});

it("takes every text size from the six there are", () => {
  // The hour under a stool, which has no room to grow, and what is typed into, where less than 16px makes an iPhone zoom in.
  const own = [".day :is(.box > span, .cell)", ".day :is(.fields, .sign-in, .search) input, .day .lookback select"];
  const found = rules
    .filter(({ selector }) => selector.startsWith(".day") && !own.includes(selector))
    .flatMap(({ selector, lines }) => lines.filter((line) => /^font-size:/.test(line) && !/^font-size: (inherit|var\(--(tiny|label|item|text|lead|page)\))$/.test(line)).map((line) => `${selector} { ${line} }`));
  expect(found).toEqual([]);
});

it("has no lines of code copied from one file to another", () => {
  const LONG = 4;
  const found = written.flatMap(({ file, text }) => {
    const lines = text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 3 && !/^(import |<\/|\/\/|\/?\*)/.test(line));
    return lines.slice(LONG - 1).map((_, i) => ({ what: lines.slice(i, i + LONG).join(" "), where: file }));
  });
  expect(twice(found), "make it a part in src/day/parts/, or a function both use").toEqual([]);
});
